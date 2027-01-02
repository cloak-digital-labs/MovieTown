import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestEnv, TestClient } from './helpers.js';
import app from '../src/app.js';
import { resetRateLimiters, sha256Base64Url, verifyPassword } from '../src/security.js';
import { buildPasswordResetEmail, buildResetUrl } from '../src/email.js';
import { getConfig } from '../src/config.js';

const alice = { name: 'Alice', email: 'alice@example.com', password: 'longpassword1' };

function resetEnv(overrides = {}) {
  return createTestEnv({
    RESEND_API_KEY: 're_test_key',
    EMAIL_FROM: 'MovieTown <no-reply@movietown.info>',
    RATE_LIMIT_MAX_FORGOT_PASSWORD: '100',
    RATE_LIMIT_MAX_FORGOT_EMAIL: '100',
    RATE_LIMIT_MAX_RESET_PASSWORD: '100',
    RATE_LIMIT_MAX_RESET_VALIDATE: '100',
    ...overrides,
  });
}

function stubEmailFetch(responder = () => new Response(JSON.stringify({ id: 'email_test' }), {
  status: 200,
  headers: { 'Content-Type': 'application/json' },
})) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const call = { url: String(url), init };
    calls.push(call);
    return responder(call);
  };
  return {
    calls,
    restore() {
      globalThis.fetch = original;
    },
  };
}

function emailPayload(call) {
  return JSON.parse(call.init.body);
}

function tokenFromPayload(payload) {
  const match = `${payload.html}\n${payload.text}`.match(/\/reset-password\?token=([A-Za-z0-9_-]+)/);
  assert.ok(match, 'reset link should be present in the email');
  return match[1];
}

async function register(client, user = alice) {
  const response = await client.request('/api/auth/register', { method: 'POST', body: user });
  assert.equal(response.status, 201);
  return response;
}

async function requestResetToken(client, email = alice.email) {
  const response = await client.request('/api/auth/forgot-password', { method: 'POST', body: { email } });
  assert.equal(response.status, 200);
  return response;
}

test('forgot password emails a branded time-limited link and stores only its hash', async () => {
  resetRateLimiters();
  const env = resetEnv();
  const client = new TestClient(app, env);
  await register(client);
  const stub = stubEmailFetch();
  try {
    const response = await client.request('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: '  Alice@Example.com  ' },
    });
    assert.equal(response.status, 200);
    assert.equal(response.body.ok, true);
    assert.equal(response.body.expiresInMinutes, 30);
    assert.match(response.body.message, /If an account exists/);
    assert.match(response.headers.get('cache-control'), /no-store/);

    assert.equal(stub.calls.length, 1);
    const call = stub.calls[0];
    assert.equal(call.url, 'https://api.resend.com/emails');
    assert.equal(call.init.method, 'POST');
    assert.equal(call.init.headers.Authorization, 'Bearer re_test_key');

    const payload = emailPayload(call);
    assert.equal(payload.from, env.EMAIL_FROM);
    assert.deepEqual(payload.to, [alice.email]);
    assert.match(payload.subject, /Reset your MovieTown password/);
    assert.match(payload.html, /MovieTown/);
    assert.match(payload.html, /Reset Password/);
    assert.match(payload.html, /30 minutes/);
    assert.match(payload.html, /If you did not request this/);
    assert.match(payload.text, /If you did not request a password reset/);
    assert.match(payload.html, /\/reset-password\?token=/);

    const token = tokenFromPayload(payload);
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(JSON.stringify(response.body).includes(token), false, 'token is never returned by the API');

    const rows = await env.DB.prepare('SELECT * FROM password_reset_tokens').all();
    assert.equal(rows.results.length, 1);
    const row = rows.results[0];
    const user = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(alice.email).first();
    assert.equal(row.user_id, user.id);
    assert.equal(row.token_hash, await sha256Base64Url(token));
    assert.notEqual(row.token_hash, token);
    assert.equal(JSON.stringify(row).includes(token), false, 'raw token is never stored');
    assert.equal(Number(row.expires_at) - Number(row.created_at), 30 * 60 * 1000);

    // Existing session remains valid until a reset is actually completed.
    const me = await client.request('/api/auth/me');
    assert.equal(me.body.user.email, alice.email);

    const validated = await client.request('/api/auth/reset-password/validate', {
      method: 'POST',
      body: { token },
    });
    assert.equal(validated.status, 200);
    assert.equal(validated.body.valid, true);
    assert.match(validated.headers.get('cache-control'), /no-store/);
    assert.ok(Date.parse(validated.body.expiresAt) > Date.now());
  } finally {
    stub.restore();
    env.DB.close();
  }
});

