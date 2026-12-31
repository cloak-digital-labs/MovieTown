import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { createTestEnv, TestClient } from './helpers.js';
import { resetRateLimiters } from '../src/security.js';
import { clearMemoryCache } from '../src/cache.js';
import { resetRedisMetrics, getRedisMetrics, redisHealthCheck } from '../src/redis.js';
import { applyRateLimit } from '../src/rate-limit.js';
import { cachedJson } from '../src/cache.js';
import { getConfig } from '../src/config.js';

function upstashResponse(results) {
  return new Response(JSON.stringify(results), { status: 200, headers: { 'content-type': 'application/json' } });
}

function parseUpstashCommands(options) {
  const body = JSON.parse(options.body);
  // pipeline format: [["CMD","arg"...], ...]
  if (Array.isArray(body) && Array.isArray(body[0])) return body;
  // single command format: ["CMD","arg"...]
  if (Array.isArray(body) && typeof body[0] === 'string') return [body];
  return [];
}

function cmdName(cmd) {
  return String(cmd?.[0] || '').toUpperCase();
}

test('rate limit falls back to local limiter when Redis is disabled', async () => {
  resetRateLimiters();
  resetRedisMetrics();
  const env = createTestEnv();
  env.RATE_LIMIT_MAX_REGISTER = '2';
  const client = new TestClient(app, env);
  const a = await client.request('/api/auth/register', { method: 'POST', body: { name: 'Alice', email: 'a1@example.com', password: 'longpassword1' } });
  const b = await client.request('/api/auth/register', { method: 'POST', body: { name: 'Bob', email: 'b1@example.com', password: 'longpassword1' } });
  const c = await client.request('/api/auth/register', { method: 'POST', body: { name: 'Cara', email: 'c1@example.com', password: 'longpassword1' } });
  assert.equal(a.status, 201);
  assert.equal(b.status, 201);
  assert.equal(c.status, 429);
  assert.equal(c.body.code, 'RATE_LIMITED');
  assert.ok(Number(c.headers.get('Retry-After')) >= 1);
  env.DB.close();
});

