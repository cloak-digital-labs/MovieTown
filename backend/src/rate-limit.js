import { rateLimit as localRateLimit } from './security.js';
import { redisRateLimit } from './redis.js';

function trustedClientIp(c, config) {
  const cfIp = c.req.header('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  // In production, do not trust spoofable forwarded headers.
  if (config?.isProduction) return 'unknown';
  const forwarded = c.req.header('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || 'local';
}

function normalizeKeyPart(value) {
  return String(value || '').trim().toLowerCase().slice(0, 120) || 'anon';
}

async function hashKeyPart(value) {
  const normalized = normalizeKeyPart(value);
  try {
    const data = new TextEncoder().encode(normalized);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest)).slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    // Fallback: non-reversible truncated value
    return normalized.replace(/[^a-z0-9]/g, '').slice(0, 24) || 'anon';
  }
}

export async function applyRateLimit(c, config, {
  name,
  max,
  windowMs = config.rateLimitWindowMs,
  keyExtra = '',
  includeIp = true,
}) {
  const ip = trustedClientIp(c, config);
  const extra = keyExtra ? normalizeKeyPart(keyExtra) : '';
  // includeIp=false is used for per-account limits (e.g. password reset emails)
  // so the bucket applies across all client IPs.
  const idRaw = includeIp ? (extra ? `${ip}:${extra}` : ip) : (extra || 'anon');
  const id = await hashKeyPart(idRaw);
  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
  const prefix = config?.redisKeyPrefix || 'movietown:dev';
  const key = `${prefix}:rl:v1:${name}:${windowSeconds}:${id}`;

  const redisResult = await redisRateLimit(config, { key, max, windowMs });
  if (!redisResult.fallback) {
    return {
      limited: Boolean(redisResult.limited),
      retryAfter: Number(redisResult.retryAfter || 0),
      source: 'redis',
    };
  }

  // Fallback to existing per-isolate limiter.
  const local = localRateLimit(c, config, { name, max, windowMs, key: `local:${name}:${id}` });
  return { limited: local.limited, retryAfter: local.retryAfter, source: 'local' };
}
