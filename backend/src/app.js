import { Hono } from 'hono';
import { z } from 'zod';
import { getConfig, getRuntimeConfig } from './config.js';
import {
  HttpError,
  badRequest,
  forbidden,
  notFound,
  unauthorized,
} from './errors.js';
import {
  clearSessionCookie,
  ensureCsrfCookie,
  getSessionToken,
  hashPassword,
  safeUser,
  setSessionCookie,
  sha256Base64Url,
  verifyCsrf,
  verifyPassword,
  randomToken,
} from './security.js';
import { applyRateLimit } from './rate-limit.js';
import { redisHealthCheck } from './redis.js';
import { isEmailConfigured, sendPasswordResetEmail } from './email.js';
import {
  adBypassSchema,
  adminUserIdParamSchema,
  changePasswordSchema,
  discoverQuerySchema,
  forgotPasswordSchema,
  historyItemSchema,
  listQuerySchema,
  loginSchema,
  mediaParamSchema,
  parseBody,
  parseWith,
  profileSchema,
  providerIdParamSchema,
  providerToggleSchema,
  registerSchema,
  resetPasswordSchema,
  resetTokenSchema,
  resolveQuerySchema,
  searchQuerySchema,
  seasonParamsSchema,
  watchlistItemSchema,
} from './validation.js';
import {
  discoverTitles,
  getDetails,
  getGenres,
  getHome,
  getList,
  getSeason,
  isTmdbConfigured,
  searchTitles,
} from './tmdb.js';
import {
  listEnabledProviders,
  listProviders,
  resolvePlayback,
  serializeProvider,
} from './embeds/registry.js';
import { PROVIDER_BY_ID } from './embeds/provider-config.js';
import { writeProviderOverride } from './embeds/state.js';

const app = new Hono();
const configOf = (c) => getConfig(c.env);

async function rateLimitGuard(c, config, options) {
  const result = await applyRateLimit(c, config, options);
  if (result.limited) {
    throw new HttpError(429, 'Too many attempts. Please wait and try again.', 'RATE_LIMITED', {
      'Retry-After': String(result.retryAfter),
    });
  }
}

// --- Cross-origin and security headers -------------------------------------
app.use('*', async (c, next) => {
  const config = configOf(c);
  const origin = c.req.header('origin');
  if (origin && config.allowedOrigins.includes(origin.replace(/\/+$/, ''))) {
    c.header('Access-Control-Allow-Origin', origin);
    c.header('Access-Control-Allow-Credentials', 'true');
    c.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type,X-CSRF-Token');
    c.header('Access-Control-Max-Age', '86400');
  }
  c.header('Vary', 'Origin');
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('X-Frame-Options', 'DENY');
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  c.header('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  if (config.isProduction) c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

  if (c.req.method === 'OPTIONS') {
    if (origin && !config.allowedOrigins.includes(origin.replace(/\/+$/, ''))) {
      return c.body(null, 403);
    }
    return c.body(null, 204);
  }
  await next();
});

// --- CSRF protection for state-changing API requests ------------------------
app.use('/api/*', async (c, next) => {
  const config = configOf(c);
  if (!verifyCsrf(c, config)) {
    return c.json({ error: 'Your security token is missing or invalid. Refresh and try again.', code: 'CSRF_INVALID' }, 403);
  }
  await next();
});

// --- Auth helpers -----------------------------------------------------------
async function createSession(c, user, config) {
  const token = randomToken(32);
  const tokenHash = await sha256Base64Url(token);
  const now = Date.now();
  const expiresAt = now + config.sessionTtlMs;
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), user.id, tokenHash, expiresAt, now),
    c.env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now),
  ]);
  setSessionCookie(c, token, config);
  return { expiresAt };
}

async function attachUser(c, next) {
  c.set('user', null);
  c.set('sessionId', null);
  const token = getSessionToken(c);
  if (token) {
    const tokenHash = await sha256Base64Url(token);
    const row = await c.env.DB.prepare(
      'SELECT s.id AS session_id, u.id, u.email, u.name, u.role, u.ad_bypass, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?',
    ).bind(tokenHash, Date.now()).first();
    if (row) {
      c.set('user', {
        id: row.id,
        email: row.email,
        name: row.name,
        role: row.role,
        ad_bypass: row.ad_bypass,
        created_at: row.created_at,
      });
      c.set('sessionId', row.session_id);
    }
  }
  await next();
}

