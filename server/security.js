import { getCookie, setCookie } from 'hono/cookie';
import { getEnv, isProduction } from './config.js';

const encoder = new TextEncoder();
const env = getEnv;
const SESSION_COOKIE = 'movietown_session';
const CSRF_COOKIE = 'movietown_csrf';

export function randomToken(bytes = 32) {
  const values = new Uint8Array(bytes);
  crypto.getRandomValues(values);
  return btoa(String.fromCharCode(...values)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function randomOtp() {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return String(values[0] % 1000000).padStart(6, '0');
}

async function sha256(value) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return new Uint8Array(digest);
}

export async function hashToken(token) {
  const bytes = await sha256(token);
  return btoa(String.fromCharCode(...bytes));
}

function toBase64(bytes) {
  return btoa(String.fromCharCode(...bytes));
}
function fromBase64(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
function equalBytes(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= a[i] ^ b[i];
  return difference === 0;
}

// PBKDF2 is implemented with Web Crypto so password hashing works in Node and Workers.
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iterations = 210000;
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    512,
  );
  return `pbkdf2$${iterations}$${toBase64(salt)}$${toBase64(new Uint8Array(bits))}`;
}

export async function verifyPassword(password, stored) {
  try {
    const [algorithm, iterations, salt, expected] = String(stored).split('$');
    if (algorithm !== 'pbkdf2') return false;
    const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(salt), iterations: Number(iterations) },
      key,
      512,
    );
    return equalBytes(new Uint8Array(bits), fromBase64(expected));
  } catch {
    return false;
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: isProduction(),
    sameSite: 'Lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  };
}

export function setSessionCookie(c, token) {
  setCookie(c, SESSION_COOKIE, token, sessionCookieOptions());
}

export function clearSessionCookie(c) {
  setCookie(c, SESSION_COOKIE, '', { ...sessionCookieOptions(), maxAge: 0 });
}

export function getSessionToken(c) {
  return getCookie(c, SESSION_COOKIE);
}

export function ensureCsrfCookie(c) {
  let token = getCookie(c, CSRF_COOKIE);
  if (!token) {
    token = randomToken(24);
    setCookie(c, CSRF_COOKIE, token, {
      httpOnly: false,
      secure: isProduction(),
      sameSite: 'Lax',
      path: '/',
      maxAge: 60 * 60 * 24,
    });
  }
  return token;
}

export async function csrfProtection(c, next) {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(c.req.method)) {
    const cookieToken = getCookie(c, CSRF_COOKIE);
    const headerToken = c.req.header('x-csrf-token');
    if (!cookieToken || !headerToken || cookieToken !== headerToken) {
      return c.json({ error: 'Your security token is missing or invalid. Refresh and try again.' }, 403);
    }
  }
  await next();
}

const attempts = new Map();
export function loginRateLimit(c, next) {
  const key = `${clientIp(c)}:${c.req.path}`;
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const max = Number(env().RATE_LIMIT_MAX || 20);
  const current = attempts.get(key);
  if (!current || now - current.startedAt > windowMs) {
    attempts.set(key, { startedAt: now, count: 1 });
  } else {
    current.count += 1;
    if (current.count > max) return c.json({ error: 'Too many login attempts. Please wait 15 minutes.' }, 429);
  }
  if (attempts.size > 5000) {
    for (const [mapKey, value] of attempts) if (now - value.startedAt > windowMs) attempts.delete(mapKey);
  }
  return next();
}

export function clientIp(c) {
  return c.req.header('cf-connecting-ip')?.trim()
    || c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
    || 'local';
}

export function safeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    avatarUrl: user.avatarUrl,
    favoriteGenres: user.favoriteGenres || [],
    createdAt: user.createdAt,
  };
}
