import { Redis } from '@upstash/redis/cloudflare';

function redisConfig(config) {
  return {
    enabled: Boolean(config?.redisEnabled),
    url: String(config?.upstashRedisRestUrl || '').trim(),
    token: String(config?.upstashRedisRestToken || '').trim(),
    timeoutMs: Math.max(50, Math.min(Number(config?.redisTimeoutMs) || 250, 500)),
  };
}

export function isRedisConfigured(config) {
  const rc = redisConfig(config);
  return rc.enabled && Boolean(rc.url) && Boolean(rc.token);
}

function makeClient(rc, signal) {
  return new Redis({
    url: rc.url,
    token: rc.token,
    automaticDeserialization: false,
    retry: false,
    signal,
  });
}

const metrics = {
  hits: 0,
  misses: 0,
  errors: 0,
  timeouts: 0,
  rateLimits: 0,
  fallback: 0,
  commands: 0,
};

export function getRedisMetrics() {
  return { ...metrics };
}

export function resetRedisMetrics() {
  for (const key of Object.keys(metrics)) metrics[key] = 0;
}

function logRedis(event, details = {}) {
  // Never log secrets/tokens. Keep logs small and structured.
  try {
    console.warn(`[redis] ${event}`, JSON.stringify(details));
  } catch {
    // ignore logging failures
  }
}

async function runWithTimeout(rc, label, operation) {
  const ac = new AbortController();
  const client = makeClient(rc, ac.signal);
  let timer;
  try {
    return await Promise.race([
      operation(client),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          try { ac.abort(); } catch {}
          const err = new Error(`${label}_timeout`);
          err.code = 'REDIS_TIMEOUT';
          reject(err);
        }, rc.timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function redisExec(config, label, operation, fallbackValue) {
  const rc = redisConfig(config);
  if (!rc.enabled || !rc.url || !rc.token) return fallbackValue;
  metrics.commands += 1;
  try {
    return await runWithTimeout(rc, label, operation);
  } catch (error) {
    const isTimeout = error?.code === 'REDIS_TIMEOUT' || error?.message === `${label}_timeout` || error?.name === 'AbortError';
    if (isTimeout) metrics.timeouts += 1;
    else metrics.errors += 1;
    metrics.fallback += 1;
    logRedis('fallback', { label, timeout: isTimeout, code: error?.code || error?.name || 'error' });
    return fallbackValue;
  }
}

export async function redisGetJson(config, key) {
  const value = await redisExec(config, 'get', (client) => client.get(key), undefined);
  if (value === undefined) return { ok: false, value: null, miss: true, fallback: true };
  if (value === null) {
    metrics.misses += 1;
    return { ok: true, value: null, miss: true, fallback: false };
  }
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;
    metrics.hits += 1;
    return { ok: true, value: parsed, miss: false, fallback: false };
  } catch {
    metrics.errors += 1;
    return { ok: false, value: null, miss: true, fallback: false };
  }
}

export async function redisSetJson(config, key, value, ttlSeconds) {
  const payload = JSON.stringify(value);
  const result = await redisExec(
    config,
    'set',
    (client) => client.set(key, payload, { ex: Math.max(1, Math.floor(ttlSeconds)) }),
    null,
  );
  return result !== null;
}

export async function redisDel(config, key) {
  const result = await redisExec(config, 'del', (client) => client.del(key), null);
  return result !== null;
}

/**
 * Atomic fixed-window counter: INCR key; if first hit set expiry.
 * Returns { count, limited, retryAfter, fallback }.
 */
export async function redisRateLimit(config, { key, max, windowMs }) {
  const rc = redisConfig(config);
  if (!rc.enabled || !rc.url || !rc.token) return { fallback: true };
  metrics.commands += 1;
  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
  try {
    const count = await runWithTimeout(rc, 'ratelimit', (client) => client.eval(
      "local c = redis.call('INCR', KEYS[1]) if c == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end local ttl = redis.call('TTL', KEYS[1]) return {c, ttl}",
      [key],
      [String(windowSeconds)],
    ));
    const current = Number(Array.isArray(count) ? count[0] : count);
    const ttl = Number(Array.isArray(count) ? count[1] : windowSeconds);
    const limited = current > max;
    if (limited) metrics.rateLimits += 1;
    return {
      fallback: false,
      limited,
      count: current,
      retryAfter: limited ? Math.max(1, ttl > 0 ? ttl : windowSeconds) : 0,
    };
  } catch (error) {
    const isTimeout = error?.code === 'REDIS_TIMEOUT' || error?.message === 'ratelimit_timeout' || error?.name === 'AbortError';
    if (isTimeout) metrics.timeouts += 1;
    else metrics.errors += 1;
    metrics.fallback += 1;
    logRedis('fallback', { label: 'ratelimit', timeout: isTimeout, code: error?.code || error?.name || 'error' });
    return { fallback: true };
  }
}

export async function redisAcquireLock(config, key, token, ttlMs = 8000) {
  const result = await redisExec(
    config,
    'lock',
    (client) => client.set(key, token, { nx: true, px: Math.max(1000, Math.floor(ttlMs)) }),
    null,
  );
  return result === 'OK';
}

export async function redisReleaseLock(config, key, token) {
  const result = await redisExec(
    config,
    'unlock',
    (client) => client.eval(
      "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end",
      [key],
      [token],
    ),
    null,
  );
  return result === 1 || result === '1';
}

export async function redisHealthCheck(config) {
  const rc = redisConfig(config);
  if (!rc.enabled) return { status: 'disabled' };
  if (!rc.url || !rc.token) return { status: 'missing_config' };
  try {
    // Any successful round trip proves connectivity; avoid relying on SDK string
    // decoding quirks (e.g. PING/ECHO with automaticDeserialization=false).
    await runWithTimeout(rc, 'health', (client) => client.echo('ok'));
    return { status: 'ok' };
  } catch (error) {
    const isTimeout = error?.code === 'REDIS_TIMEOUT' || error?.message === 'health_timeout' || error?.name === 'AbortError';
    return { status: isTimeout ? 'timeout' : 'error' };
  }
}
