import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestEnv, TestClient } from './helpers.js';
import app from '../src/app.js';
import { clearMemoryCache } from '../src/cache.js';

const originalFetch = globalThis.fetch;
let calls = [];
let handler;

function summary(id, type = 'movie') {
  return {
    id,
    media_type: type,
    title: type === 'movie' ? `Movie ${id}` : undefined,
    name: type === 'tv' ? `Show ${id}` : undefined,
    overview: `Overview ${id}`,
    poster_path: id % 2 === 0 ? `/poster-${id}.jpg` : null,
    backdrop_path: `/backdrop-${id}.jpg`,
    vote_average: 7.86,
    vote_count: 100,
    popularity: 100 - id,
    release_date: type === 'movie' ? '2024-01-02' : undefined,
    first_air_date: type === 'tv' ? '2023-05-06' : undefined,
    genre_ids: [28],
    original_language: 'en',
  };
}

function mockTmdb(overrides = {}) {
  handler = (url) => {
    const parsed = new URL(url);
    const path = parsed.pathname.replace('/3', '');
    if (overrides[path]) return overrides[path](parsed);
    if (path === '/genre/movie/list') return { genres: [{ id: 28, name: 'Action' }, { id: 35, name: 'Comedy' }] };
    if (path === '/genre/tv/list') return { genres: [{ id: 18, name: 'Drama' }] };
    if (path.startsWith('/discover/')) return { page: 1, total_pages: 2, total_results: 2, results: [summary(10), summary(11)] };
    if (path.startsWith('/search/')) {
      return {
        page: 1, total_pages: 1, total_results: 2,
        results: [summary(550), { id: 99, media_type: 'person', name: 'Person' }],
      };
    }
    return { page: 1, total_pages: 3, total_results: 100, results: [summary(550), summary(551)] };
  };
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    const data = await handler(String(url));
    if (data instanceof Response) return data;
    return new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
}

