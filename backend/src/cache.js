import { isRedisConfigured, redisAcquireLock, redisGetJson, redisReleaseLock, redisSetJson } from './redis.js';

// Three-level cache for public TMDB responses:
// 1. Per-isolate memory L1 (very fast, tiny TTL)
// 2. Cloudflare Cache API (edge-local)
// 3. Upstash Redis L2 (shared/global hot cache, optional)
// Private/user-specific responses must never be passed to this helper.

const memory = new Map();
const MEMORY_MAX_ENTRIES = 300;

function getEdgeCache() {
  try {
    if (typeof caches !== 'undefined' && caches.default) return caches.default;
  } catch {
    // Cache API unavailable (e.g. plain Node tests).
  }
  return null;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function jitterTtl(ttlSeconds) {
  const base = Math.max(1, Math.floor(ttlSeconds));
  const jitter = Math.max(1, Math.floor(base * 0.05));
  const delta = Math.floor(Math.random() * (jitter * 2 + 1)) - jitter;
  return Math.max(1, base + delta);
}

export async function cachedJson({ env, config, key, ttlSeconds, fetcher }) {
  const cacheUrl = `https://movietown-cache.internal/${encodeURIComponent(key)}`;
  const edge = getEdgeCache();
  const now = Date.now();

  const local = memory.get(cacheUrl);
  if (local && local.expiresAt > now) return local.value;

  if (edge) {
    try {
      const hit = await edge.match(new Request(cacheUrl));
      if (hit) {
        const value = await hit.json();
        memory.set(cacheUrl, { value, expiresAt: now + Math.min(30, ttlSeconds) * 1000 });
        return value;
      }
    } catch {
      // Treat a cache read failure as a miss.
    }
  }

  // Redis L2 (optional). Only for public cacheable payloads.
  const prefix = config?.redisKeyPrefix || 'movietown:dev';
  const redisKey = `${prefix}:cache:v1:${key}`;
  const redisEnabled = isRedisConfigured(config);
  if (redisEnabled) {
    const redisHit = await redisGetJson(config, redisKey);
    if (redisHit.ok && !redisHit.miss) {
      const value = redisHit.value;
      memory.set(cacheUrl, { value, expiresAt: Date.now() + Math.min(30, ttlSeconds) * 1000 });
      if (edge) {
        try {
          const response = new Response(JSON.stringify(value), {
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': `public, max-age=${ttlSeconds}`,
            },
          });
          await edge.put(new Request(cacheUrl), response);
        } catch {
          // ignore
        }
      }
      return value;
    }
  }

  // Stampede protection (best-effort) when Redis is enabled.
  let lockToken = null;
  const lockKey = `${prefix}:lock:v1:${key}`;
  if (redisEnabled) {
    lockToken = crypto.randomUUID();
    const acquired = await redisAcquireLock(config, lockKey, lockToken, 8000);
    if (!acquired) {
      for (let i = 0; i < 3; i += 1) {
        await sleep(120 + i * 80);
        const retryHit = await redisGetJson(config, redisKey);
        if (retryHit.ok && !retryHit.miss) {
          const value = retryHit.value;
          memory.set(cacheUrl, { value, expiresAt: Date.now() + Math.min(30, ttlSeconds) * 1000 });
          return value;
        }
      }
      // Fall through to fetch (fail-open) to preserve availability.
      lockToken = null;
    }
  }

  try {
    const value = await fetcher();
    if (value === undefined) return value;

    const memoryTtl = Math.min(30, ttlSeconds);
    memory.set(cacheUrl, { value, expiresAt: Date.now() + memoryTtl * 1000 });
    if (memory.size > MEMORY_MAX_ENTRIES) {
      const oldestKey = memory.keys().next().value;
      if (oldestKey) memory.delete(oldestKey);
    }

    if (edge) {
      try {
        const response = new Response(JSON.stringify(value), {
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': `public, max-age=${ttlSeconds}`,
          },
        });
        await edge.put(new Request(cacheUrl), response);
      } catch {
        // Cache write failures must never break the request.
      }
    }

    if (redisEnabled) {
      await redisSetJson(config, redisKey, value, jitterTtl(ttlSeconds));
    }

    return value;
  } finally {
    if (lockToken && redisEnabled) {
      await redisReleaseLock(config, lockKey, lockToken);
    }
  }
}

export function clearMemoryCache() {
  memory.clear();
}