test('unknown email receives the same neutral confirmation and no email is sent', async () => {
  resetRateLimiters();
  const env = resetEnv();
  const client = new TestClient(app, env);
  await register(client);
  const stub = stubEmailFetch();
  try {
    const known = await requestResetToken(client, alice.email);
    assert.equal(stub.calls.length, 1);

    const unknown = await client.request('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'nobody@example.com' },
    });
    assert.equal(unknown.status, 200);
    assert.deepEqual(unknown.body, known.body);
    assert.equal(stub.calls.length, 1, 'no email is sent for unknown addresses');

    const count = await env.DB.prepare('SELECT COUNT(*) AS count FROM password_reset_tokens').first();
    assert.equal(count.count, 1);
  } finally {
    stub.restore();
    env.DB.close();
  }
});

test('requesting a new link invalidates the previous token and tokens are unique', async () => {
  resetRateLimiters();
  const env = resetEnv();
  const client = new TestClient(app, env);
  await register(client);
  const stub = stubEmailFetch();
  try {
    await requestResetToken(client);
    await requestResetToken(client);
    assert.equal(stub.calls.length, 2);
    const firstToken = tokenFromPayload(emailPayload(stub.calls[0]));
    const secondToken = tokenFromPayload(emailPayload(stub.calls[1]));
    assert.notEqual(firstToken, secondToken);

    const oldValidation = await client.request('/api/auth/reset-password/validate', {
      method: 'POST',
      body: { token: firstToken },
    });
    assert.equal(oldValidation.status, 400);
    assert.equal(oldValidation.body.code, 'RESET_TOKEN_INVALID');

    const newValidation = await client.request('/api/auth/reset-password/validate', {
      method: 'POST',
      body: { token: secondToken },
    });
    assert.equal(newValidation.status, 200);
    assert.equal(newValidation.body.valid, true);

    const rows = await env.DB.prepare('SELECT token_hash FROM password_reset_tokens').all();
    assert.equal(rows.results.length, 1);
    assert.equal(rows.results[0].token_hash, await sha256Base64Url(secondToken));
  } finally {
    stub.restore();
    env.DB.close();
  }
});

test('invalid and malformed reset tokens are rejected without changing the password', async () => {
  resetRateLimiters();
  const env = resetEnv();
  const client = new TestClient(app, env);
  await register(client);
  try {
    const bogus = 'A'.repeat(43);
    const validateBogus = await client.request('/api/auth/reset-password/validate', {
      method: 'POST',
      body: { token: bogus },
    });
    assert.equal(validateBogus.status, 400);
    assert.equal(validateBogus.body.code, 'RESET_TOKEN_INVALID');

    const resetBogus = await client.request('/api/auth/reset-password', {
      method: 'POST',
      body: { token: bogus, newPassword: 'newlongpassword2', confirmPassword: 'newlongpassword2' },
    });
    assert.equal(resetBogus.status, 400);
    assert.equal(resetBogus.body.code, 'RESET_TOKEN_INVALID');

    const malformed = await client.request('/api/auth/reset-password/validate', {
      method: 'POST',
      body: { token: 'short' },
    });
    assert.equal(malformed.status, 400);
    assert.equal(malformed.body.code, 'VALIDATION_ERROR');

    const missing = await client.request('/api/auth/reset-password', {
      method: 'POST',
      body: { newPassword: 'newlongpassword2', confirmPassword: 'newlongpassword2' },
    });
    assert.equal(missing.status, 400);
    assert.equal(missing.body.code, 'VALIDATION_ERROR');

    const login = await new TestClient(app, env).request('/api/auth/login', {
      method: 'POST',
      body: { email: alice.email, password: alice.password },
    });
    assert.equal(login.status, 200);
  } finally {
    env.DB.close();
  }
});

