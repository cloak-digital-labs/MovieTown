import { getCookie, setCookie, deleteCookie } from 'hono/cookie';

const encoder = new TextEncoder();
const SESSION_COOKIE = 'mt_session';
const CSRF_COOKIE = 'mt_csrf';
// Cloudflare Workers Web Crypto rejects PBKDF2 iteration counts above 100,000.
const PBKDF2_ITERATIONS = 100000;
const HASH_BYTES = 32;
const SALT_BYTES = 16;

function bytesToBase64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(value) {
  const normalized = String(value).replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function randomToken(bytes = 32) {
  const values = new Uint8Array(bytes);
  crypto.getRandomValues(values);
  return bytesToBase64Url(values);
}

export async function sha256Base64Url(value) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return bytesToBase64Url(new Uint8Array(digest));
}

export function timingSafeEqualStrings(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let i = 0; i < left.length; i += 1) difference |= left[i] ^ right[i];
  return difference === 0;
}

/**
 * PBKDF2-SHA256 via Web Crypto: available in Workers and Node without native
 * dependencies. Stored format: pbkdf2$sha256$<iterations>$<salt>$<hash>.
 */
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS },
    key,
    HASH_BYTES * 8,
  );
  return `pbkdf2$sha256$${PBKDF2_ITERATIONS}$${bytesToBase64Url(salt)}$${bytesToBase64Url(new Uint8Array(bits))}`;
}

export async function verifyPassword(password, stored) {
  try {
    const [algorithm, digest, iterationsRaw, saltRaw, expectedRaw] = String(stored).split('$');
    const iterations = Number(iterationsRaw);
    if (algorithm !== 'pbkdf2' || digest !== 'sha256' || !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) {
      return false;
    }
    const salt = base64UrlToBytes(saltRaw);
    const expected = base64UrlToBytes(expectedRaw);
    const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
      key,
      expected.length * 8,
    );
    const actual = new Uint8Array(bits);
    if (actual.length !== expected.length) return false;
    let difference = 0;
    for (let i = 0; i < actual.length; i += 1) difference |= actual[i] ^ expected[i];
    return difference === 0;
  } catch {
    return false;
  }
}

export function setSessionCookie(c, token, config) {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'Lax',
    path: '/',
    maxAge: Math.floor(config.sessionTtlMs / 1000),
  });
}

export function clearSessionCookie(c, config) {
  deleteCookie(c, SESSION_COOKIE, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'Lax',
    path: '/',
  });
}

export function getSessionToken(c) {
  return getCookie(c, SESSION_COOKIE) || '';
}

export function ensureCsrfCookie(c, config) {
  const existing = getCookie(c, CSRF_COOKIE);
  if (existing && existing.length >= 20) return existing;
  const token = randomToken(24);
  setCookie(c, CSRF_COOKIE, token, {
    httpOnly: false,
    secure: config.isProduction,
    sameSite: 'Lax',
    path: '/',
    maxAge: config.csrfTtlSeconds,
  });
  return token;
}

export function clearCsrfCookie(c, config) {
  deleteCookie(c, CSRF_COOKIE, {
    httpOnly: false,
    secure: config.isProduction,
    sameSite: 'Lax',
    path: '/',
  });
}

export function verifyCsrf(c, config) {
  const method = c.req.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return true;

  const origin = c.req.header('origin');
  if (origin && !config.allowedOrigins.includes(origin.replace(/\/+$/, ''))) {
    return false;
  }

  const cookieToken = getCookie(c, CSRF_COOKIE);
  const headerToken = c.req.header('x-csrf-token');
  if (!cookieToken || !headerToken) return false;
  return timingSafeEqualStrings(cookieToken, headerToken);
}

export function clientIp(c, config) {
  const cfIp = c.req.header('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  // Do not trust spoofable forwarded headers in production.
  if (config?.isProduction) return 'unknown';
  return c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
}

// Isolate-local fixed-window limiter. It is free-tier compatible and protects
// against bursts hitting one isolate; global abuse control should be layered at
// Cloudflare's edge (WAF/rate limiting rules) when needed.
const buckets = new Map();

export function rateLimit(c, config, { name, max, windowMs = config.rateLimitWindowMs, key }) {
  const bucketKey = key || `${name}:${clientIp(c, config)}`;
  const now = Date.now();
  const current = buckets.get(bucketKey);
  if (!current || now - current.startedAt >= windowMs) {
    buckets.set(bucketKey, { startedAt: now, count: 1 });
  } else {
    current.count += 1;
    if (current.count > max) {
      const retryAfter = Math.max(1, Math.ceil((current.startedAt + windowMs - now) / 1000));
      return { limited: true, retryAfter };
    }
  }
  if (buckets.size > 5000) {
    for (const [bucketKey, value] of buckets) {
      if (now - value.startedAt >= windowMs) buckets.delete(bucketKey);
    }
  }
  return { limited: false, retryAfter: 0 };
}

export function resetRateLimiters() {
  buckets.clear();
}

export function safeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    adBypass: Boolean(row.ad_bypass),
    createdAt: new Date(row.created_at).toISOString(),
  };
}
