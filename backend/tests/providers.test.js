import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestEnv, TestClient } from './helpers.js';
import app from '../src/app.js';
import { getConfig } from '../src/config.js';
import { resolvePlayback, listEnabledProviders, listProviders } from '../src/embeds/registry.js';
import { resetRateLimiters } from '../src/security.js';

test('provider registry builds only exact documented embed URLs', () => {
  const config = getConfig({ ENVIRONMENT: 'test' });
  const labels = listEnabledProviders(config).map((provider) => provider.id);
  assert.deepEqual(labels, [
    'vidy',
    'videasy',
    'vidsrc',
    'vidnest',
    'youtube-trailer',
    'cinesrc',
    'vidstuck',
    'vidfast',
    'vidlink',
    'vidzee',
  ]);
  assert.equal(listProviders(config)[0].id, 'vidy');
  assert.ok(listProviders(config).every((provider) => provider.verified === true));

  const cases = [
    ['videasy', 'https://player.videasy.org/movie/550', 'https://player.videasy.org/tv/1399/1/2'],
    ['vidsrc', 'https://vidsrc.mov/embed/movie/550', 'https://vidsrc.mov/embed/tv/1399/1/2'],
    ['vidnest', 'https://vidnest.org/movie/550', 'https://vidnest.org/tv/1399/1/2'],
    ['cinesrc', 'https://cinesrc.st/embed/movie/550', 'https://cinesrc.st/embed/tv/1399?s=1&e=2'],
    ['vidstuck', 'https://vidstuck.cc/embed/movie/550', 'https://vidstuck.cc/embed/tv/1399/1/2'],
    ['vidfast', 'https://player.vidfast.vc/movie/550', 'https://player.vidfast.vc/tv/1399/1/2'],
    ['vidlink', 'https://vidlink.pro/movie/550', 'https://vidlink.pro/tv/1399/1/2'],
    ['vidy', 'https://www.vidy.st/movie/550', 'https://www.vidy.st/tv/1399/1/2'],
    ['vidzee', 'https://vidzee.site/embed/movie/550', 'https://vidzee.site/embed/tv/1399/1/2'],
  ];
  const unsandboxed = new Set(['vidnest', 'vidstuck', 'vidfast', 'vidlink', 'vidy', 'vidzee']);
  for (const [providerId, movieUrl, tvUrl] of cases) {
    const movie = resolvePlayback({ config, providerId, mediaType: 'movie', tmdbId: 550 });
    assert.equal(movie.error, undefined);
    assert.equal(movie.playback.url, movieUrl);
    const tv = resolvePlayback({ config, providerId, mediaType: 'tv', tmdbId: 1399, season: 1, episode: 2 });
    assert.equal(tv.error, undefined);
    assert.equal(tv.playback.url, tvUrl);
    if (unsandboxed.has(providerId)) {
      assert.equal(tv.playback.iframe.sandbox, null, `${providerId} must omit the sandbox attribute`);
    } else {
      assert.match(tv.playback.iframe.sandbox, /allow-scripts/);
    }
    assert.match(tv.playback.iframe.allow, /autoplay/);
    assert.match(tv.playback.iframe.allow, /fullscreen/);
    assert.equal(tv.playback.iframe.referrerPolicy, 'strict-origin-when-cross-origin');
  }

  const trailer = resolvePlayback({ config, providerId: 'youtube-trailer', mediaType: 'movie', tmdbId: 550, videoKey: 'dQw4w9WgXcQ' });
  assert.equal(trailer.playback.url, 'https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1');
  assert.ok(trailer.playback.url.startsWith('https://www.youtube.com/embed/'));
  assert.equal(trailer.playback.iframe.sandbox, 'allow-scripts allow-same-origin allow-presentation allow-popups');
});