test('expired reset tokens are rejected, deleted, and leave the password unchanged', async () => {
  resetRateLimiters();
  const env = resetEnv();
  const client = new TestClient(app, env);
  await register(client);
  const stub = stubEmailFetch();
  try {
    await requestResetToken(client);
    const firstToken = tokenFromPayload(emailPayload(stub.calls[0]));
    const firstHash = await sha256Base64Url(firstToken);
    await env.DB.prepare('UPDATE password_reset_tokens SET expires_at = ? WHERE token_hash = ?')
      .bind(Date.now() - 1000, firstHash).run();

    const validateExpired = await client.request('/api/auth/reset-password/validate', {
      method: 'POST',
      body: { token: firstToken },
    });
    assert.equal(validateExpired.status, 400);
    assert.equal(validateExpired.body.code, 'RESET_TOKEN_INVALID');
    const afterValidate = await env.DB.prepare('SELECT COUNT(*) AS count FROM password_reset_tokens').first();
    assert.equal(afterValidate.count, 0, 'expired token is cleaned up');

    await requestResetToken(client);
    const secondToken = tokenFromPayload(emailPayload(stub.calls[1]));
    const secondHash = await sha256Base64Url(secondToken);
    await env.DB.prepare('UPDATE password_reset_tokens SET expires_at = ? WHERE token_hash = ?')
      .bind(Date.now() - 1000, secondHash).run();

    const resetExpired = await client.request('/api/auth/reset-password', {
      method: 'POST',
      body: { token: secondToken, newPassword: 'newlongpassword2', confirmPassword: 'newlongpassword2' },
    });
    assert.equal(resetExpired.status, 400);
    assert.equal(resetExpired.body.code, 'RESET_TOKEN_INVALID');

    const oldLogin = await new TestClient(app, env).request('/api/auth/login', {
      method: 'POST',
      body: { email: alice.email, password: alice.password },
    });
    assert.equal(oldLogin.status, 200, 'old password still works');
    const newLogin = await new TestClient(app, env).request('/api/auth/login', {
      method: 'POST',
      body: { email: alice.email, password: 'newlongpassword2' },
    });
    assert.equal(newLogin.status, 401, 'new password was not applied');
  } finally {
    stub.restore();
    env.DB.close();
  }
});

test('password mismatch and weak passwords are rejected without consuming the token', async () => {
  resetRateLimiters();
  const env = resetEnv();
  const client = new TestClient(app, env);
  await register(client);
  const stub = stubEmailFetch();
  try {
    await requestResetToken(client);
    const token = tokenFromPayload(emailPayload(stub.calls[0]));

    const mismatch = await client.request('/api/auth/reset-password', {
      method: 'POST',
      body: { token, newPassword: 'newlongpassword2', confirmPassword: 'differentpassword2' },
    });
    assert.equal(mismatch.status, 400);
    assert.equal(mismatch.body.code, 'VALIDATION_ERROR');
    assert.match(mismatch.body.error, /Passwords do not match/i);

    const weak = await client.request('/api/auth/reset-password', {
      method: 'POST',
      body: { token, newPassword: 'short', confirmPassword: 'short' },
    });
    assert.equal(weak.status, 400);
    assert.equal(weak.body.code, 'VALIDATION_ERROR');
    assert.match(weak.body.error, /at least 10 characters/i);

    const stillValid = await client.request('/api/auth/reset-password/validate', {
      method: 'POST',
      body: { token },
    });
    assert.equal(stillValid.status, 200);
    assert.equal(stillValid.body.valid, true);

    const oldLogin = await new TestClient(app, env).request('/api/auth/login', {
      method: 'POST',
      body: { email: alice.email, password: alice.password },
    });
    assert.equal(oldLogin.status, 200);
  } finally {
    stub.restore();
    env.DB.close();
  }
});