test('Redis rate limiter uses atomic eval result and blocks when over limit', async () => {
  resetRateLimiters();
  resetRedisMetrics();
  clearMemoryCache();
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const u = String(url);
    if (u.startsWith('https://redis.example')) {
      const commands = parseUpstashCommands(options);
      calls.push(...commands);
      return upstashResponse(commands.map((cmd) => {
        const op = cmdName(cmd);
        if (op === 'EVAL') return { result: [11, 30] }; // count=11, ttl=30
        if (op === 'PING') return { result: 'PONG' };
        return { result: null };
      }));
    }
    return originalFetch(url, options);
  };

  try {
    const env = createTestEnv();
    env.REDIS_ENABLED = 'true';
    env.UPSTASH_REDIS_REST_URL = 'https://redis.example';
    env.UPSTASH_REDIS_REST_TOKEN = 'secret-token';
    env.REDIS_TIMEOUT_MS = '250';
    env.RATE_LIMIT_MAX_LOGIN = '10';
    const client = new TestClient(app, env);
    const res = await client.request('/api/auth/login', { method: 'POST', body: { email: 'x@example.com', password: 'longpassword1' } });
    assert.equal(res.status, 429);
    assert.equal(res.body.code, 'RATE_LIMITED');
    assert.equal(res.headers.get('Retry-After'), '30');
    assert.ok(calls.some((c) => cmdName(c) === 'EVAL'));
    // No token leakage
    assert.equal(JSON.stringify(res.body).includes('secret-token'), false);
    env.DB.close();
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Redis failure falls back to local limiter (no unnecessary API breakage)', async () => {
  resetRateLimiters();
  resetRedisMetrics();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const u = String(url);
    if (u.startsWith('https://redis-bad.example')) {
      throw new Error('network down');
    }
    return originalFetch(url, options);
  };

  try {
    const env = createTestEnv();
    env.REDIS_ENABLED = 'true';
    env.UPSTASH_REDIS_REST_URL = 'https://redis-bad.example';
    env.UPSTASH_REDIS_REST_TOKEN = 'secret-token';
    env.RATE_LIMIT_MAX_REGISTER = '100';
    const client = new TestClient(app, env);
    const res = await client.request('/api/auth/register', { method: 'POST', body: { name: 'Ok', email: 'ok@example.com', password: 'longpassword1' } });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, 'ok@example.com');
    const metrics = getRedisMetrics();
    assert.ok(metrics.errors >= 1 || metrics.timeouts >= 1);
    assert.ok(metrics.fallback >= 1);
    env.DB.close();
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Redis timeout falls back safely', async () => {
  resetRateLimiters();
  resetRedisMetrics();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const u = String(url);
    if (u.startsWith('https://redis-timeout.example')) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      return upstashResponse([{ result: 'PONG' }]);
    }
    return originalFetch(url, options);
  };

  try {
    const env = createTestEnv();
    env.REDIS_ENABLED = 'true';
    env.UPSTASH_REDIS_REST_URL = 'https://redis-timeout.example';
    env.UPSTASH_REDIS_REST_TOKEN = 'secret-token';
    env.REDIS_TIMEOUT_MS = '50';
    env.RATE_LIMIT_MAX_REGISTER = '100';
    const client = new TestClient(app, env);
    const res = await client.request('/api/auth/register', { method: 'POST', body: { name: 'Late', email: 'late@example.com', password: 'longpassword1' } });
    // Should not break the API; fallback to local limiter allows request.
    assert.equal(res.status, 201);
    const metrics = getRedisMetrics();
    assert.ok(metrics.timeouts >= 1);
    env.DB.close();
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('health reports redis disabled/missing and never exposes credentials', async () => {
  resetRateLimiters();
  const env = createTestEnv();
  const client = new TestClient(app, env);
  const res = await client.request('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.redis, 'disabled');
  assert.equal(JSON.stringify(res.body).includes('UPSTASH'), false);
  env.DB.close();
});

test('catalog caching uses Redis L2 when enabled (mocked) and serves cached payload', async () => {
  resetRateLimiters();
  resetRedisMetrics();
  clearMemoryCache();
  const store = new Map();
  const calls = [];
  let tmdbCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const u = String(url);
    if (u.startsWith('https://redis-cache.example')) {
      const commands = parseUpstashCommands(options);
      calls.push(...commands);
      return upstashResponse(commands.map((cmd) => {
        const op = cmdName(cmd);
        if (op === 'GET') return { result: store.has(cmd[1]) ? store.get(cmd[1]) : null };
        if (op === 'SET') { store.set(cmd[1], cmd[2]); return { result: 'OK' }; }
        if (op === 'DEL') { store.delete(cmd[1]); return { result: 1 }; }
        if (op === 'EVAL') {
          // lock acquire: set nx px returns OK/NULL; unlock returns 1/0. Treat as success.
          return { result: 'OK' };
        }
        if (op === 'PING') return { result: 'PONG' };
        return { result: null };
      }));
    }
    if (u.startsWith('https://api.themoviedb.org/3/movie/550')) {
      tmdbCalls += 1;
      return new Response(JSON.stringify({ id: 550, title: 'Fight Club', overview: 'x', poster_path: '/p.jpg', backdrop_path: '/b.jpg', release_date: '1999-10-15', vote_average: 8.4, vote_count: 1, genres: [], credits: { cast: [], crew: [] }, videos: { results: [] }, recommendations: { results: [] }, similar: { results: [] }, release_dates: { results: [] } }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return originalFetch(url, options);
  };

  try {
    const env = createTestEnv();
    env.REDIS_ENABLED = 'true';
    env.UPSTASH_REDIS_REST_URL = 'https://redis-cache.example';
    env.UPSTASH_REDIS_REST_TOKEN = 'secret-token';
    env.REDIS_TIMEOUT_MS = '250';
    env.TMDB_API_KEY = 'tmdb-key';
    const client = new TestClient(app, env);
    const first = await client.request('/api/catalog/movie/550');
    assert.equal(first.status, 200);
    assert.equal(first.body.item.title, 'Fight Club');
    assert.equal(tmdbCalls, 1);
    assert.ok([...store.keys()].some((k) => k.startsWith('movietown:dev:cache:v1:tmdb:v2:')));
    assert.ok(![...store.keys()].some((k) => k.startsWith('movietown:prod:')));

    // Clear memory L1 to prove Redis/shared cache path is used.
    clearMemoryCache();
    const second = await client.request('/api/catalog/movie/550');
    assert.equal(second.status, 200);
    assert.equal(second.body.item.title, 'Fight Club');
    assert.equal(tmdbCalls, 1);
    env.DB.close();
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('health check uses configured timeout and reports ok for slow-but-valid Redis echo', async () => {
  resetRateLimiters();
  resetRedisMetrics();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const u = String(url);
    if (u.startsWith('https://redis-slow.example')) {
      const commands = parseUpstashCommands(options);
      return upstashResponse(await Promise.all(commands.map(async (cmd) => {
        const op = cmdName(cmd);
        if (op === 'ECHO') {
          await new Promise((resolve) => setTimeout(resolve, 350));
          return { result: cmd[1] || 'ok' };
        }
        if (op === 'PING') return { result: 'PONG' };
        return { result: null };
      })));
    }
    return originalFetch(url, options);
  };

  try {
    const env = createTestEnv();
    env.REDIS_ENABLED = 'true';
    env.UPSTASH_REDIS_REST_URL = 'https://redis-slow.example';
    env.UPSTASH_REDIS_REST_TOKEN = 'secret-token';
    env.REDIS_TIMEOUT_MS = '500';
    const client = new TestClient(app, env);
    const res = await client.request('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.redis, 'ok');
    env.DB.close();
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('health check reports timeout when Redis exceeds configured timeout', async () => {
  resetRateLimiters();
  resetRedisMetrics();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const u = String(url);
    if (u.startsWith('https://redis-to.example')) {
      const commands = parseUpstashCommands(options);
      return upstashResponse(await Promise.all(commands.map(async (cmd) => {
        const op = cmdName(cmd);
        if (op === 'ECHO') {
          await new Promise((resolve) => setTimeout(resolve, 200));
          return { result: cmd[1] || 'ok' };
        }
        return { result: null };
      })));
    }
    return originalFetch(url, options);
  };

  try {
    const env = createTestEnv();
    env.REDIS_ENABLED = 'true';
    env.UPSTASH_REDIS_REST_URL = 'https://redis-to.example';
    env.UPSTASH_REDIS_REST_TOKEN = 'secret-token';
    env.REDIS_TIMEOUT_MS = '50';
    const client = new TestClient(app, env);
    const res = await client.request('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.database, 'ok');
    assert.equal(res.body.redis, 'timeout');
    env.DB.close();
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('redisHealthCheck returns timeout when upstream fetch hangs (no hang leak)', async () => {
  resetRedisMetrics();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.startsWith('https://redis-hang.example')) {
      return await new Promise(() => {}); // never resolves
    }
    return originalFetch(url);
  };
  try {
    const config = {
      redisEnabled: true,
      upstashRedisRestUrl: 'https://redis-hang.example',
      upstashRedisRestToken: 'secret-token',
      redisTimeoutMs: 50,
    };
    const started = Date.now();
    const res = await redisHealthCheck(config);
    const elapsed = Date.now() - started;
    assert.equal(res.status, 'timeout');
    assert.ok(elapsed < 1000, `health check should be bounded, took ${elapsed}ms`);
  } finally {
    globalThis.fetch = originalFetch;
  }
});




test('config sets redisKeyPrefix by environment', () => {
  const dev = getConfig({ ENVIRONMENT: 'development' });
  const prod = getConfig({ ENVIRONMENT: 'production' });
  assert.equal(dev.redisKeyPrefix, 'movietown:dev');
  assert.equal(prod.redisKeyPrefix, 'movietown:prod');
  assert.notEqual(dev.redisKeyPrefix, prod.redisKeyPrefix);
});

test('rate limit Redis keys are prefixed and isolated by environment', async () => {
  resetRedisMetrics();
  const originalFetch = globalThis.fetch;
  const seenKeys = [];
  globalThis.fetch = async (url, options) => {
    const u = String(url);
    if (u.startsWith('https://redis-prefix.example')) {
      const commands = parseUpstashCommands(options);
      return upstashResponse(await Promise.all(commands.map(async (cmd) => {
        const op = cmdName(cmd);
        if (op === 'EVAL') {
          // Upstash eval shape: [EVAL, script, numKeys, key1, ...keys, ...args]
          const numKeys = Number(cmd[2] || 0);
          const key = numKeys > 0 ? String(cmd[3] || '') : String(cmd[1] || '');
          seenKeys.push(key);
          return { result: [1, 900] }; // count, ttl
        }
        if (op === 'INCR') return { result: 1 };
        if (op === 'EXPIRE') return { result: 1 };
        if (op === 'TTL') return { result: 900 };
        return { result: null };
      })));
    }
    return originalFetch(url, options);
  };

  try {
    const base = {
      redisEnabled: true,
      upstashRedisRestUrl: 'https://redis-prefix.example',
      upstashRedisRestToken: 'secret-token',
      redisTimeoutMs: 250,
      rateLimitWindowMs: 900000,
      isProduction: false,
      redisKeyPrefix: 'movietown:dev',
    };
    const c = { req: { header: (name) => (name.toLowerCase() === 'cf-connecting-ip' ? '203.0.113.10' : undefined) } };
    await applyRateLimit(c, base, { name: 'login', max: 10 });
    await applyRateLimit(c, { ...base, isProduction: true, redisKeyPrefix: 'movietown:prod' }, { name: 'login', max: 10 });

    assert.equal(seenKeys.length, 2);
    assert.match(seenKeys[0], /^movietown:dev:rl:v1:login:900:/);
    assert.match(seenKeys[1], /^movietown:prod:rl:v1:login:900:/);
    assert.notEqual(seenKeys[0], seenKeys[1]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('cache Redis keys (data + lock) are prefixed and isolated by environment', async () => {
  resetRedisMetrics();
  clearMemoryCache();
  const originalFetch = globalThis.fetch;
  const seen = [];
  const keyFromCmd = (cmd) => {
    const op = cmdName(cmd);
    if (op === 'EVAL') {
      const numKeys = Number(cmd[2] || 0);
      return numKeys > 0 ? String(cmd[3] || '') : String(cmd[1] || '');
    }
    return String(cmd[1] || '');
  };
  globalThis.fetch = async (url, options) => {
    const u = String(url);
    if (u.startsWith('https://redis-cacheprefix.example')) {
      const commands = parseUpstashCommands(options);
      return upstashResponse(await Promise.all(commands.map(async (cmd) => {
        const op = cmdName(cmd);
        seen.push({ op, key: keyFromCmd(cmd) });
        if (op === 'GET') return { result: null };
        if (op === 'SET') return { result: 'OK' }; // lock acquire (NX PX) or cache set
        if (op === 'EVAL') return { result: 1 }; // lock release
        return { result: null };
      })));
    }
    return originalFetch(url, options);
  };

  try {
    const base = {
      redisEnabled: true,
      upstashRedisRestUrl: 'https://redis-cacheprefix.example',
      upstashRedisRestToken: 'secret-token',
      redisTimeoutMs: 250,
      redisKeyPrefix: 'movietown:dev',
    };
    const value = await cachedJson({
      env: {},
      config: base,
      key: 'tmdb:v2:/movie/popular?x=1',
      ttlSeconds: 60,
      fetcher: async () => ({ ok: true }),
    });
    assert.deepEqual(value, { ok: true });

    // simulate lock release was attempted on prefixed lock key (SET NX PX was lock acquire)
    const keys = seen.map((s) => s.key);
    assert.ok(keys.some((k) => k === 'movietown:dev:cache:v1:tmdb:v2:/movie/popular?x=1'));
    assert.ok(keys.some((k) => k === 'movietown:dev:lock:v1:tmdb:v2:/movie/popular?x=1'));
    assert.ok(keys.every((k) => k.startsWith('movietown:dev:')));

    // Production uses different prefix and does not collide
    clearMemoryCache();
    const seenProd = [];
    globalThis.fetch = async (url, options) => {
      const u = String(url);
      if (u.startsWith('https://redis-cacheprefix.example')) {
        const commands = parseUpstashCommands(options);
        return upstashResponse(await Promise.all(commands.map(async (cmd) => {
          seenProd.push(keyFromCmd(cmd));
          const op = cmdName(cmd);
          if (op === 'GET') return { result: null };
          if (op === 'SET') return { result: 'OK' };
          if (op === 'EVAL') return { result: 1 };
          return { result: null };
        })));
      }
      return originalFetch(url, options);
    };

    await cachedJson({
      env: {},
      config: { ...base, redisKeyPrefix: 'movietown:prod' },
      key: 'tmdb:v2:/movie/popular?x=1',
      ttlSeconds: 60,
      fetcher: async () => ({ ok: true }),
    });
    assert.ok(seenProd.some((k) => k.startsWith('movietown:prod:cache:v1:')));
    assert.ok(seenProd.some((k) => k.startsWith('movietown:prod:lock:v1:')));
    assert.ok(!seenProd.some((k) => k.startsWith('movietown:dev:')));
  } finally {
    globalThis.fetch = originalFetch;
    clearMemoryCache();
  }
});