async function requireUser(c, next) {
  if (!c.get('user')) throw unauthorized();
  await next();
}

async function requireAdmin(c, next) {
  const user = c.get('user');
  if (!user) throw unauthorized();
  if (user.role !== 'admin') throw forbidden('Administrator access is required.');
  await next();
}

function noStore(c, next) {
  c.header('Cache-Control', 'private, no-store');
  return next();
}

// --- Health and CSRF --------------------------------------------------------
app.get('/api/health', async (c) => {
  const config = configOf(c);
  try {
    await c.env.DB.prepare('SELECT 1 AS ok').first();
    const redis = await Promise.race([
      redisHealthCheck(config),
      new Promise((resolve) => setTimeout(() => resolve({ status: 'timeout' }), Math.max(750, (config.redisTimeoutMs || 250) + 250))),
    ]);
    return c.json({
      status: 'ok',
      database: 'ok',
      tmdb: isTmdbConfigured(config) ? 'configured' : 'missing',
      redis: redis.status,
    });
  } catch {
    return c.json({ status: 'degraded', database: 'error', code: 'DATABASE_UNAVAILABLE' }, 503);
  }
});

app.get('/api/auth/csrf', (c) => {
  const config = configOf(c);
  c.header('Cache-Control', 'no-store');
  return c.json({ csrfToken: ensureCsrfCookie(c, config) });
});

// --- Authentication ---------------------------------------------------------
app.post('/api/auth/register', async (c) => {
  const config = configOf(c);
  await rateLimitGuard(c, config, { name: 'register', max: config.rateLimitMaxRegister });
  c.header('Cache-Control', 'no-store');
  const input = await parseBody(c, registerSchema);
  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(input.email).first();
  if (existing) throw new HttpError(409, 'An account with this email already exists.', 'EMAIL_IN_USE');

  const now = Date.now();
  const user = {
    id: crypto.randomUUID(),
    email: input.email,
    name: input.name,
    role: 'user',
    ad_bypass: 0,
    created_at: now,
  };
  const passwordHash = await hashPassword(input.password);
  try {
    await c.env.DB.prepare(
      'INSERT INTO users (id, email, name, password_hash, role, ad_bypass, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).bind(user.id, user.email, user.name, passwordHash, user.role, 0, now, now).run();
  } catch (error) {
    if (String(error?.message || '').includes('UNIQUE')) {
      throw new HttpError(409, 'An account with this email already exists.', 'EMAIL_IN_USE');
    }
    throw error;
  }
  await createSession(c, user, config);
  return c.json({ user: safeUser(user) }, 201);
});

app.post('/api/auth/login', async (c) => {
  const config = configOf(c);
  await rateLimitGuard(c, config, { name: 'login', max: config.rateLimitMaxLogin });
  c.header('Cache-Control', 'no-store');
  const input = await parseBody(c, loginSchema);
  const user = await c.env.DB.prepare(
    'SELECT id, email, name, role, ad_bypass, password_hash, created_at FROM users WHERE email = ?',
  ).bind(input.email).first();
  const valid = user
    ? await verifyPassword(input.password, user.password_hash)
    : (await hashPassword(input.password), false);
  if (!valid) throw new HttpError(401, 'Email or password is incorrect.', 'INVALID_CREDENTIALS');
  await createSession(c, user, config);
  return c.json({ user: safeUser(user) });
});

app.post('/api/auth/logout', attachUser, async (c) => {
  const config = configOf(c);
  c.header('Cache-Control', 'no-store');
  const token = getSessionToken(c);
  if (token) {
    const tokenHash = await sha256Base64Url(token);
    await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
  }
  clearSessionCookie(c, config);
  return c.json({ ok: true });
});

app.post('/api/auth/logout-all', attachUser, requireUser, async (c) => {
  const config = configOf(c);
  c.header('Cache-Control', 'no-store');
  await c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(c.get('user').id).run();
  clearSessionCookie(c, config);
  return c.json({ ok: true });
});

app.get('/api/auth/me', attachUser, (c) => {
  c.header('Cache-Control', 'no-store');
  return c.json({ user: safeUser(c.get('user')) });
});

app.patch('/api/auth/profile', attachUser, requireUser, async (c) => {
  c.header('Cache-Control', 'no-store');
  const input = await parseBody(c, profileSchema);
  const now = Date.now();
  const user = await c.env.DB.prepare(
    'UPDATE users SET name = ?, updated_at = ? WHERE id = ? RETURNING id, email, name, role, ad_bypass, created_at',
  ).bind(input.name, now, c.get('user').id).first();
  if (!user) throw notFound('Account not found.');
  return c.json({ user: safeUser(user) });
});

app.post('/api/auth/password', attachUser, requireUser, async (c) => {
  const config = configOf(c);
  await rateLimitGuard(c, config, { name: 'password', max: config.rateLimitMaxPassword, keyExtra: c.get('user')?.id || '' });
  c.header('Cache-Control', 'no-store');
  const input = await parseBody(c, changePasswordSchema);
  const user = await c.env.DB.prepare('SELECT id, password_hash FROM users WHERE id = ?')
    .bind(c.get('user').id).first();
  if (!user || !(await verifyPassword(input.currentPassword, user.password_hash))) {
    throw badRequest('Current password is incorrect.', 'INVALID_PASSWORD');
  }
  const newHash = await hashPassword(input.newPassword);
  const now = Date.now();
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').bind(newHash, now, user.id),
    c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').bind(user.id, c.get('sessionId')),
  ]);
  return c.json({ ok: true });
});