test('successful reset updates the hash, consumes the token once, and revokes all sessions', async () => {
  resetRateLimiters();
  const env = resetEnv();
  const first = new TestClient(app, env);
  const second = new TestClient(app, env);
  await register(first);
  const secondLogin = await second.request('/api/auth/login', {
    method: 'POST',
    body: { email: alice.email, password: alice.password },
  });
  assert.equal(secondLogin.status, 200);

  const stub = stubEmailFetch();
  try {
    await requestResetToken(first);
    const token = tokenFromPayload(emailPayload(stub.calls[0]));

    const validated = await first.request('/api/auth/reset-password/validate', {
      method: 'POST',
      body: { token },
    });
    assert.equal(validated.status, 200);

    const anonymous = new TestClient(app, env);
    const reset = await anonymous.request('/api/auth/reset-password', {
      method: 'POST',
      body: { token, newPassword: 'newlongpassword2', confirmPassword: 'newlongpassword2' },
    });
    assert.equal(reset.status, 200);
    assert.equal(reset.body.ok, true);
    assert.equal(JSON.stringify(reset.body).includes(token), false);
    assert.match(reset.headers.get('cache-control'), /no-store/);

    const rows = await env.DB.prepare('SELECT COUNT(*) AS count FROM password_reset_tokens').first();
    assert.equal(rows.count, 0, 'token is deleted after use');
    const user = await env.DB.prepare('SELECT password_hash FROM users WHERE email = ?').bind(alice.email).first();
    assert.match(user.password_hash, /^pbkdf2\$sha256\$/);
    assert.equal(await verifyPassword('longpassword1', user.password_hash), false);
    assert.equal(await verifyPassword('newlongpassword2', user.password_hash), true);

    const firstMe = await first.request('/api/auth/me');
    assert.equal(firstMe.body.user, null, 'existing session 1 is revoked');
    const secondMe = await second.request('/api/auth/me');
    assert.equal(secondMe.body.user, null, 'existing session 2 is revoked');

    const reusedValidation = await anonymous.request('/api/auth/reset-password/validate', {
      method: 'POST',
      body: { token },
    });
    assert.equal(reusedValidation.status, 400);
    assert.equal(reusedValidation.body.code, 'RESET_TOKEN_INVALID');

    const reusedReset = await anonymous.request('/api/auth/reset-password', {
      method: 'POST',
      body: { token, newPassword: 'anotherlongpass3', confirmPassword: 'anotherlongpass3' },
    });
    assert.equal(reusedReset.status, 400);
    assert.equal(reusedReset.body.code, 'RESET_TOKEN_INVALID');

    const userAfterReuse = await env.DB.prepare('SELECT password_hash FROM users WHERE email = ?').bind(alice.email).first();
    assert.equal(await verifyPassword('newlongpassword2', userAfterReuse.password_hash), true);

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
    assert.equal(newLogin.body.user.email, alice.email);
  } finally {
    stub.restore();
    env.DB.close();
  }
});

test('reset endpoints require CSRF protection', async () => {
  resetRateLimiters();
  const env = resetEnv();
  const client = new TestClient(app, env);
  for (const [path, body] of [
    ['/api/auth/forgot-password', { email: alice.email }],
    ['/api/auth/reset-password/validate', { token: 'A'.repeat(43) }],
    ['/api/auth/reset-password', { token: 'A'.repeat(43), newPassword: 'newlongpassword2', confirmPassword: 'newlongpassword2' }],
  ]) {
    const response = await client.request(path, { method: 'POST', body, skipCsrf: true });
    assert.equal(response.status, 403, `${path} rejects missing CSRF`);
    assert.equal(response.body.code, 'CSRF_INVALID');
  }
  env.DB.close();
});

