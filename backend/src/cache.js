// Two-level cache for public TMDB responses:
// 1. Cloudflare Cache API (caches.default) when available.
// 2. Tiny per-isolate memory L1 cache to avoid repeated Cache API lookups.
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

export async function cachedJson({ env, key, ttlSeconds, fetcher }) {
  const cacheUrl = `https://movietown-cache.internal/${encodeURIComponent(key)}`;
  const edge = getEdgeCache();

  if (edge) {
    try {
      const hit = await edge.match(new Request(cacheUrl));
      if (hit) return await hit.json();
    } catch {
      // Treat a cache read failure as a miss.
    }
  }

  const now = Date.now();
  const local = memory.get(cacheUrl);
  if (local && local.expiresAt > now) return local.value;

  const value = await fetcher();
  if (value === undefined) return value;

  const memoryTtl = Math.min(30, ttlSeconds);
  memory.set(cacheUrl, { value, expiresAt: now + memoryTtl * 1000 });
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

  return value;
}

export function clearMemoryCache() {
  memory.clear();
}
