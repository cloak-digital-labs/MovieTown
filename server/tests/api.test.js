import test, { after } from 'node:test';
import assert from 'node:assert/strict';

if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL to a disposable local PostgreSQL database before running integration tests.');
process.env.NODE_ENV = 'test';
delete process.env.TMDB_API_KEY;
delete process.env.TMDB_READ_ACCESS_TOKEN;

// Generated only for this test run; these are not reusable credentials.
const testViewerPassword = `viewer-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const testChangedViewerPassword = `changed-${testViewerPassword}`;
const testResetViewerPassword = `reset-${testViewerPassword}`;
const testAdminPassword = `admin-${testViewerPassword}`;

const { default: app } = await import('../app.js');
const { prisma } = await import('../db.js');
const { hashPassword } = await import('../security.js');
const { getBrowse, getDetails, getSeason } = await import('../tmdb.js');

function cookiesFrom(response) {
  const raw = response.headers.get('set-cookie') || '';
  return raw.match(/movietown_(?:session|csrf)=[^;]+/g) || [];
}
function mergeCookies(existing, incoming) {
  const map = new Map();
  for (const pair of [...existing, ...incoming]) {
    const [key, ...value] = pair.split('=');
    map.set(key, value.join('='));
  }
  return [...map].map(([key, value]) => `${key}=${value}`);
}
async function call(path, { method = 'GET', body, cookie = [], csrf } = {}) {
  const headers = new Headers();
  if (cookie.length) headers.set('cookie', cookie.join('; '));
  if (body !== undefined) headers.set('content-type', 'application/json');
  if (csrf) headers.set('x-csrf-token', csrf);
  const response = await app.request(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  let data = {};
  try { data = JSON.parse(text); } catch { data = { text }; }
  return { status: response.status, data, response, cookie: mergeCookies(cookie, cookiesFrom(response)) };
}
async function csrfSession() {
  const response = await call('/api/auth/csrf');
  assert.equal(response.status, 200);
  return { csrf: response.data.csrfToken, cookie: response.cookie };
}

after(async () => { await prisma.$disconnect(); });

test('MovieTown integration: auth, database, permissions and embed management', async (t) => {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const email = `integration-${suffix}@example.com`;
  const adminEmail = `integration-admin-${suffix}@example.com`;
  const embedUrl = 'https://www.youtube.com/embed/integration-test';
  let user;
  let admin;
  t.after(async () => {
    await prisma.embedSource.deleteMany({ where: { url: embedUrl } }).catch(() => {});
    await prisma.contactMessage.deleteMany({ where: { subject: `Integration ${suffix}` } }).catch(() => {});
    await prisma.user.deleteMany({ where: { email: { in: [email, adminEmail] } } }).catch(() => {});
  });

  const initial = await csrfSession();
  const health = await call('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.database, 'ok');

  const rejected = await call('/api/auth/login', { method: 'POST', body: { email, password: 'invalid-login-attempt' } });
  assert.equal(rejected.status, 403, 'mutating requests require CSRF');

  const registered = await call('/api/auth/register', { method: 'POST', csrf: initial.csrf, cookie: initial.cookie, body: { name: 'Integration Viewer', email, password: testViewerPassword } });
  assert.equal(registered.status, 201);
  user = registered.data.user;
  assert.equal(user.role, 'USER');
  assert.ok(registered.cookie.some((pair) => pair.startsWith('movietown_session=')));

  const me = await call('/api/auth/me', { cookie: registered.cookie });
  assert.equal(me.data.user.email, email);

  const saved = await call('/api/user/watchlist', { method: 'POST', csrf: initial.csrf, cookie: registered.cookie, body: { tmdbId: 27205, mediaType: 'movie', title: 'Inception', posterPath: '/art/movie-27205.svg' } });
  assert.equal(saved.status, 201);
  const watchlist = await call('/api/user/watchlist', { cookie: registered.cookie });
  assert.equal(watchlist.data.items.length, 1);

  const progress = await call('/api/user/progress', { method: 'PUT', csrf: initial.csrf, cookie: registered.cookie, body: { tmdbId: 27205, mediaType: 'movie', title: 'Inception', posterPath: '/art/movie-27205.svg', positionSeconds: 42, durationSeconds: 120 } });
  assert.equal(progress.status, 200);
  const continuing = await call('/api/user/continue', { cookie: registered.cookie });
  assert.equal(continuing.data.items[0].positionSeconds, 42);

  const history = await call('/api/user/history', { method: 'POST', csrf: initial.csrf, cookie: registered.cookie, body: { tmdbId: 27205, mediaType: 'movie', title: 'Inception', posterPath: '/art/movie-27205.svg' } });
  assert.equal(history.status, 201);
  const forbidden = await call('/api/admin/analytics', { cookie: registered.cookie });
  assert.equal(forbidden.status, 403);

  const contact = await call('/api/contact', { method: 'POST', csrf: initial.csrf, cookie: registered.cookie, body: { name: 'Integration Viewer', email, subject: `Integration ${suffix}`, message: 'Integration test contact message.' } });
  assert.equal(contact.status, 201);

  const changedPassword = await call('/api/auth/change-password', { method: 'POST', csrf: initial.csrf, cookie: registered.cookie, body: { currentPassword: testViewerPassword, newPassword: testChangedViewerPassword } });
  assert.equal(changedPassword.status, 200);

  const forgot = await call('/api/auth/forgot', { method: 'POST', csrf: initial.csrf, cookie: registered.cookie, body: { email } });
  assert.equal(forgot.status, 200);
  assert.match(forgot.data.devOtp, /^\d{6}$/);
  const reset = await call('/api/auth/reset', { method: 'POST', csrf: initial.csrf, cookie: registered.cookie, body: { email, otp: forgot.data.devOtp, password: testResetViewerPassword } });
  assert.equal(reset.status, 200);

  admin = await prisma.user.create({ data: { email: adminEmail, name: 'Integration Admin', passwordHash: await hashPassword(testAdminPassword), role: 'SUPER_ADMIN' } });
  const adminLogin = await call('/api/auth/login', { method: 'POST', csrf: initial.csrf, cookie: initial.cookie, body: { email: adminEmail, password: testAdminPassword } });
  assert.equal(adminLogin.status, 200);
  const analytics = await call('/api/admin/analytics', { cookie: adminLogin.cookie });
  assert.equal(analytics.status, 200);
  assert.ok(analytics.data.totals.users >= 2);

  const source = await call('/api/admin/embed-sources', { method: 'POST', csrf: initial.csrf, cookie: adminLogin.cookie, body: { name: 'Integration source', url: embedUrl, priority: 99, active: true } });
  assert.equal(source.status, 201);
  const deactivated = await call(`/api/admin/embed-sources/${source.data.source.id}`, { method: 'PATCH', csrf: initial.csrf, cookie: adminLogin.cookie, body: { active: false } });
  assert.equal(deactivated.status, 200);
  assert.equal(deactivated.data.source.active, false);
  const removed = await call(`/api/admin/embed-sources/${source.data.source.id}`, { method: 'DELETE', csrf: initial.csrf, cookie: adminLogin.cookie });
  assert.equal(removed.status, 200);

  const userLogin = await call('/api/auth/login', { method: 'POST', csrf: initial.csrf, cookie: initial.cookie, body: { email, password: testResetViewerPassword } });
  assert.equal(userLogin.status, 200);
  const cannotDelete = await call(`/api/admin/users/${admin.id}`, { method: 'DELETE', csrf: initial.csrf, cookie: userLogin.cookie });
  assert.equal(cannotDelete.status, 403);
  const deleted = await call(`/api/admin/users/${user.id}`, { method: 'DELETE', csrf: initial.csrf, cookie: adminLogin.cookie });
  assert.equal(deleted.status, 200);
});

test('TMDB adapter: details, search and seasons are normalized from API responses', async () => {
  const previousKey = process.env.TMDB_API_KEY;
  const previousFetch = globalThis.fetch;
  process.env.TMDB_API_KEY = 'test-only-credential';
  const movie = {
    id: 424242, title: 'Test Movie', overview: 'A test overview.', poster_path: '/poster.jpg', backdrop_path: '/backdrop.jpg',
    vote_average: 8.8, vote_count: 100, release_date: '2024-01-02', runtime: 101, original_language: 'en',
    genres: [{ id: 28, name: 'Action' }],
    credits: { cast: [{ id: 1, name: 'Test Actor', character: 'Lead', profile_path: '/actor.jpg' }], crew: [{ job: 'Director', name: 'Test Director' }] },
    videos: { results: [{ site: 'YouTube', type: 'Trailer', key: 'trailer-key', official: true, name: 'Official Trailer' }] },
    similar: { results: [{ id: 424243, title: 'Similar Movie', media_type: 'movie' }] },
    release_dates: { results: [{ iso_3166_1: 'US', release_dates: [{ certification: 'PG-13' }] }] },
  };
  globalThis.fetch = async (input) => {
    const url = String(input);
    let payload;
    if (url.includes('/movie/424242')) payload = movie;
    else if (url.includes('/search/movie')) payload = { page: 1, total_pages: 1, total_results: 1, results: [movie] };
    else if (url.includes('/tv/424244/season/1')) payload = { id: 1, season_number: 1, name: 'Season 1', overview: 'Season', episodes: [{ id: 2, episode_number: 1, name: 'Pilot', overview: 'Pilot overview', runtime: 45, still_path: '/still.jpg' }] };
    else return new Response('not found', { status: 404 });
    return new Response(JSON.stringify(payload), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    const details = await getDetails('movie', 424242);
    assert.equal(details.title, 'Test Movie');
    assert.equal(details.director, 'Test Director');
    assert.equal(details.ageRating, 'PG-13');
    assert.equal(details.cast[0].name, 'Test Actor');
    assert.equal(details.videos[0].key, 'trailer-key');
    const browse = await getBrowse({ type: 'movie', query: 'Test' });
    assert.equal(browse.results[0].title, 'Test Movie');
    const season = await getSeason('tv', 424244, 1);
    assert.equal(season.episodes[0].name, 'Pilot');
    assert.ok(season.episodes[0].stillPath.includes('image.tmdb.org'));
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.TMDB_API_KEY; else process.env.TMDB_API_KEY = previousKey;
  }
});