// --- Password reset -----------------------------------------------------------
// Reset links contain a 256-bit random token; only its SHA-256 hash is stored.
// Responses to the request endpoint are identical whether or not the email
// belongs to an account, preventing account enumeration.
const FORGOT_PASSWORD_MESSAGE = 'If an account exists for that email, a password reset link has been sent.';
const RESET_TOKEN_ERROR = 'This password reset link is invalid or has expired. Please request a new one.';

app.post('/api/auth/forgot-password', async (c) => {
  const config = configOf(c);
  await rateLimitGuard(c, config, { name: 'forgot-password', max: config.rateLimitMaxForgotPassword });
  c.header('Cache-Control', 'no-store');
  const input = await parseBody(c, forgotPasswordSchema);
  await rateLimitGuard(c, config, {
    name: 'forgot-email',
    max: config.rateLimitMaxForgotEmail,
    keyExtra: input.email,
    includeIp: false,
  });

  // The email provider is a hard requirement: fail honestly for every request
  // instead of faking a successful send.
  if (!isEmailConfigured(config)) {
    throw new HttpError(
      503,
      'Password reset email is not configured on this server. Please try again later.',
      'EMAIL_NOT_CONFIGURED',
    );
  }

  const expiresInMinutes = Math.max(1, Math.round(config.passwordResetTtlMs / 60000));
  const neutralResponse = {
    ok: true,
    message: FORGOT_PASSWORD_MESSAGE,
    expiresInMinutes,
  };

  const user = await c.env.DB.prepare('SELECT id, email, name FROM users WHERE email = ?')
    .bind(input.email).first();
  if (!user) return c.json(neutralResponse);

  const token = randomToken(32);
  const tokenHash = await sha256Base64Url(token);
  const now = Date.now();
  const expiresAt = now + config.passwordResetTtlMs;
  const tokenId = crypto.randomUUID();
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM password_reset_tokens WHERE user_id = ?').bind(user.id),
    c.env.DB.prepare('DELETE FROM password_reset_tokens WHERE expires_at <= ?').bind(now),
    c.env.DB.prepare(
      'INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
    ).bind(tokenId, user.id, tokenHash, expiresAt, now),
  ]);

  try {
    await sendPasswordResetEmail(config, {
      to: user.email,
      name: user.name,
      token,
      expiresInMinutes,
    });
  } catch (error) {
    // Remove the unusable token and log only diagnostic metadata, never the
    // token or the email body containing the reset link.
    await c.env.DB.prepare('DELETE FROM password_reset_tokens WHERE id = ?').bind(tokenId).run().catch(() => {});
    console.error('Password reset email delivery failed:', error?.providerStatus || error?.name || 'Error');
    throw new HttpError(
      502,
      'We could not send the password reset email right now. Please try again shortly.',
      'EMAIL_SEND_FAILED',
    );
  }

  return c.json(neutralResponse);
});