test('forgot password fails honestly when the email provider is not configured', async () => {
  resetRateLimiters();
  const env = resetEnv({ RESEND_API_KEY: '', EMAIL_FROM: '' });
  const client = new TestClient(app, env);
  await register(client);
  const stub = stubEmailFetch();
  try {
    const registered = await client.request('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: alice.email },
    });
    assert.equal(registered.status, 503);
    assert.equal(registered.body.code, 'EMAIL_NOT_CONFIGURED');

    const unknown = await client.request('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'nobody@example.com' },
    });
    assert.equal(unknown.status, 503);
    assert.equal(unknown.body.code, 'EMAIL_NOT_CONFIGURED');

    assert.equal(stub.calls.length, 0);
    const rows = await env.DB.prepare('SELECT COUNT(*) AS count FROM password_reset_tokens').first();
    assert.equal(rows.count, 0);
  } finally {
    stub.restore();
    env.DB.close();
  }
});

test('email delivery failure returns an error, cleans up the token, and never logs it', async () => {
  resetRateLimiters();
  const env = resetEnv();
  const client = new TestClient(app, env);
  await register(client);
  const stub = stubEmailFetch(() => new Response(JSON.stringify({ message: 'provider down' }), { status: 500 }));
  const originalConsoleError = console.error;
  const logged = [];
  console.error = (...args) => {
    logged.push(args.map((value) => String(value)).join(' '));
  };
  try {
    const response = await client.request('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: alice.email },
    });
    assert.equal(response.status, 502);
    assert.equal(response.body.code, 'EMAIL_SEND_FAILED');
    assert.equal(JSON.stringify(response.body).includes('reset-password?token'), false);

    assert.equal(stub.calls.length, 1);
    const token = tokenFromPayload(emailPayload(stub.calls[0]));
    assert.equal(JSON.stringify(response.body).includes(token), false);
    assert.equal(logged.join('\n').includes(token), false, 'reset token must never be logged');
    assert.match(logged.join('\n'), /500/);

    const rows = await env.DB.prepare('SELECT COUNT(*) AS count FROM password_reset_tokens').first();
    assert.equal(rows.count, 0, 'unusable token is removed when delivery fails');

    const login = await new TestClient(app, env).request('/api/auth/login', {
      method: 'POST',
      body: { email: alice.email, password: alice.password },
    });
    assert.equal(login.status, 200);
  } finally {
    console.error = originalConsoleError;
    stub.restore();
    env.DB.close();
  }
});

test('forgot password is rate limited per IP and across IPs per email', async () => {
  resetRateLimiters();
  const ipEnv = resetEnv({ RATE_LIMIT_MAX_FORGOT_PASSWORD: '2' });
  const ipClient = new TestClient(app, ipEnv);
  const stub = stubEmailFetch();
  try {
    for (let i = 0; i < 2; i += 1) {
      const response = await ipClient.request('/api/auth/forgot-password', {
        method: 'POST',
        body: { email: 'nobody@example.com' },
      });
      assert.equal(response.status, 200);
    }
    const limited = await ipClient.request('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'nobody@example.com' },
    });
    assert.equal(limited.status, 429);
    assert.equal(limited.body.code, 'RATE_LIMITED');
    assert.ok(Number(limited.headers.get('retry-after')) > 0);
    assert.equal(stub.calls.length, 0);
  } finally {
    stub.restore();
    ipEnv.DB.close();
  }

  resetRateLimiters();
  const emailEnv = resetEnv({ RATE_LIMIT_MAX_FORGOT_EMAIL: '2' });
  try {
    for (let i = 0; i < 2; i += 1) {
      const client = new TestClient(app, emailEnv);
      const response = await client.request('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'cf-connecting-ip': `203.0.113.${i + 1}` },
        body: { email: 'nobody@example.com' },
      });
      assert.equal(response.status, 200);
    }
    const thirdClient = new TestClient(app, emailEnv);
    const limited = await thirdClient.request('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'cf-connecting-ip': '203.0.113.3' },
      body: { email: 'nobody@example.com' },
    });
    assert.equal(limited.status, 429);
    assert.equal(limited.body.code, 'RATE_LIMITED');
    assert.ok(Number(limited.headers.get('retry-after')) > 0);

    const otherEmail = await thirdClient.request('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'someone-else@example.com' },
    });
    assert.equal(otherEmail.status, 200, 'limit is scoped per email');
  } finally {
    emailEnv.DB.close();
  }
});

