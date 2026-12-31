import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestEnv, TestClient } from './helpers.js';
import app from '../src/app.js';
import { resetRateLimiters } from '../src/security.js';

const alice = { name: 'Alice', email: 'alice@example.com', password: 'longpassword1' };

test('registration always creates a normal user and rejects role injection', async () => {
  resetRateLimiters();
  const env = createTestEnv();
  const client = new TestClient(app, env);

  const injected = await client.request('/api/auth/register', {
    method: 'POST',
    body: { ...alice, role: 'admin' },
  });
  assert.equal(injected.status, 400);
  assert.equal(injected.body.code, 'VALIDATION_ERROR');

  const created = await client.request('/api/auth/register', { method: 'POST', body: alice });
  assert.equal(created.status, 201);
  assert.equal(created.body.user.role, 'user');
  assert.equal(created.body.user.email, alice.email);
  assert.equal('passwordHash' in created.body.user, false);
  assert.equal('password_hash' in created.body.user, false);

  const row = await env.DB.prepare('SELECT role, password_hash FROM users WHERE email = ?').bind(alice.email).first();
  assert.equal(row.role, 'user');
  assert.match(row.password_hash, /^pbkdf2\$sha256\$/);

  const duplicate = await new TestClient(app, env).request('/api/auth/register', { method: 'POST', body: alice });
  assert.equal(duplicate.status, 409);
  env.DB.close();
});

test('login, current session, logout and session expiry', async () => {
  resetRateLimiters();
  const env = createTestEnv();
  const client = new TestClient(app, env);
  await client.request('/api/auth/register', { method: 'POST', body: alice });

  const me = await client.request('/api/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, alice.email);
  assert.match(me.headers.get('cache-control'), /no-store/);

  const anonymous = new TestClient(app, env);
  const anonMe = await anonymous.request('/api/auth/me');
  assert.equal(anonMe.status, 200);
  assert.equal(anonMe.body.user, null);

  const wrong = await anonymous.request('/api/auth/login', {
    method: 'POST',
    body: { email: alice.email, password: 'not-the-password' },
  });
  assert.equal(wrong.status, 401);

  const login = await anonymous.request('/api/auth/login', {
    method: 'POST',
    body: { email: alice.email, password: alice.password },
  });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.email, alice.email);

  const logout = await anonymous.request('/api/auth/logout', { method: 'POST' });
  assert.equal(logout.status, 200);
  const afterLogout = await anonymous.request('/api/auth/me');
  assert.equal(afterLogout.body.user, null);

  // Expire the original session and verify it is no longer accepted.
  await env.DB.prepare('UPDATE sessions SET expires_at = ?').bind(Date.now() - 1000).run();
  const expired = await client.request('/api/auth/me');
  assert.equal(expired.body.user, null);
  env.DB.close();
});

test('password change verifies current password and revokes other sessions', async () => {
  resetRateLimiters();
  const env = createTestEnv();
  const first = new TestClient(app, env);
  await first.request('/api/auth/register', { method: 'POST', body: alice });
  const second = new TestClient(app, env);
  await second.request('/api/auth/login', {
    method: 'POST',
    body: { email: alice.email, password: alice.password },
  });

  const wrongCurrent = await first.request('/api/auth/password', {
    method: 'POST',
    body: { currentPassword: 'wrong-password', newPassword: 'newlongpassword2' },
  });
  assert.equal(wrongCurrent.status, 400);
  assert.equal(wrongCurrent.body.code, 'INVALID_PASSWORD');

  const changed = await first.request('/api/auth/password', {
    method: 'POST',
    body: { currentPassword: alice.password, newPassword: 'newlongpassword2' },
  });
  assert.equal(changed.status, 200);

  const firstMe = await first.request('/api/auth/me');
  assert.equal(firstMe.body.user.email, alice.email, 'current session remains valid');
  const secondMe = await second.request('/api/auth/me');
  assert.equal(secondMe.body.user, null, 'other sessions are revoked');

  const oldLogin = await new TestClient(app, env).request('/api/auth/login', {
    method: 'POST',
    body: { email: alice.email, password: alice.password },
  });
  assert.equal(oldLogin.status, 401);
  const newLogin = await new TestClient(app, env).request('/api/auth/login', {
    method: 'POST',
    body: { email: alice.email, password: 'newlongpassword2' },
  });
  assert.equal(newLogin.status, 200);
  env.DB.close();
});

test('admin routes require admin role and profile updates work', async () => {
  resetRateLimiters();
  const env = createTestEnv();
  const userClient = new TestClient(app, env);
  await userClient.request('/api/auth/register', { method: 'POST', body: alice });

  const denied = await userClient.request('/api/admin/stats');
  assert.equal(denied.status, 403);

  const profile = await userClient.request('/api/auth/profile', {
    method: 'PATCH',
    body: { name: 'Alice Updated' },
  });
  assert.equal(profile.status, 200);
  assert.equal(profile.body.user.name, 'Alice Updated');

  // Controlled server-side promotion only.
  await env.DB.prepare("UPDATE users SET role = 'admin' WHERE email = ?").bind(alice.email).run();
  const allowed = await userClient.request('/api/admin/stats');
  assert.equal(allowed.status, 200);
  assert.equal(allowed.body.totals.users, 1);
  assert.match(allowed.headers.get('cache-control'), /no-store/);
  env.DB.close();
});

