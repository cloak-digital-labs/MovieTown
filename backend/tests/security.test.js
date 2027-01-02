import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, createTestEnv, TestClient } from './helpers.js';
import app from '../src/app.js';
import { hashPassword, verifyPassword, timingSafeEqualStrings } from '../src/security.js';
import { validateEmbedUrl, isValidTmdbId, isValidSeasonOrEpisode } from '../src/embeds/validation.js';
import { getConfig } from '../src/config.js';

test('password hashing uses PBKDF2-SHA256 and verifies safely', async () => {
  const hash = await hashPassword('correct horse battery staple');
  assert.match(hash, /^pbkdf2\$sha256\$100000\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/);
  assert.equal(await verifyPassword('correct horse battery staple', hash), true);
  assert.equal(await verifyPassword('wrong password', hash), false);
  const second = await hashPassword('correct horse battery staple');
  assert.notEqual(hash, second, 'unique salt per hash');
  assert.equal(await verifyPassword('correct horse battery staple', second), true);
  assert.equal(await verifyPassword('x', 'not-a-hash'), false);
  assert.equal(timingSafeEqualStrings('abc', 'abc'), true);
  assert.equal(timingSafeEqualStrings('abc', 'abd'), false);
});

test('embed URL allowlist rejects unsafe URLs and invalid IDs', () => {
  assert.equal(validateEmbedUrl('https://player.videasy.org/movie/550', ['player.videasy.org']), 'https://player.videasy.org/movie/550');
  assert.equal(validateEmbedUrl('http://player.videasy.org/movie/550', ['player.videasy.org']), null);
  assert.equal(validateEmbedUrl('https://evil.example/movie/550', ['player.videasy.org']), null);
  assert.equal(validateEmbedUrl('https://user:pass@player.videasy.org/movie/550', ['player.videasy.org']), null);
  assert.equal(validateEmbedUrl('https://player.videasy.org:8443/movie/550', ['player.videasy.org']), null);
  assert.equal(validateEmbedUrl('javascript:alert(1)', ['player.videasy.org']), null);
  assert.equal(isValidTmdbId(550), true);
  assert.equal(isValidTmdbId(0), false);
  assert.equal(isValidTmdbId(-1), false);
  assert.equal(isValidTmdbId(2147483648), false);
  assert.equal(isValidTmdbId('550'), false);
  assert.equal(isValidSeasonOrEpisode(1), true);
  assert.equal(isValidSeasonOrEpisode(0), false);
  assert.equal(isValidSeasonOrEpisode(1000), false);
});

test('provider flags independently disable providers', () => {
  const config = getConfig({
    EMBED_VIDEASY_ENABLED: 'false',
    EMBED_VIDSRC_ENABLED: 'true',
    EMBED_CINESRC_ENABLED: 'false',
    EMBED_VIDLINK_ENABLED: 'false',
    EMBED_VIDZEE_ENABLED: 'false',
    ENVIRONMENT: 'production',
  });
  assert.equal(config.providerFlags.videasy, false);
  assert.equal(config.providerFlags.vidsrc, true);
  assert.equal(config.providerFlags.cinesrc, false);
  assert.equal(config.providerFlags.vidlink, false);
  assert.equal(config.providerFlags.vidzee, false);
  assert.equal(config.providerFlags.vidfast, true);
  assert.equal(config.isProduction, true);
  assert.deepEqual(config.allowedOrigins, ['http://localhost:5173']);
});

test('migrations create the required tables and expected indexes', () => {
  const db = createTestDb();
  const tables = db.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all().map((row) => row.name);
  assert.deepEqual(tables, ['password_reset_tokens', 'sessions', 'sqlite_sequence', 'users', 'watch_history', 'watchlist']);
  const indexes = db.db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_%' ORDER BY name").all().map((row) => row.name);
  assert.ok(indexes.includes('idx_sessions_token_hash') || db.db.prepare("SELECT sql FROM sqlite_master WHERE name = 'sessions'").get().sql.includes('token_hash TEXT NOT NULL UNIQUE'));
  assert.ok(indexes.includes('idx_watchlist_user_created'));
  assert.ok(indexes.includes('idx_watch_history_user_watched'));
  assert.ok(indexes.includes('idx_watch_history_user_continue'));
  assert.ok(indexes.includes('idx_password_reset_tokens_user_id'));
  assert.ok(indexes.includes('idx_password_reset_tokens_expires_at'));
  db.close();
});