test('reset attempts and token validations are rate limited per IP', async () => {
  resetRateLimiters();
  const resetEnvLimited = resetEnv({ RATE_LIMIT_MAX_RESET_PASSWORD: '2' });
  const client = new TestClient(app, resetEnvLimited);
  try {
    for (let i = 0; i < 2; i += 1) {
      const response = await client.request('/api/auth/reset-password', {
        method: 'POST',
        body: { token: 'A'.repeat(43), newPassword: 'newlongpassword2', confirmPassword: 'newlongpassword2' },
      });
      assert.equal(response.status, 400);
    }
    const limited = await client.request('/api/auth/reset-password', {
      method: 'POST',
      body: { token: 'A'.repeat(43), newPassword: 'newlongpassword2', confirmPassword: 'newlongpassword2' },
    });
    assert.equal(limited.status, 429);
    assert.equal(limited.body.code, 'RATE_LIMITED');
    assert.ok(Number(limited.headers.get('retry-after')) > 0);
  } finally {
    resetEnvLimited.DB.close();
  }

  resetRateLimiters();
  const validateEnvLimited = resetEnv({ RATE_LIMIT_MAX_RESET_VALIDATE: '2' });
  const validateClient = new TestClient(app, validateEnvLimited);
  try {
    for (let i = 0; i < 2; i += 1) {
      const response = await validateClient.request('/api/auth/reset-password/validate', {
        method: 'POST',
        body: { token: 'A'.repeat(43) },
      });
      assert.equal(response.status, 400);
    }
    const limited = await validateClient.request('/api/auth/reset-password/validate', {
      method: 'POST',
      body: { token: 'A'.repeat(43) },
    });
    assert.equal(limited.status, 429);
    assert.equal(limited.body.code, 'RATE_LIMITED');
    assert.ok(Number(limited.headers.get('retry-after')) > 0);
  } finally {
    validateEnvLimited.DB.close();
  }
});

test('reset links use APP_URL in production instead of localhost', async () => {
  resetRateLimiters();
  const env = resetEnv({
    ENVIRONMENT: 'production',
    APP_URL: 'https://movietown.info',
    ALLOWED_ORIGINS: 'http://localhost:5173',
  });
  const client = new TestClient(app, env);
  await register(client);
  const stub = stubEmailFetch();
  try {
    await requestResetToken(client);
    assert.equal(stub.calls.length, 1);
    const payload = emailPayload(stub.calls[0]);
    const token = tokenFromPayload(payload);
    const expectedUrl = `https://movietown.info/reset-password?token=${token}`;
    assert.ok(payload.html.includes(`href="${expectedUrl}"`));
    assert.ok(payload.text.includes(expectedUrl));
    assert.equal(payload.html.includes('localhost'), false);
    assert.equal(payload.text.includes('localhost'), false);
  } finally {
    stub.restore();
    env.DB.close();
  }
});

test('reset email template escapes user-controlled fields and caps link lifetime at 30 minutes', () => {
  const config = getConfig({ PASSWORD_RESET_TTL_MINUTES: '120' });
  assert.equal(config.passwordResetTtlMs, 30 * 60 * 1000);

  const message = buildPasswordResetEmail({
    name: '<img src=x onerror=alert(1)>',
    email: 'user+<tag>@example.com',
    resetUrl: buildResetUrl('https://movietown.info/', 'token with spaces'),
    appOrigin: 'https://movietown.info/',
    expiresInMinutes: 30,
  });
  assert.equal(message.html.includes('<img src=x'), false);
  assert.ok(message.html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.equal(message.html.includes('user+<tag>@example.com'), false);
  assert.ok(message.html.includes('user+&lt;tag&gt;@example.com'));
  assert.ok(message.html.includes('https://movietown.info/reset-password?token=token%20with%20spaces'));
  assert.ok(message.html.includes('30 minutes'));
});