beforeEach(() => {
  calls = [];
  clearMemoryCache();
  mockTmdb();
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('catalog list normalizes TMDB data and reuses cached responses', async () => {
  const env = createTestEnv();
  const client = new TestClient(app, env);
  const first = await client.request('/api/catalog/list?type=movie&category=popular&page=1');
  assert.equal(first.status, 200);
  assert.equal(first.body.items.length, 2);
  assert.deepEqual(first.body.items[0], {
    id: 550,
    mediaType: 'movie',
    title: 'Movie 550',
    overview: 'Overview 550',
    posterPath: '/poster-550.jpg',
    backdropPath: '/backdrop-550.jpg',
    rating: 7.9,
    voteCount: 100,
    popularity: -450,
    releaseDate: '2024-01-02',
    year: '2024',
    genreIds: [28],
    originalLanguage: 'en',
  });
  assert.match(first.headers.get('cache-control'), /public/);
  assert.ok(first.headers.get('cache-control').includes('s-maxage=300'));

  // Second request must be served from the cache without calling TMDB again.
  const countAfterFirst = calls.length;
  const second = await client.request('/api/catalog/list?type=movie&category=popular&page=1');
  assert.equal(second.status, 200);
  assert.equal(calls.length, countAfterFirst);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /api_key=test-api-key/);
  assert.match(calls[0].url, /language=en-US/);
  env.DB.close();
});

test('home aggregates regional Rails, TV, genres and OTT discover filters', async () => {
  const env = createTestEnv();
  const client = new TestClient(app, env);
  const response = await client.request('/api/catalog/home');
  assert.equal(response.status, 200);
  const body = response.body;
  assert.equal(body.hero.length, 2);
  assert.equal(body.rails.trendingMovies.items.length, 2);
  assert.equal(body.rails.trendingTv.items[0].mediaType, 'movie'); // discover mock returns movie type; list endpoints are typed below
  assert.equal(body.rails.punjabiMovies.items.length, 2);
  assert.equal(body.rails.bollywoodMovies.items.length, 2);
  assert.equal(body.rails.hollywoodMovies.items.length, 2);
  // Four south languages are merged and deduplicated by TMDB id.
  assert.equal(body.rails.southIndianMovies.items.length, 2);
  assert.equal(body.rails.netflixMovies.items.length, 2);
  assert.deepEqual(body.genres.movie.map((genre) => genre.name), ['Action', 'Comedy']);
  assert.ok(body.rails.topRatedMovies && body.rails.upcomingMovies && body.rails.nowPlayingMovies);

  const requestedUrls = calls.map((call) => call.url);
  assert.ok(requestedUrls.some((url) => url.includes('with_original_language=pa')));
  assert.ok(requestedUrls.some((url) => url.includes('with_original_language=hi')));
  assert.ok(requestedUrls.some((url) => url.includes('with_original_language=en')));
  assert.ok(requestedUrls.some((url) => url.includes('with_original_language=te')));
  assert.ok(requestedUrls.some((url) => url.includes('with_watch_providers=8')));
  assert.ok(requestedUrls.some((url) => url.includes('watch_region=IN')));
  assert.ok(requestedUrls.some((url) => url.includes('/trending/movie/week')));
  assert.ok(requestedUrls.some((url) => url.includes('/tv/popular')));
  assert.ok(requestedUrls.some((url) => url.includes('/movie/upcoming')));
  assert.ok(requestedUrls.some((url) => url.includes('/movie/now_playing')));

  const callCount = calls.length;
  await client.request('/api/catalog/home');
  assert.equal(calls.length, callCount, 'home response is cached');
  env.DB.close();
});

test('search is short-lived cached and filters people from multi search', async () => {
  const env = createTestEnv();
  const client = new TestClient(app, env);
  const first = await client.request('/api/catalog/search?q=Inception&type=multi');
  assert.equal(first.status, 200);
  assert.equal(first.body.items.length, 1);
  assert.equal(first.body.items[0].id, 550);
  assert.equal(calls.length, 1);

  const second = await client.request('/api/catalog/search?q=inception&type=multi');
  assert.equal(second.status, 200);
  assert.equal(calls.length, 1, 'case-insensitive query reuses cache');
  assert.match(calls[0].url, /query=Inception/);

  const missing = await client.request('/api/catalog/search?q=');
  assert.equal(missing.status, 400);
  assert.equal(missing.body.code, 'VALIDATION_ERROR');
  env.DB.close();
});

test('title details normalization handles missing metadata and season episodes', async () => {
  const movieDetails = {
    id: 550,
    title: 'Fight Club',
    overview: 'A movie.',
    release_date: '1999-10-15',
    vote_average: 8.4,
    poster_path: null,
    backdrop_path: null,
    runtime: 139,
    genres: [{ id: 18, name: 'Drama' }],
    credits: { cast: [{ id: 1, name: 'Actor', character: 'Role', profile_path: null }], crew: [{ job: 'Director', name: 'Director Name' }] },
    videos: { results: [{ site: 'YouTube', type: 'Trailer', official: true, key: 'dQw4w9WgXcQ' }] },
    release_dates: { results: [{ iso_3166_1: 'US', release_dates: [{ certification: 'R' }] }] },
    recommendations: { results: [summary(1)] },
    similar: { results: [] },
  };
  const tvDetails = {
    id: 1399,
    name: 'Game of Thrones',
    first_air_date: '2011-04-17',
    number_of_seasons: 1,
    number_of_episodes: 2,
    created_by: [{ name: 'Creator' }],
    seasons: [{ season_number: 1, name: 'Season 1', episode_count: 2, air_date: '2011-04-17', poster_path: null, overview: null }],
    content_ratings: { results: [{ iso_3166_1: 'US', rating: 'TV-MA' }] },
    credits: { cast: [] },
    videos: { results: [] },
  };
  mockTmdb({
    '/movie/550': () => movieDetails,
    '/tv/1399': () => tvDetails,
    '/tv/1399/season/1': () => ({
      id: 3624, season_number: 1, name: 'Season 1', episodes: [
        { episode_number: 1, season_number: 1, name: 'Winter Is Coming', overview: 'Pilot', air_date: '2011-04-17', still_path: null, runtime: 62, vote_average: 8.1 },
      ],
    }),
    '/movie/999': () => new Response(JSON.stringify({ status_message: 'Not found' }), { status: 404 }),
  });
  clearMemoryCache();
  const env = createTestEnv();
  const client = new TestClient(app, env);

  const movie = await client.request('/api/catalog/movie/550');
  assert.equal(movie.status, 200);
  assert.equal(movie.body.item.title, 'Fight Club');
  assert.equal(movie.body.item.posterPath, null);
  assert.equal(movie.body.item.certification, 'R');
  assert.equal(movie.body.item.trailerKey, 'dQw4w9WgXcQ');
  assert.deepEqual(movie.body.item.directors, ['Director Name']);
  assert.equal(movie.body.item.recommendations.length, 1);

  const tv = await client.request('/api/catalog/tv/1399');
  assert.equal(tv.status, 200);
  assert.equal(tv.body.item.title, 'Game of Thrones');
  assert.equal(tv.body.item.certification, 'TV-MA');
  assert.equal(tv.body.item.seasons[0].episodeCount, 2);
  assert.equal(tv.body.item.trailerKey, null);
  assert.deepEqual(tv.body.item.directors, ['Creator']);

  const season = await client.request('/api/catalog/tv/1399/season/1');
  assert.equal(season.status, 200);
  assert.equal(season.body.season.episodes[0].name, 'Winter Is Coming');

  const notFound = await client.request('/api/catalog/movie/999');
  assert.equal(notFound.status, 404);

  const invalidType = await client.request('/api/catalog/person/550');
  assert.equal(invalidType.status, 400);

  const invalidId = await client.request('/api/catalog/movie/0');
  assert.equal(invalidId.status, 400);
  env.DB.close();
});

test('TMDB failures and missing configuration return safe errors', async () => {
  const env = createTestEnv();
  const client = new TestClient(app, env);

  mockTmdb({ '/movie/777': () => new Response('{}', { status: 500 }) });
  clearMemoryCache();
  const upstream = await client.request('/api/catalog/movie/777');
  assert.equal(upstream.status, 502);
  assert.equal(upstream.body.code, 'TMDB_UPSTREAM_ERROR');
  assert.equal(JSON.stringify(upstream.body).includes('test-api-key'), false);

  globalThis.fetch = async () => {
    const error = new Error('aborted');
    error.name = 'AbortError';
    throw error;
  };
  clearMemoryCache();
  const timeout = await client.request('/api/catalog/movie/778');
  assert.equal(timeout.status, 504);
  assert.equal(timeout.body.code, 'TMDB_TIMEOUT');

  const unconfigured = createTestEnv({ TMDB_API_KEY: '', TMDB_READ_ACCESS_TOKEN: '' });
  const home = await new TestClient(app, unconfigured).request('/api/catalog/home');
  assert.equal(home.status, 503);
  assert.equal(home.body.code, 'TMDB_NOT_CONFIGURED');
  env.DB.close();
  unconfigured.DB.close();
});