app.post('/api/auth/reset-password/validate', async (c) => {
  const config = configOf(c);
  await rateLimitGuard(c, config, { name: 'reset-validate', max: config.rateLimitMaxResetValidate });
  c.header('Cache-Control', 'no-store');
  const input = await parseBody(c, resetTokenSchema);
  const tokenHash = await sha256Base64Url(input.token);
  const now = Date.now();
  const row = await c.env.DB.prepare(
    'SELECT id, expires_at FROM password_reset_tokens WHERE token_hash = ?',
  ).bind(tokenHash).first();
  if (!row || Number(row.expires_at) <= now) {
    if (row) {
      await c.env.DB.prepare('DELETE FROM password_reset_tokens WHERE id = ?').bind(row.id).run();
    }
    throw badRequest(RESET_TOKEN_ERROR, 'RESET_TOKEN_INVALID');
  }
  return c.json({ valid: true, expiresAt: new Date(row.expires_at).toISOString() });
});

app.post('/api/auth/reset-password', async (c) => {
  const config = configOf(c);
  await rateLimitGuard(c, config, { name: 'reset-password', max: config.rateLimitMaxResetPassword });
  c.header('Cache-Control', 'no-store');
  const input = await parseBody(c, resetPasswordSchema);
  const tokenHash = await sha256Base64Url(input.token);
  const now = Date.now();
  const row = await c.env.DB.prepare(
    'SELECT id, user_id, expires_at FROM password_reset_tokens WHERE token_hash = ?',
  ).bind(tokenHash).first();
  if (!row || Number(row.expires_at) <= now) {
    if (row) {
      await c.env.DB.prepare('DELETE FROM password_reset_tokens WHERE id = ?').bind(row.id).run();
    }
    throw badRequest(RESET_TOKEN_ERROR, 'RESET_TOKEN_INVALID');
  }

  // Consume the token before hashing/updating. The conditional delete makes
  // single-use enforcement atomic if two requests race with the same token.
  const claimed = await c.env.DB.prepare(
    'DELETE FROM password_reset_tokens WHERE id = ? AND expires_at > ?',
  ).bind(row.id, now).run();
  if (Number(claimed?.meta?.changes || 0) !== 1) {
    throw badRequest(RESET_TOKEN_ERROR, 'RESET_TOKEN_INVALID');
  }

  const newHash = await hashPassword(input.newPassword);
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
      .bind(newHash, now, row.user_id),
    c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(row.user_id),
    c.env.DB.prepare('DELETE FROM password_reset_tokens WHERE user_id = ?').bind(row.user_id),
  ]);
  clearSessionCookie(c, config);
  return c.json({
    ok: true,
    message: 'Your password has been reset. You can now sign in with your new password.',
  });
});

// --- Public catalogue (cached, no personal data, no D1 reads) ---------------
const PUBLIC_CACHE = 'public, max-age=60, s-maxage=300';

app.get('/api/catalog/genres', async (c) => {
  const config = configOf(c);
  await rateLimitGuard(c, config, { name: 'catalog', max: config.rateLimitMaxCatalog, windowMs: 300000 });
  const genres = await getGenres(c.env, config);
  c.header('Cache-Control', 'public, max-age=300, s-maxage=3600');
  return c.json({ genres });
});

app.get('/api/catalog/home', async (c) => {
  const config = configOf(c);
  await rateLimitGuard(c, config, { name: 'catalog', max: config.rateLimitMaxCatalog, windowMs: 300000 });
  const home = await getHome(c.env, config);
  c.header('Cache-Control', PUBLIC_CACHE);
  return c.json(home);
});

app.get('/api/catalog/list', async (c) => {
  const config = configOf(c);
  await rateLimitGuard(c, config, { name: 'catalog', max: config.rateLimitMaxCatalog, windowMs: 300000 });
  const query = parseWith(listQuerySchema, c.req.query());
  const result = await getList(c.env, config, query);
  c.header('Cache-Control', PUBLIC_CACHE);
  return c.json(result);
});

app.get('/api/catalog/discover', async (c) => {
  const config = configOf(c);
  await rateLimitGuard(c, config, { name: 'catalog', max: config.rateLimitMaxCatalog, windowMs: 300000 });
  const query = parseWith(discoverQuerySchema, c.req.query());
  const result = await discoverTitles(c.env, config, query);
  c.header('Cache-Control', PUBLIC_CACHE);
  return c.json(result);
});

app.get('/api/catalog/search', async (c) => {
  const config = configOf(c);
  await rateLimitGuard(c, config, { name: 'search', max: config.rateLimitMaxSearch, windowMs: 300000 });
  const query = parseWith(searchQuerySchema, c.req.query());
  const result = await searchTitles(c.env, config, query);
  c.header('Cache-Control', PUBLIC_CACHE);
  return c.json(result);
});