test('database constraints and cascades are enforced', () => {
  const db = createTestDb();
  const now = Date.now();
  db.db.prepare('INSERT INTO users (id, email, name, password_hash, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run('u1', 'a@example.com', 'A', 'hash', 'user', now, now);
  assert.throws(() => {
    db.db.prepare('INSERT INTO users (id, email, name, password_hash, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run('u2', 'b@example.com', 'B', 'hash', 'admin-hacker', now, now);
  }, /CHECK constraint failed/);
  db.db.prepare('INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
    .run('s1', 'u1', 'tokenhash', now + 1000, now);
  db.db.prepare('PRAGMA foreign_keys = ON;').run();
  assert.throws(() => {
    db.db.prepare("INSERT INTO watchlist (user_id, tmdb_id, media_type, title, created_at) VALUES ('missing', 1, 'movie', 'X', ?)").run(now);
  }, /FOREIGN KEY constraint failed/);
  db.db.prepare("DELETE FROM users WHERE id = 'u1'").run();
  const sessions = db.db.prepare('SELECT COUNT(*) AS count FROM sessions').get();
  assert.equal(sessions.count, 0);
  db.close();
});

test('CORS allows only configured origins and sets security headers', async () => {
  const env = createTestEnv();
  const allowed = await app.request('http://localhost/api/health', {
    headers: { Origin: 'http://localhost:5173' },
  }, env);
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  assert.equal(allowed.headers.get('access-control-allow-credentials'), 'true');
  assert.equal(allowed.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(allowed.headers.get('x-frame-options'), 'DENY');
  const health = await allowed.json();
  assert.equal(health.status, 'ok');
  assert.equal(health.database, 'ok');
  assert.equal(health.tmdb, 'configured');

  const blocked = await app.request('http://localhost/api/health', {
    headers: { Origin: 'https://evil.example' },
  }, env);
  assert.equal(blocked.headers.get('access-control-allow-origin'), null);

  const preflight = await app.request('http://localhost/api/auth/login', {
    method: 'OPTIONS',
    headers: { Origin: 'http://localhost:5173' },
  }, env);
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-headers'), 'Content-Type,X-CSRF-Token');

  const blockedPreflight = await app.request('http://localhost/api/auth/login', {
    method: 'OPTIONS',
    headers: { Origin: 'https://evil.example' },
  }, env);
  assert.equal(blockedPreflight.status, 403);
  env.DB.close();
});

test('state-changing requests require a matching CSRF token and allowed origin', async () => {
  const env = createTestEnv();
  const client = new TestClient(app, env);
  const noToken = await client.request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Alice', email: 'alice@example.com', password: 'longpassword1' },
    skipCsrf: true,
  });
  assert.equal(noToken.status, 403);
  assert.equal(noToken.body.code, 'CSRF_INVALID');

  await client.fetchCsrf();
  const badToken = await client.request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Alice', email: 'alice@example.com', password: 'longpassword1' },
    headers: { 'X-CSRF-Token': 'wrong-token' },
  });
  assert.equal(badToken.status, 403);

  const badOrigin = await client.request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Alice', email: 'alice@example.com', password: 'longpassword1' },
    origin: 'https://evil.example',
  });
  assert.equal(badOrigin.status, 403);
  env.DB.close();
});

test('production sessions use Secure, HttpOnly, SameSite=Lax cookies', async () => {
  const env = createTestEnv({ ENVIRONMENT: 'production', ALLOWED_ORIGINS: 'https://movietown.info' });
  const client = new TestClient(app, env);
  await client.fetchCsrf();
  const result = await client.request('/api/auth/register', {
    method: 'POST',
    origin: 'https://movietown.info',
    body: { name: 'Prod User', email: 'prod@example.com', password: 'longpassword1' },
  });
  assert.equal(result.status, 201);
  const setCookie = result.headers.getSetCookie().join('\n');
  assert.match(setCookie, /mt_session=/);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /Secure/i);
  assert.match(setCookie, /SameSite=Lax/i);
  assert.match(setCookie, /Path=\//);
  env.DB.close();
});