test('login rate limiting returns 429 with Retry-After', async () => {
  resetRateLimiters();
  const env = createTestEnv({ RATE_LIMIT_MAX_LOGIN: '2' });
  const client = new TestClient(app, env);
  for (let i = 0; i < 2; i += 1) {
    const attempt = await client.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'nobody@example.com', password: 'wrong-password' },
    });
    assert.equal(attempt.status, 401);
  }
  const limited = await client.request('/api/auth/login', {
    method: 'POST',
    body: { email: 'nobody@example.com', password: 'wrong-password' },
  });
  assert.equal(limited.status, 429);
  assert.equal(limited.body.code, 'RATE_LIMITED');
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  env.DB.close();
});

test('validation rejects malformed and oversized payloads', async () => {
  resetRateLimiters();
  const env = createTestEnv();
  const client = new TestClient(app, env);
  const short = await client.request('/api/auth/register', {
    method: 'POST',
    body: { name: 'A', email: 'not-an-email', password: 'short' },
  });
  assert.equal(short.status, 400);
  assert.equal(short.body.code, 'VALIDATION_ERROR');

  const invalidJson = await app.request('http://localhost/api/auth/register', {
    method: 'POST',
    headers: {
      Origin: 'http://localhost:5173',
      'Content-Type': 'application/json',
      'X-CSRF-Token': 'x',
      Cookie: 'mt_csrf=x',
    },
    body: '{bad json',
  }, env);
  // CSRF passes; JSON parsing fails cleanly.
  assert.equal(invalidJson.status, 400);
  const invalidBody = await invalidJson.json();
  assert.equal(invalidBody.code, 'INVALID_JSON');
  env.DB.close();
});

test('admin can toggle ad bypass per user and it persists in auth state', async () => {
  resetRateLimiters();
  const env = createTestEnv();
  const admin = new TestClient(app, env);
  const user = new TestClient(app, env);

  const adminReg = await admin.request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Admin', email: 'admin-ads@example.com', password: 'longpassword1' },
  });
  assert.equal(adminReg.status, 201);
  assert.equal(adminReg.body.user.adBypass, false);

  const userReg = await user.request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Bob', email: 'bob-ads@example.com', password: 'longpassword1' },
  });
  assert.equal(userReg.status, 201);
  assert.equal(userReg.body.user.adBypass, false);
  const userId = userReg.body.user.id;

  // Non-admin cannot toggle.
  const denied = await user.request(`/api/admin/users/${userId}/ad-bypass`, {
    method: 'PATCH',
    body: { adBypass: true },
  });
  assert.equal(denied.status, 403);

  // Promote admin.
  await env.DB.prepare("UPDATE users SET role = 'admin' WHERE email = 'admin-ads@example.com'").run();

  // Invalid payloads.
  const badBody = await admin.request(`/api/admin/users/${userId}/ad-bypass`, {
    method: 'PATCH',
    body: { adBypass: 'yes' },
  });
  assert.equal(badBody.status, 400);
  assert.equal(badBody.body.code, 'VALIDATION_ERROR');

  const missing = await admin.request(`/api/admin/users/${userId}/ad-bypass`, {
    method: 'PATCH',
    body: {},
  });
  assert.equal(missing.status, 400);

  const unknown = await admin.request('/api/admin/users/00000000-0000-0000-0000-000000000000/ad-bypass', {
    method: 'PATCH',
    body: { adBypass: true },
  });
  assert.equal(unknown.status, 404);

  // Toggle on.
  const enabled = await admin.request(`/api/admin/users/${userId}/ad-bypass`, {
    method: 'PATCH',
    body: { adBypass: true },
  });
  assert.equal(enabled.status, 200);
  assert.equal(enabled.body.user.id, userId);
  assert.equal(enabled.body.user.adBypass, true);

  // Persisted in DB.
  const row = await env.DB.prepare('SELECT ad_bypass FROM users WHERE id = ?').bind(userId).first();
  assert.equal(row.ad_bypass, 1);

  // Reflected in user auth state (/api/auth/me).
  const me = await user.request('/api/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.user.adBypass, true);

  // Admin users list includes adBypass.
  const list = await admin.request('/api/admin/users?limit=10');
  assert.equal(list.status, 200);
  const listed = list.body.users.find((entry) => entry.id === userId);
  assert.equal(listed.adBypass, true);

  // Toggle off.
  const disabled = await admin.request(`/api/admin/users/${userId}/ad-bypass`, {
    method: 'PATCH',
    body: { adBypass: false },
  });
  assert.equal(disabled.status, 200);
  assert.equal(disabled.body.user.adBypass, false);

  const meAfter = await user.request('/api/auth/me');
  assert.equal(meAfter.body.user.adBypass, false);

  env.DB.close();
});