app.get('/api/catalog/tv/:id/season/:seasonNumber', async (c) => {
  const config = configOf(c);
  await rateLimitGuard(c, config, { name: 'catalog', max: config.rateLimitMaxCatalog, windowMs: 300000 });
  const params = parseWith(seasonParamsSchema, c.req.param());
  const season = await getSeason(c.env, config, params.id, params.seasonNumber);
  if (!season) throw notFound('Season not found.');
  c.header('Cache-Control', 'public, max-age=300, s-maxage=3600');
  return c.json({ season });
});

app.get('/api/catalog/:mediaType/:id', async (c) => {
  const config = configOf(c);
  await rateLimitGuard(c, config, { name: 'catalog', max: config.rateLimitMaxCatalog, windowMs: 300000 });
  const params = parseWith(mediaParamSchema, c.req.param());
  const item = await getDetails(c.env, config, params.mediaType, params.id);
  if (!item) throw notFound('Title not found.');
  c.header('Cache-Control', 'public, max-age=300, s-maxage=3600');
  return c.json({ item });
});

// --- Playback providers -----------------------------------------------------
app.get('/api/providers', async (c) => {
  const config = await getRuntimeConfig(c.env);
  await rateLimitGuard(c, config, { name: 'catalog', max: config.rateLimitMaxCatalog, windowMs: 300000 });
  c.header('Cache-Control', 'public, max-age=60');
  return c.json({ providers: listEnabledProviders(config) });
});

app.get('/api/providers/resolve', async (c) => {
  const config = await getRuntimeConfig(c.env);
  await rateLimitGuard(c, config, { name: 'resolve', max: config.rateLimitMaxResolve, windowMs: 300000 });
  const query = parseWith(resolveQuerySchema, c.req.query());
  const result = resolvePlayback({ config, ...query });
  if (result.error) {
    if (result.error === 'UNKNOWN_PROVIDER' || result.error === 'PROVIDER_DISABLED') {
      throw notFound('This playback provider is not available.', 'PROVIDER_UNAVAILABLE');
    }
    if (result.error === 'UNSUPPORTED_MEDIA_TYPE') {
      throw badRequest('This provider does not support this media type.', 'UNSUPPORTED_MEDIA_TYPE');
    }
    if (result.error === 'INVALID_PLAYBACK_CONTEXT') {
      throw badRequest('Valid playback identifiers are required for this provider.', 'INVALID_PLAYBACK_CONTEXT');
    }
    throw new HttpError(502, 'The provider URL could not be validated.', 'PROVIDER_URL_REJECTED');
  }
  c.header('Cache-Control', 'no-store');
  return c.json(result);
});

// --- Authenticated user data (never publicly cached) ------------------------
app.use('/api/user/*', noStore, attachUser, requireUser);
app.use('/api/admin/*', noStore, attachUser, requireAdmin);
app.use('/api/admin/*', async (c, next) => {
  const config = await getRuntimeConfig(c.env);
  await rateLimitGuard(c, config, {
    name: 'admin',
    max: config.rateLimitMaxAdmin,
    windowMs: 300000,
    keyExtra: c.get('user')?.id || '',
  });
  await next();
});

function mapWatchlistRow(row) {
  return {
    tmdbId: row.tmdb_id,
    mediaType: row.media_type,
    title: row.title,
    posterPath: row.poster_path,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

function mapHistoryRow(row) {
  return {
    tmdbId: row.tmdb_id,
    mediaType: row.media_type,
    seasonNumber: row.season_number || null,
    episodeNumber: row.episode_number || null,
    title: row.title,
    posterPath: row.poster_path,
    progressSeconds: row.progress_seconds,
    durationSeconds: row.duration_seconds,
    completed: Boolean(row.completed),
    watchedAt: new Date(row.watched_at).toISOString(),
  };
}

const idParamSchema = z.object({
  mediaType: z.enum(['movie', 'tv']),
  tmdbId: z.coerce.number().int().positive().max(2147483647),
});
const listParamsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).catch(50),
  offset: z.coerce.number().int().min(0).max(10000).catch(0),
});

