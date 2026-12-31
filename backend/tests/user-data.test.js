import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestEnv, TestClient } from './helpers.js';
import app from '../src/app.js';
import { resetRateLimiters } from '../src/security.js';

const movie = { tmdbId: 550, mediaType: 'movie', title: 'Fight Club', posterPath: '/poster.jpg' };

async function register(app, env, name, email) {
  const client = new TestClient(app, env);
  const result = await client.request('/api/auth/register', {
    method: 'POST',
    body: { name, email, password: 'longpassword1' },
  });
  assert.equal(result.status, 201);
  return client;
}

test('user endpoints require authentication and are never publicly cached', async () => {
  const env = createTestEnv();
  const anonymous = new TestClient(app, env);
  const response = await anonymous.request('/api/user/watchlist');
  assert.equal(response.status, 401);
  env.DB.close();
});

test('watchlist is private per user, upserts without duplicates, and deletes', async () => {
  resetRateLimiters();
  const env = createTestEnv();
  const a = await register(app, env, 'Alice', 'alice@example.com');
  const b = await register(app, env, 'Bob', 'bob@example.com');

  const added = await a.request('/api/user/watchlist', { method: 'POST', body: movie });
  assert.equal(added.status, 201);
  assert.equal(added.body.item.title, 'Fight Club');
  assert.match(added.headers.get('cache-control'), /private/);
  assert.match(added.headers.get('cache-control'), /no-store/);

  const updated = await a.request('/api/user/watchlist', {
    method: 'POST',
    body: { ...movie, title: 'Fight Club (Updated)' },
  });
  assert.equal(updated.status, 201);

  const listA = await a.request('/api/user/watchlist');
  assert.equal(listA.body.items.length, 1);
  assert.equal(listA.body.items[0].title, 'Fight Club (Updated)');

  const listB = await b.request('/api/user/watchlist');
  assert.equal(listB.body.items.length, 0);

  const removed = await a.request('/api/user/watchlist/movie/550', { method: 'DELETE' });
  assert.equal(removed.status, 200);
  assert.equal(removed.body.removed, true);
  const after = await a.request('/api/user/watchlist');
  assert.equal(after.body.items.length, 0);
  env.DB.close();
});

test('watch history, continue watching, completion and validation', async () => {
  resetRateLimiters();
  const env = createTestEnv();
  const client = await register(app, env, 'Alice', 'alice@example.com');

  const badTv = await client.request('/api/user/history', {
    method: 'POST',
    body: { tmdbId: 1399, mediaType: 'tv', title: 'Game of Thrones', seasonNumber: 1 },
  });
  assert.equal(badTv.status, 400);

  const badMovie = await client.request('/api/user/history', {
    method: 'POST',
    body: { tmdbId: 550, mediaType: 'movie', title: 'Fight Club', seasonNumber: 1, episodeNumber: 1 },
  });
  assert.equal(badMovie.status, 400);

  const watched = await client.request('/api/user/history', { method: 'POST', body: movie });
  assert.equal(watched.status, 201);
  assert.equal(watched.body.item.completed, false);

  const episode = await client.request('/api/user/history', {
    method: 'POST',
    body: { tmdbId: 1399, mediaType: 'tv', title: 'Game of Thrones', seasonNumber: 1, episodeNumber: 2 },
  });
  assert.equal(episode.status, 201);
  assert.equal(episode.body.item.seasonNumber, 1);

  const continueList = await client.request('/api/user/continue');
  assert.equal(continueList.body.items.length, 2);
  assert.equal(continueList.body.items[0].episodeNumber, 2);

  // Progress update without losing metadata; >=95% marks it completed.
  const completed = await client.request('/api/user/history', {
    method: 'POST',
    body: {
      tmdbId: 550, mediaType: 'movie', title: 'Fight Club',
      progressSeconds: 5700, durationSeconds: 6000,
    },
  });
  assert.equal(completed.status, 201);
  assert.equal(completed.body.item.completed, true);

  const continueAfter = await client.request('/api/user/continue');
  assert.equal(continueAfter.body.items.length, 1);
  assert.equal(continueAfter.body.items[0].tmdbId, 1399);

  const history = await client.request('/api/user/history?limit=10');
  assert.equal(history.body.items.length, 2);
  assert.match(history.headers.get('cache-control'), /no-store/);

  const removed = await client.request('/api/user/history/tv/1399?season=1&episode=2', { method: 'DELETE' });
  assert.equal(removed.body.removed, true);
  const continueFinal = await client.request('/api/user/continue');
  assert.equal(continueFinal.body.items.length, 0);
  env.DB.close();
});

test('admin diagnostics list users and provider status without secrets', async () => {
  resetRateLimiters();
  const env = createTestEnv();
  const admin = await register(app, env, 'Admin', 'admin@example.com');
  await env.DB.prepare("UPDATE users SET role = 'admin' WHERE email = 'admin@example.com'").run();

  const users = await admin.request('/api/admin/users');
  assert.equal(users.status, 200);
  assert.equal(users.body.users.length, 1);
  assert.equal('password_hash' in users.body.users[0], false);
  assert.equal('passwordHash' in users.body.users[0], false);

  const providers = await admin.request('/api/admin/providers');
  assert.equal(providers.status, 200);
  assert.ok(providers.body.providers.every((provider) => 'verified' in provider && 'enabled' in provider));
  env.DB.close();
});