test('sandbox policy is applied per provider without leaking into sandboxed providers', () => {
  const config = getConfig({ ENVIRONMENT: 'test' });
  const expected = {
    videasy: 'allow-scripts allow-same-origin allow-forms allow-presentation allow-popups',
    vidsrc: 'allow-scripts allow-same-origin allow-forms allow-presentation allow-popups',
    vidnest: null,
    'youtube-trailer': 'allow-scripts allow-same-origin allow-presentation allow-popups',
    cinesrc: 'allow-scripts allow-same-origin allow-forms allow-presentation allow-popups',
    vidstuck: null,
    vidfast: null,
    vidlink: null,
    vidy: null,
    vidzee: null,
  };
  for (const provider of listProviders(config)) {
    const context = provider.id === 'youtube-trailer'
      ? { providerId: provider.id, mediaType: 'movie', tmdbId: 550, videoKey: 'dQw4w9WgXcQ' }
      : { providerId: provider.id, mediaType: 'movie', tmdbId: 550 };
    const resolved = resolvePlayback({ config, ...context });
    assert.equal(resolved.error, undefined);
    assert.equal(resolved.playback.iframe.sandbox, expected[provider.id], provider.id);
    assert.equal(resolved.playback.iframe.referrerPolicy, 'strict-origin-when-cross-origin');
    assert.ok(!resolved.playback.iframe.allow.includes('camera'));
    assert.ok(!resolved.playback.iframe.allow.includes('microphone'));
    assert.ok(!resolved.playback.iframe.allow.includes('geolocation'));
  }
});

test('provider resolver rejects invalid identifiers, unknown providers and disabled providers', () => {
  const config = getConfig({ ENVIRONMENT: 'test', EMBED_VIDEASY_ENABLED: 'false' });
  assert.equal(resolvePlayback({ config, providerId: 'videasy', mediaType: 'movie', tmdbId: 550 }).error, 'PROVIDER_DISABLED');
  assert.equal(resolvePlayback({ config, providerId: 'evil', mediaType: 'movie', tmdbId: 550 }).error, 'UNKNOWN_PROVIDER');
  assert.equal(resolvePlayback({ config, providerId: 'vidsrc', mediaType: 'movie', tmdbId: 0 }).error, 'INVALID_PLAYBACK_CONTEXT');
  assert.equal(resolvePlayback({ config, providerId: 'vidsrc', mediaType: 'movie', tmdbId: '550/../evil' }).error, 'INVALID_PLAYBACK_CONTEXT');
  assert.equal(resolvePlayback({ config, providerId: 'vidsrc', mediaType: 'tv', tmdbId: 1399, season: 1 }).error, 'INVALID_PLAYBACK_CONTEXT');
  assert.equal(resolvePlayback({ config, providerId: 'vidsrc', mediaType: 'tv', tmdbId: 1399, season: 1, episode: 1000 }).error, 'INVALID_PLAYBACK_CONTEXT');
  assert.equal(resolvePlayback({ config, providerId: 'youtube-trailer', mediaType: 'movie', tmdbId: 550 }).error, 'INVALID_PLAYBACK_CONTEXT');
  assert.equal(resolvePlayback({ config, providerId: 'youtube-trailer', mediaType: 'movie', tmdbId: 550, videoKey: 'bad key' }).error, 'INVALID_PLAYBACK_CONTEXT');
  assert.equal(resolvePlayback({ config, providerId: 'not-a-provider', mediaType: 'movie', tmdbId: 550 }).error, 'UNKNOWN_PROVIDER');
});

test('provider API exposes only enabled verified providers and safe resolve responses', async () => {
  resetRateLimiters();
  const env = createTestEnv({ EMBED_VIDEASY_ENABLED: 'false', EMBED_CINESRC_ENABLED: 'false' });
  const client = new TestClient(app, env);

  const list = await client.request('/api/providers');
  assert.equal(list.status, 200);
  const ids = list.body.providers.map((provider) => provider.id);
  assert.deepEqual(ids, [
    'vidy',
    'vidsrc',
    'vidnest',
    'youtube-trailer',
    'vidstuck',
    'vidfast',
    'vidlink',
    'vidzee',
  ]);
  assert.ok(list.body.providers.every((provider) => provider.enabled && provider.verified));
  assert.equal(JSON.stringify(list.body).includes('test-api-key'), false);
  assert.equal('url' in list.body.providers[0], false);

  const disabled = await client.request('/api/providers/resolve?providerId=videasy&mediaType=movie&tmdbId=550');
  assert.equal(disabled.status, 404);
  assert.equal(disabled.body.code, 'PROVIDER_UNAVAILABLE');

  const resolved = await client.request('/api/providers/resolve?providerId=vidsrc&mediaType=tv&tmdbId=1399&season=1&episode=2');
  assert.equal(resolved.status, 200);
  assert.equal(resolved.body.playback.url, 'https://vidsrc.mov/embed/tv/1399/1/2');
  assert.match(resolved.body.playback.iframe.sandbox, /allow-scripts/);
  assert.match(resolved.headers.get('cache-control'), /no-store/);

  const invalid = await client.request('/api/providers/resolve?providerId=vidsrc&mediaType=movie&tmdbId=abc');
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.code, 'VALIDATION_ERROR');

  const trailerMissing = await client.request('/api/providers/resolve?providerId=youtube-trailer&mediaType=movie&tmdbId=550');
  assert.equal(trailerMissing.status, 400);
  env.DB.close();
});