app.get('/api/user/watchlist', async (c) => {
  const { limit, offset } = parseWith(listParamsSchema, c.req.query());
  const rows = await c.env.DB.prepare(
    'SELECT tmdb_id, media_type, title, poster_path, created_at FROM watchlist WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
  ).bind(c.get('user').id, limit, offset).all();
  return c.json({ items: (rows.results || []).map(mapWatchlistRow) });
});

app.post('/api/user/watchlist', async (c) => {
  const input = await parseBody(c, watchlistItemSchema);
  const row = await c.env.DB.prepare(
    `INSERT INTO watchlist (user_id, tmdb_id, media_type, title, poster_path, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id, tmdb_id, media_type) DO UPDATE SET
       title = excluded.title,
       poster_path = excluded.poster_path
     RETURNING tmdb_id, media_type, title, poster_path, created_at`,
  ).bind(c.get('user').id, input.tmdbId, input.mediaType, input.title, input.posterPath ?? null, Date.now()).first();
  return c.json({ item: mapWatchlistRow(row) }, 201);
});

app.delete('/api/user/watchlist/:mediaType/:tmdbId', async (c) => {
  const params = parseWith(idParamSchema, c.req.param());
  const result = await c.env.DB.prepare(
    'DELETE FROM watchlist WHERE user_id = ? AND tmdb_id = ? AND media_type = ?',
  ).bind(c.get('user').id, params.tmdbId, params.mediaType).run();
  return c.json({ ok: true, removed: Number(result?.meta?.changes || 0) > 0 });
});

app.get('/api/user/history', async (c) => {
  const { limit, offset } = parseWith(listParamsSchema, c.req.query());
  const rows = await c.env.DB.prepare(
    `SELECT tmdb_id, media_type, season_number, episode_number, title, poster_path,
            progress_seconds, duration_seconds, completed, watched_at
     FROM watch_history WHERE user_id = ?
     ORDER BY watched_at DESC, id DESC LIMIT ? OFFSET ?`,
  ).bind(c.get('user').id, limit, offset).all();
  return c.json({ items: (rows.results || []).map(mapHistoryRow) });
});

app.post('/api/user/history', async (c) => {
  const input = await parseBody(c, historyItemSchema);
  const season = input.seasonNumber ?? 0;
  const episode = input.episodeNumber ?? 0;
  const progress = input.progressSeconds ?? 0;
  const duration = input.durationSeconds ?? 0;
  const completed = duration > 0 && progress / duration >= 0.95 ? 1 : 0;
  const row = await c.env.DB.prepare(
    `INSERT INTO watch_history
       (user_id, tmdb_id, media_type, season_number, episode_number, title, poster_path,
        progress_seconds, duration_seconds, completed, watched_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id, tmdb_id, media_type, season_number, episode_number) DO UPDATE SET
       title = excluded.title,
       poster_path = excluded.poster_path,
       progress_seconds = CASE WHEN excluded.progress_seconds > 0 THEN excluded.progress_seconds ELSE watch_history.progress_seconds END,
       duration_seconds = CASE WHEN excluded.duration_seconds > 0 THEN excluded.duration_seconds ELSE watch_history.duration_seconds END,
       completed = CASE WHEN excluded.progress_seconds > 0 OR excluded.duration_seconds > 0 THEN excluded.completed ELSE watch_history.completed END,
       watched_at = excluded.watched_at
     RETURNING tmdb_id, media_type, season_number, episode_number, title, poster_path,
               progress_seconds, duration_seconds, completed, watched_at`,
  ).bind(
    c.get('user').id, input.tmdbId, input.mediaType, season, episode, input.title,
    input.posterPath ?? null, progress, duration, completed, Date.now(),
  ).first();
  return c.json({ item: mapHistoryRow(row) }, 201);
});

