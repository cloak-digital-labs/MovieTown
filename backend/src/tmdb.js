import { cachedJson } from './cache.js';
import { HttpError, badRequest, notFound } from './errors.js';
import { isValidTmdbId, isValidSeasonOrEpisode, isValidYouTubeKey } from './embeds/validation.js';

const TMDB_BASE = 'https://api.themoviedb.org/3';

export const CACHE_TTL = Object.freeze({
  genres: 86400,
  trending: 3600,
  popular: 21600,
  topRated: 86400,
  upcoming: 21600,
  nowPlaying: 3600,
  discover: 21600,
  details: 21600,
  season: 43200,
  search: 600,
});

// TMDB watch-provider IDs for India (documented by TMDB /watch/providers).
// These are used only as discover filters; MovieTown never claims live
// availability outside what TMDB metadata returns.
export const OTT_PROVIDERS = Object.freeze({
  netflix: { id: 8, name: 'Netflix' },
  prime: { id: 119, name: 'Prime Video' },
  hotstar: { id: 122, name: 'Disney+ Hotstar' },
  zee5: { id: 232, name: 'ZEE5' },
});

const LIST_ROUTES = Object.freeze({
  movie: {
    trending: { path: '/trending/movie/week', ttl: CACHE_TTL.trending },
    popular: { path: '/movie/popular', ttl: CACHE_TTL.popular },
    top_rated: { path: '/movie/top_rated', ttl: CACHE_TTL.topRated },
    upcoming: { path: '/movie/upcoming', ttl: CACHE_TTL.upcoming },
    now_playing: { path: '/movie/now_playing', ttl: CACHE_TTL.nowPlaying },
  },
  tv: {
    trending: { path: '/trending/tv/week', ttl: CACHE_TTL.trending },
    popular: { path: '/tv/popular', ttl: CACHE_TTL.popular },
    top_rated: { path: '/tv/top_rated', ttl: CACHE_TTL.topRated },
    on_the_air: { path: '/tv/on_the_air', ttl: CACHE_TTL.nowPlaying },
  },
});

export function isTmdbConfigured(config) {
  return Boolean(config.tmdbToken || config.tmdbApiKey);
}

function ensureTmdbConfigured(config) {
  if (!isTmdbConfigured(config)) {
    throw new HttpError(503, 'TMDB is not configured on the server.', 'TMDB_NOT_CONFIGURED');
  }
}

function buildTmdbUrl(path, params, config) {
  const url = new URL(`${TMDB_BASE}${path}`);
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  if (!config.tmdbToken && config.tmdbApiKey) url.searchParams.set('api_key', config.tmdbApiKey);
  return url;
}

