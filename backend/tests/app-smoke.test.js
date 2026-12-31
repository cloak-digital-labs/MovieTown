import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { createTestEnv } from './helpers.js';

async function bounded(fetchPromise, ms = 2000) {
  return await Promise.race([
    fetchPromise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('HANG')), ms)),
  ]);
}

test('root, health, and unknown routes return bounded responses', async () => {
  const env = createTestEnv();
  const root = await bounded(app.fetch(new Request('http://localhost/'), env, { waitUntil(){} }));
  assert.equal(root.status, 404);
  const rootBody = await root.json();
  assert.equal(rootBody.code, 'NOT_FOUND');

  const health = await bounded(app.fetch(new Request('http://localhost/api/health'), env, { waitUntil(){} }));
  assert.equal(health.status, 200);
  const healthBody = await health.json();
  assert.equal(healthBody.status, 'ok');
  assert.equal(healthBody.redis, 'disabled');

  const unknown = await bounded(app.fetch(new Request('http://localhost/does-not-exist'), env, { waitUntil(){} }));
  assert.equal(unknown.status, 404);
  env.DB.close();
});