app.get('/api/user/continue', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT tmdb_id, media_type, season_number, episode_number, title, poster_path,
            progress_seconds, duration_seconds, completed, watched_at
     FROM watch_history WHERE user_id = ? AND completed = 0
     ORDER BY watched_at DESC, id DESC LIMIT 20`,
  ).bind(c.get('user').id).all();
  return c.json({ items: (rows.results || []).map(mapHistoryRow) });
});

app.delete('/api/user/history/:mediaType/:tmdbId', async (c) => {
  const params = parseWith(idParamSchema, c.req.param());
  const season = c.req.query('season');
  const episode = c.req.query('episode');
  const hasSeason = season !== undefined && episode !== undefined && /^\d{1,3}$/.test(season) && /^\d{1,3}$/.test(episode);
  const result = hasSeason
    ? await c.env.DB.prepare(
      'DELETE FROM watch_history WHERE user_id = ? AND tmdb_id = ? AND media_type = ? AND season_number = ? AND episode_number = ?',
    ).bind(c.get('user').id, params.tmdbId, params.mediaType, Number(season), Number(episode)).run()
    : await c.env.DB.prepare(
      'DELETE FROM watch_history WHERE user_id = ? AND tmdb_id = ? AND media_type = ?',
    ).bind(c.get('user').id, params.tmdbId, params.mediaType).run();
  return c.json({ ok: true, removed: Number(result?.meta?.changes || 0) > 0 });
});

// --- Admin (diagnostics + provider on/off; roles are assigned via CLI) ---
app.get('/api/admin/stats', async (c) => {
  const [users, watchlist, history, recent] = await c.env.DB.batch([
    c.env.DB.prepare('SELECT COUNT(*) AS count FROM users'),
    c.env.DB.prepare('SELECT COUNT(*) AS count FROM watchlist'),
    c.env.DB.prepare('SELECT COUNT(*) AS count FROM watch_history'),
    c.env.DB.prepare('SELECT id, email, name, role, ad_bypass, created_at FROM users ORDER BY created_at DESC LIMIT 10'),
  ]);
  const countOf = (result) => Number(result?.results?.[0]?.count || 0);
  return c.json({
    totals: {
      users: countOf(users),
      watchlistItems: countOf(watchlist),
      historyItems: countOf(history),
    },
    recentUsers: (recent?.results || []).map((row) => ({
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      adBypass: Boolean(row.ad_bypass),
      createdAt: new Date(row.created_at).toISOString(),
    })),
  });
});

app.get('/api/admin/users', async (c) => {
  const { limit, offset } = parseWith(listParamsSchema, c.req.query());
  const rows = await c.env.DB.prepare(
    'SELECT id, email, name, role, ad_bypass, created_at FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?',
  ).bind(limit, offset).all();
  return c.json({
    users: (rows.results || []).map((row) => ({
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      adBypass: Boolean(row.ad_bypass),
      createdAt: new Date(row.created_at).toISOString(),
    })),
  });
});

app.patch('/api/admin/users/:userId/ad-bypass', async (c) => {
  const { userId } = parseWith(adminUserIdParamSchema, c.req.param());
  const input = await parseBody(c, adBypassSchema);
  const now = Date.now();
  const row = await c.env.DB.prepare(
    'UPDATE users SET ad_bypass = ?, updated_at = ? WHERE id = ? RETURNING id, email, name, role, ad_bypass, created_at',
  ).bind(input.adBypass ? 1 : 0, now, userId).first();
  if (!row) throw notFound('User not found.', 'USER_NOT_FOUND');
  return c.json({
    user: {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      adBypass: Boolean(row.ad_bypass),
      createdAt: new Date(row.created_at).toISOString(),
    },
  });
});

app.get('/api/admin/providers', async (c) => {
  const config = await getRuntimeConfig(c.env);
  return c.json({ providers: listProviders(config) });
});

app.patch('/api/admin/providers/:providerId', async (c) => {
  const { providerId } = parseWith(providerIdParamSchema, c.req.param());
  const definition = PROVIDER_BY_ID.get(providerId);
  if (!definition) throw notFound('Provider not found.', 'PROVIDER_NOT_FOUND');
  const input = await parseBody(c, providerToggleSchema);
  const overrides = await writeProviderOverride(c.env, providerId, input.enabled);
  const config = getConfig(c.env, overrides);
  return c.json({ provider: serializeProvider(definition, config) });
});

// --- Fallbacks --------------------------------------------------------------
app.notFound((c) => c.json({ error: 'API route not found.', code: 'NOT_FOUND' }, 404));

app.onError((error, c) => {
  const config = configOf(c);
  if (error instanceof HttpError) {
    for (const [header, value] of Object.entries(error.headers || {})) c.header(header, value);
    return c.json({ error: error.message, code: error.code }, error.status);
  }
  // Keep logs minimal and never include request bodies, cookies or secrets.
  console.error('MovieTown API error:', error?.name || 'Error', error?.code || '');
  return c.json({
    error: config.isProduction ? 'Something went wrong. Please try again.' : (error?.message || 'Something went wrong.'),
    code: 'INTERNAL_ERROR',
  }, 500);
});

export default app;