async function tmdbRequest(path, params, config) {
  ensureTmdbConfigured(config);
  const url = buildTmdbUrl(path, params, config);
  const headers = { Accept: 'application/json' };
  if (config.tmdbToken) headers.Authorization = `Bearer ${config.tmdbToken}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.tmdbTimeoutMs);
  try {
    const response = await fetch(url.toString(), { method: 'GET', headers, signal: controller.signal });
    if (response.status === 404) return null;
    if (response.status === 429) {
      throw new HttpError(503, 'TMDB rate limit reached. Please try again shortly.', 'TMDB_RATE_LIMITED');
    }
    if (!response.ok) {
      throw new HttpError(502, 'TMDB request failed.', 'TMDB_UPSTREAM_ERROR');
    }
    return await response.json();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error?.name === 'AbortError' || error?.code === 20) {
      throw new HttpError(504, 'TMDB request timed out.', 'TMDB_TIMEOUT');
    }
    throw new HttpError(502, 'Unable to reach TMDB.', 'TMDB_UNAVAILABLE');
  } finally {
    clearTimeout(timer);
  }
}

async function tmdbCached(env, config, { key, ttl, path, params, suffix = '' }) {
  ensureTmdbConfigured(config);
  const language = params?.language === undefined ? config.tmdbLanguage : params.language;
  const cacheKey = `tmdb:v2:${language}:${config.tmdbRegion}:${key}:${suffix}`;
  return cachedJson({
    env,
    config,
    key: cacheKey,
    ttlSeconds: ttl,
    fetcher: () => tmdbRequest(path, { language, ...params }, config),
  });
}

function toNumber(value, fallback = null) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function toNullableString(value) {
  return typeof value === 'string' && value.trim() ? value : null;
}

export function normalizeSummary(raw, fallbackType) {
  if (!raw || typeof raw !== 'object' || !raw.id) return null;
  const mediaType = raw.media_type === 'tv' || raw.media_type === 'movie'
    ? raw.media_type
    : fallbackType || (raw.first_air_date && !raw.release_date ? 'tv' : 'movie');
  const releaseDate = toNullableString(raw.release_date || raw.first_air_date);
  const rating = toNumber(raw.vote_average);
  return {
    id: Number(raw.id),
    mediaType,
    title: toNullableString(raw.title || raw.name) || 'Untitled',
    overview: toNullableString(raw.overview) || '',
    posterPath: toNullableString(raw.poster_path),
    backdropPath: toNullableString(raw.backdrop_path),
    rating: rating === null ? null : Math.round(rating * 10) / 10,
    voteCount: toNumber(raw.vote_count, 0),
    popularity: toNumber(raw.popularity, 0),
    releaseDate,
    year: releaseDate ? releaseDate.slice(0, 4) : null,
    genreIds: Array.isArray(raw.genre_ids) ? raw.genre_ids : Array.isArray(raw.genres) ? raw.genres.map((genre) => genre.id) : [],
    originalLanguage: toNullableString(raw.original_language),
  };
}

function normalizeList(data, fallbackType, { filterPersons = false } = {}) {
  const rawResults = Array.isArray(data?.results) ? data.results : [];
  const results = filterPersons
    ? rawResults.filter((item) => item.media_type === 'movie' || item.media_type === 'tv')
    : rawResults;
  return {
    items: results.map((item) => normalizeSummary(item, fallbackType)).filter(Boolean),
    page: toNumber(data?.page, 1),
    totalPages: Math.min(toNumber(data?.total_pages, 1), 500),
    totalResults: toNumber(data?.total_results, results.length),
  };
}

function pickCertification(raw, mediaType) {
  const results = mediaType === 'movie'
    ? raw?.release_dates?.results
    : raw?.content_ratings?.results;
  if (!Array.isArray(results)) return null;
  const preferred = ['US', 'IN', 'GB'];
  for (const country of preferred) {
    const entry = results.find((item) => item.iso_3166_1 === country);
    if (mediaType === 'movie') {
      const cert = entry?.release_dates?.map((item) => item.certification).find((value) => value && value.trim());
      if (cert) return cert.trim();
    } else if (entry?.rating) {
      return entry.rating;
    }
  }
  return null;
}

function pickTrailerKey(raw) {
  const videos = Array.isArray(raw?.videos?.results) ? raw.videos.results : [];
  const youtube = videos.filter((video) => video?.site === 'YouTube' && isValidYouTubeKey(video?.key));
  const rank = (video) => {
    if (video.type === 'Trailer' && video.official) return 0;
    if (video.type === 'Trailer') return 1;
    if (video.type === 'Teaser' && video.official) return 2;
    if (video.type === 'Teaser') return 3;
    return 4;
  };
  youtube.sort((a, b) => rank(a) - rank(b));
  return youtube[0]?.key || null;
}

export function normalizeDetails(raw, mediaType) {
  const summary = normalizeSummary(raw, mediaType);
  if (!summary) return null;
  const releaseDate = summary.releaseDate;
  const seasons = Array.isArray(raw.seasons)
    ? raw.seasons
      .map((season) => ({
        seasonNumber: toNumber(season.season_number, 0),
        name: toNullableString(season.name) || `Season ${season.season_number}`,
        overview: toNullableString(season.overview) || '',
        episodeCount: toNumber(season.episode_count, 0),
        airDate: toNullableString(season.air_date),
        posterPath: toNullableString(season.poster_path),
      }))
      .sort((a, b) => a.seasonNumber - b.seasonNumber)
    : [];

  const cast = Array.isArray(raw.credits?.cast)
    ? raw.credits.cast.slice(0, 12).map((person) => ({
      id: Number(person.id),
      name: toNullableString(person.name) || 'Unknown',
      character: toNullableString(person.character) || '',
      profilePath: toNullableString(person.profile_path),
    }))
    : [];

  const directors = mediaType === 'movie'
    ? [...new Set((raw.credits?.crew || [])
      .filter((person) => person.job === 'Director')
      .map((person) => person.name)
      .filter(Boolean))].slice(0, 4)
    : (raw.created_by || []).map((person) => person.name).filter(Boolean).slice(0, 4);

  return {
    ...summary,
    tagline: toNullableString(raw.tagline) || '',
    status: toNullableString(raw.status) || '',
    runtime: toNumber(raw.runtime) ?? toNumber(Array.isArray(raw.episode_run_time) ? raw.episode_run_time[0] : null),
    genres: Array.isArray(raw.genres)
      ? raw.genres.map((genre) => ({ id: Number(genre.id), name: String(genre.name) }))
      : [],
    certification: pickCertification(raw, mediaType),
    numberOfSeasons: toNumber(raw.number_of_seasons),
    numberOfEpisodes: toNumber(raw.number_of_episodes),
    firstAirDate: toNullableString(raw.first_air_date),
    lastAirDate: toNullableString(raw.last_air_date),
    releaseDate,
    seasons,
    cast,
    directors,
    trailerKey: pickTrailerKey(raw),
    recommendations: normalizeList(raw.recommendations, mediaType).items.slice(0, 20),
    similar: normalizeList(raw.similar, mediaType).items.slice(0, 20),
  };
}

export function normalizeSeason(raw, mediaType = 'tv') {
  if (!raw) return null;
  const episodes = Array.isArray(raw.episodes)
    ? raw.episodes.map((episode) => ({
      episodeNumber: toNumber(episode.episode_number, 0),
      seasonNumber: toNumber(episode.season_number, 0),
      name: toNullableString(episode.name) || `Episode ${episode.episode_number}`,
      overview: toNullableString(episode.overview) || '',
      airDate: toNullableString(episode.air_date),
      stillPath: toNullableString(episode.still_path),
      runtime: toNumber(episode.runtime),
      rating: (() => {
        const rating = toNumber(episode.vote_average);
        return rating === null ? null : Math.round(rating * 10) / 10;
      })(),
    }))
    : [];
  return {
    id: toNumber(raw.id),
    seasonNumber: toNumber(raw.season_number, 0),
    name: toNullableString(raw.name) || `Season ${raw.season_number}`,
    overview: toNullableString(raw.overview) || '',
    posterPath: toNullableString(raw.poster_path),
    airDate: toNullableString(raw.air_date),
    mediaType,
    episodes,
  };
}

export async function getGenres(env, config) {
  ensureTmdbConfigured(config);
  const [movieData, tvData] = await Promise.all([
    tmdbCached(env, config, { key: 'genres:movie', ttl: CACHE_TTL.genres, path: '/genre/movie/list' }),
    tmdbCached(env, config, { key: 'genres:tv', ttl: CACHE_TTL.genres, path: '/genre/tv/list' }),
  ]);
  const map = (data) => (Array.isArray(data?.genres) ? data.genres.map((genre) => ({ id: Number(genre.id), name: String(genre.name) })) : []);
  return { movie: map(movieData), tv: map(tvData) };
}

export async function getList(env, config, { type = 'movie', category = 'popular', page = 1 } = {}) {
  ensureTmdbConfigured(config);
  const route = LIST_ROUTES[type]?.[category];
  if (!route) throw badRequest('Unsupported catalog category for this media type.', 'INVALID_CATEGORY');
  const data = await tmdbCached(env, config, {
    key: `list:${type}:${category}:${page}`,
    ttl: route.ttl,
    path: route.path,
    params: { page },
  });
  return { ...normalizeList(data, type), mediaType: type, category };
}

export async function discoverTitles(env, config, {
  type = 'movie',
  page = 1,
  genre,
  language,
  year,
  sort = 'popular',
  provider,
} = {}) {
  ensureTmdbConfigured(config);
  const params = {
    page,
    include_adult: 'false',
    sort_by: sort === 'top_rated'
      ? 'vote_average.desc'
      : sort === 'newest'
        ? (type === 'tv' ? 'first_air_date.desc' : 'primary_release_date.desc')
        : 'popularity.desc',
  };
  if (sort === 'top_rated') params['vote_count.gte'] = 100;
  if (genre) params.with_genres = genre;
  if (language) params.with_original_language = language;
  if (year) {
    if (type === 'tv') params.first_air_date_year = year;
    else params.primary_release_year = year;
  }
  if (provider) {
    const ott = OTT_PROVIDERS[provider];
    if (!ott) throw badRequest('Unknown OTT provider filter.', 'INVALID_PROVIDER_FILTER');
    params.with_watch_providers = ott.id;
    params.watch_region = config.tmdbRegion;
    params.with_watch_monetization_types = 'flatrate';
  }
  const data = await tmdbCached(env, config, {
    key: `discover:${type}`,
    ttl: CACHE_TTL.discover,
    path: `/discover/${type}`,
    params,
    suffix: JSON.stringify({ page, genre, language, year, sort, provider, region: config.tmdbRegion }),
  });
  return { ...normalizeList(data, type), mediaType: type, filters: { genre, language, year, sort, provider } };
}

export async function searchTitles(env, config, { q, type = 'multi', page = 1 }) {
  ensureTmdbConfigured(config);
  const query = String(q || '').trim();
  if (!query) throw badRequest('Enter a search term.', 'VALIDATION_ERROR');
  const path = type === 'multi' ? '/search/multi' : `/search/${type}`;
  const data = await tmdbCached(env, config, {
    key: `search:${type}`,
    ttl: CACHE_TTL.search,
    path,
    params: { query, page, include_adult: 'false' },
    suffix: JSON.stringify({ q: query.toLowerCase(), page }),
  });
  const normalized = normalizeList(data, type === 'multi' ? undefined : type, { filterPersons: type === 'multi' });
  return { ...normalized, query, mediaType: type };
}

export async function getDetails(env, config, mediaType, id) {
  ensureTmdbConfigured(config);
  if (!isValidTmdbId(id)) throw badRequest('Invalid TMDB id.', 'VALIDATION_ERROR');
  const data = await tmdbCached(env, config, {
    key: `details:${mediaType}:${id}`,
    ttl: CACHE_TTL.details,
    path: `/${mediaType}/${id}`,
    params: { append_to_response: 'credits,recommendations,similar,videos,release_dates,content_ratings' },
  });
  if (!data) return null;
  return normalizeDetails(data, mediaType);
}

export async function getSeason(env, config, id, seasonNumber) {
  ensureTmdbConfigured(config);
  if (!isValidTmdbId(id) || !isValidSeasonOrEpisode(seasonNumber)) {
    throw badRequest('Invalid season request.', 'VALIDATION_ERROR');
  }
  const data = await tmdbCached(env, config, {
    key: `season:${id}:${seasonNumber}`,
    ttl: CACHE_TTL.season,
    path: `/tv/${id}/season/${seasonNumber}`,
  });
  if (!data) return null;
  return normalizeSeason(data, 'tv');
}

async function settleRail(promise) {
  try {
    const value = await promise;
    return { ok: true, value };
  } catch (error) {
    return { ok: false, error };
  }
}

function emptyList() {
  return { items: [], page: 1, totalPages: 0, totalResults: 0 };
}

function unwrap(result, fallback = emptyList()) {
  return result.ok ? result.value : fallback;
}

export async function getHome(env, config) {
  ensureTmdbConfigured(config);
  const list = (type, category) => settleRail(getList(env, config, { type, category, page: 1 }));
  const discover = (options) => settleRail(discoverTitles(env, config, { page: 1, ...options }));
  const genres = settleRail(getGenres(env, config));

  const [
    trendingMovies, trendingTv, popularMovies, popularTv, topRatedMovies, topRatedTv,
    upcomingMovies, nowPlayingMovies, punjabiMovies, bollywoodMovies, hollywoodMovies,
    southTe, southTa, southMl, southKn, genresResult,
    netflixMovies, primeVideoMovies, hotstarMovies, zee5Movies,
  ] = await Promise.all([
    list('movie', 'trending'), list('tv', 'trending'),
    list('movie', 'popular'), list('tv', 'popular'),
    list('movie', 'top_rated'), list('tv', 'top_rated'),
    list('movie', 'upcoming'), list('movie', 'now_playing'),
    discover({ type: 'movie', language: 'pa' }),
    discover({ type: 'movie', language: 'hi' }),
    discover({ type: 'movie', language: 'en' }),
    discover({ type: 'movie', language: 'te' }),
    discover({ type: 'movie', language: 'ta' }),
    discover({ type: 'movie', language: 'ml' }),
    discover({ type: 'movie', language: 'kn' }),
    genres,
    discover({ type: 'movie', provider: 'netflix' }),
    discover({ type: 'movie', provider: 'prime' }),
    discover({ type: 'movie', provider: 'hotstar' }),
    discover({ type: 'movie', provider: 'zee5' }),
  ]);

  const allResults = [
    trendingMovies, trendingTv, popularMovies, popularTv, topRatedMovies, topRatedTv,
    upcomingMovies, nowPlayingMovies, punjabiMovies, bollywoodMovies, hollywoodMovies,
    southTe, southTa, southMl, southKn, genresResult,
    netflixMovies, primeVideoMovies, hotstarMovies, zee5Movies,
  ];
  if (!allResults.some((result) => result.ok)) {
    const firstError = allResults.find((result) => !result.ok)?.error;
    if (firstError instanceof HttpError) throw firstError;
    throw new HttpError(502, 'Unable to load catalog from TMDB.', 'TMDB_UNAVAILABLE');
  }

  const southMap = new Map();
  for (const result of [southTe, southTa, southMl, southKn]) {
    if (!result.ok) continue;
    for (const item of result.value.items) {
      if (!southMap.has(item.id)) southMap.set(item.id, item);
    }
  }
  const southIndianMovies = {
    ...emptyList(),
    items: [...southMap.values()].sort((a, b) => (b.popularity || 0) - (a.popularity || 0)).slice(0, 20),
  };

  const trending = unwrap(trendingMovies);
  const genresData = genresResult.ok ? genresResult.value : { movie: [], tv: [] };

  return {
    hero: trending.items.slice(0, 5),
    genres: genresData,
    rails: {
      trendingMovies: trending,
      trendingTv: unwrap(trendingTv),
      popularMovies: unwrap(popularMovies),
      popularTv: unwrap(popularTv),
      topRatedMovies: unwrap(topRatedMovies),
      topRatedTv: unwrap(topRatedTv),
      upcomingMovies: unwrap(upcomingMovies),
      nowPlayingMovies: unwrap(nowPlayingMovies),
      punjabiMovies: unwrap(punjabiMovies),
      bollywoodMovies: unwrap(bollywoodMovies),
      hollywoodMovies: unwrap(hollywoodMovies),
      southIndianMovies,
      netflixMovies: unwrap(netflixMovies),
      primeVideoMovies: unwrap(primeVideoMovies),
      hotstarMovies: unwrap(hotstarMovies),
      zee5Movies: unwrap(zee5Movies),
    },
  };
}

export { notFound };