test('admin can only toggle provider active/inactive and overrides are persisted', async () => {
  resetRateLimiters();
  const kvStore = new Map();
  const kv = {
    async get(key) {
      return kvStore.has(key) ? kvStore.get(key) : null;
    },
    async put(key, value) {
      kvStore.set(key, String(value));
    },
  };
  const env = createTestEnv({ PROVIDER_STATE: kv });
  const admin = new TestClient(app, env);
  const registered = await admin.request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Admin', email: 'admin@example.com', password: 'longpassword1' },
  });
  assert.equal(registered.status, 201);

  const denied = await admin.request('/api/admin/providers/vidlink', { method: 'PATCH', body: { enabled: false } });
  assert.equal(denied.status, 403);

  await env.DB.prepare("UPDATE users SET role = 'admin' WHERE email = 'admin@example.com'").run();

  const toggledOff = await admin.request('/api/admin/providers/vidlink', { method: 'PATCH', body: { enabled: false } });
  assert.equal(toggledOff.status, 200);
  assert.equal(toggledOff.body.provider.id, 'vidlink');
  assert.equal(toggledOff.body.provider.enabled, false);
  assert.match(toggledOff.headers.get('cache-control'), /private, no-store/);

  const publicList = await admin.request('/api/providers');
  assert.ok(!publicList.body.providers.some((provider) => provider.id === 'vidlink'));
  const disabledResolve = await admin.request('/api/providers/resolve?providerId=vidlink&mediaType=movie&tmdbId=550');
  assert.equal(disabledResolve.status, 404);
  assert.equal(disabledResolve.body.code, 'PROVIDER_UNAVAILABLE');

  const adminList = await admin.request('/api/admin/providers');
  assert.equal(adminList.body.providers.find((provider) => provider.id === 'vidlink').enabled, false);
  assert.equal(JSON.parse(kvStore.get('provider-overrides:v1')).vidlink, false);

  const extraFields = await admin.request('/api/admin/providers/vidlink', {
    method: 'PATCH',
    body: { enabled: true, url: 'https://evil.example/player' },
  });
  assert.equal(extraFields.status, 400);
  assert.equal(extraFields.body.code, 'VALIDATION_ERROR');

  const missingValue = await admin.request('/api/admin/providers/vidlink', { method: 'PATCH', body: {} });
  assert.equal(missingValue.status, 400);
  assert.equal(missingValue.body.code, 'VALIDATION_ERROR');

  const unknown = await admin.request('/api/admin/providers/not-real', { method: 'PATCH', body: { enabled: true } });
  assert.equal(unknown.status, 404);
  assert.equal(unknown.body.code, 'PROVIDER_NOT_FOUND');

  const addRoute = await admin.request('/api/admin/providers', { method: 'POST', body: { id: 'evil' } });
  assert.equal(addRoute.status, 404);

  const toggledOn = await admin.request('/api/admin/providers/vidlink', { method: 'PATCH', body: { enabled: true } });
  assert.equal(toggledOn.status, 200);
  assert.equal(toggledOn.body.provider.enabled, true);
  assert.equal(JSON.parse(kvStore.get('provider-overrides:v1')).vidlink, true);

  const publicAfter = await admin.request('/api/providers');
  assert.ok(publicAfter.body.providers.some((provider) => provider.id === 'vidlink'));
  env.DB.close();
});
