import { fallbackDetails, fallbackGenres, fallbackMovies, fallbackShows, fallbackSearch } from './fallback.js';
import { getEnv } from './config.js';

const API = 'https://api.themoviedb.org/3';
const IMAGE = 'https://image.tmdb.org/t/p';
const env = getEnv;
const cache = new Map();
const TTL = 10 * 60 * 1000;

const genreNames = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 18: 'Drama',
  14: 'Fantasy', 27: 'Horror', 9648: 'Mystery', 10749: 'Romance', 878: 'Science Fiction',
  53: 'Thriller', 10752: 'War', 36: 'History', 10751: 'Family', 10762: 'Kids',
  10759: 'Action & Adventure', 10768: 'War & Politics', 10765: 'Sci-Fi & Fantasy',
  10766: 'soap', 10767: 'Talk', 10768: 'War & Politics',
};

export function tmdbConfigured() {
  const config = env();
  return Boolean(config.TMDB_API_KEY || config.TMDB_READ_ACCESS_TOKEN);
}

function image(path, size = 'w500') {
  if (!path) return null;
  if (path.startsWith('/art/') || path.startsWith('http')) return path;
  return `${IMAGE}/${size}${path}`;
}

async function tmdbFetch(path, params = {}) {
  const config = env();
  if (!tmdbConfigured()) throw new Error('TMDB is not configured');
  const url = new URL(`${API}${path}`);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  });
  url.searchParams.set('language', config.TMDB_LANGUAGE || 'en-US');
  if (config.TMDB_API_KEY) url.searchParams.set('api_key', config.TMDB_API_KEY);
  const cacheKey = url.toString();
  const cached = cache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.value;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: config.TMDB_READ_ACCESS_TOKEN ? { Authorization: `Bearer ${config.TMDB_READ_ACCESS_TOKEN}`, accept: 'application/json' } : { accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`TMDB request failed (${response.status})`);
    const value = await response.json();
    cache.set(cacheKey, { value, expires: Date.now() + TTL });
    if (cache.size > 500) cache.delete(cache.keys().next().value);
    return value;
  } finally {
    clearTimeout(timeout);
  }
}

function genresFromIds(ids = []) {
  return ids.map((id) => ({ id, name: genreNames[id] || 'Genre' }));
}

export function normalize(item, mediaType) {
  if (!item) return null;
  const type = mediaType || item.media_type || (item.title ? 'movie' : 'tv');
  const title = item.title || item.name || 'Untitled';
  const releaseDate = item.release_date || item.first_air_date || null;
  return {
    id: item.id,
    mediaType: type,
    title,
    name: title,
    overview: item.overview || '',
    posterPath: image(item.poster_path),
    backdropPath: image(item.backdrop_path, 'w1280'),
    voteAverage: Number(item.vote_average || 0),
    voteCount: item.vote_count || 0,
    releaseDate,
    year: releaseDate ? releaseDate.slice(0, 4) : null,
    runtime: item.runtime || item.episode_run_time?.[0] || null,
    genres: item.genres?.length ? item.genres : genresFromIds(item.genre_ids),
    originalLanguage: item.original_language || null,
    popularity: item.popularity || 0,
    cast: item.cast || [],
    director: item.director || item.creator || null,
    creator: item.creator || item.created_by?.map((person) => person.name).join(', ') || null,
    ageRating: item.ageRating || null,
    seasons: item.seasons || undefined,
    videos: item.videos || [],
    similar: item.similar || [],
    catalogMode: item.catalogMode,
  };
}

function list(data, type) {
  return (data?.results || []).filter((item) => !item.media_type || item.media_type === type).map((item) => normalize(item, type));
}

function fallbackHome() {
  const byDate = (items) => [...items].sort((a, b) => String(b.releaseDate).localeCompare(String(a.releaseDate)));
  return {
    hero: fallbackMovies.find((item) => item.featured) || fallbackMovies[0],
    trending: fallbackMovies.slice(0, 8),
    popular: [...fallbackMovies].sort((a, b) => b.popularity - a.popularity || b.voteAverage - a.voteAverage),
    latest: byDate(fallbackMovies),
    topRated: [...fallbackMovies].sort((a, b) => b.voteAverage - a.voteAverage),
    popularTv: [...fallbackShows].sort((a, b) => b.voteAverage - a.voteAverage),
    latestTv: byDate(fallbackShows),
    recommended: [...fallbackMovies, ...fallbackShows].sort((a, b) => b.voteAverage - a.voteAverage).slice(0, 10),
    genres: fallbackGenres,
    catalogMode: 'demo',
  };
}

export async function getHome() {
  if (!tmdbConfigured()) return fallbackHome();
  try {
    const [trending, popular, latest, topRated, popularTv, latestTv, movieGenres, tvGenres] = await Promise.all([
      tmdbFetch('/trending/movie/week'),
      tmdbFetch('/movie/popular'),
      tmdbFetch('/movie/now_playing'),
      tmdbFetch('/movie/top_rated'),
      tmdbFetch('/tv/popular'),
      tmdbFetch('/tv/on_the_air'),
      tmdbFetch('/genre/movie/list'),
      tmdbFetch('/genre/tv/list'),
    ]);
    const genres = [
      ...(movieGenres.genres || []).map((genre) => ({ ...genre, mediaType: 'movie' })),
      ...(tvGenres.genres || []).map((genre) => ({ ...genre, mediaType: 'tv' })),
    ];
    let recommended = list(trending, 'movie').slice(0, 10);
    const recommendationSeed = trending.results?.[0];
    if (recommendationSeed) {
      try {
        const recommendations = await tmdbFetch(`/movie/${recommendationSeed.id}/recommendations`);
        if (recommendations.results?.length) recommended = list(recommendations, 'movie').slice(0, 10);
      } catch { /* Trending remains a valid recommendation fallback. */ }
    }
    return {
      hero: normalize(trending.results?.[0], 'movie'),
      trending: list(trending, 'movie'),
      popular: list(popular, 'movie'),
      latest: list(latest, 'movie'),
      topRated: list(topRated, 'movie'),
      popularTv: list(popularTv, 'tv'),
      latestTv: list(latestTv, 'tv'),
      recommended,
      genres,
      catalogMode: 'tmdb',
    };
  } catch (error) {
    console.error('TMDB home fallback:', error.name || 'Error');
    return { ...fallbackHome(), notice: 'Live TMDB data is temporarily unavailable; showing the demo catalog.' };
  }
}

export async function getBrowse({ type = 'movie', query = '', page = 1, genre, year, language, rating, sort = 'popularity.desc' } = {}) {
  if (!tmdbConfigured()) {
    const results = fallbackSearch({ query, type, genre, year, language, rating });
    return { results, page: 1, totalPages: 1, totalResults: results.length, catalogMode: 'demo' };
  }
  try {
    const params = { page, sort_by: sort, include_adult: 'false', ...(genre ? { with_genres: genre } : {}), ...(year ? { primary_release_year: year } : {}), ...(language ? { with_original_language: language } : {}), ...(rating ? { 'vote_average.gte': rating, 'vote_count.gte': 20 } : {}) };
    const tvParams = { ...params, first_air_date_year: year };
    delete tvParams.primary_release_year;
    let data;
    if (query.trim() && type === 'all') {
      data = await tmdbFetch('/search/multi', { query: query.trim(), page, include_adult: 'false' });
      let results = (data.results || []).filter((item) => ['movie', 'tv'].includes(item.media_type)).map((item) => normalize(item));
      if (genre || year || language || rating) {
        results = results.filter((item) => (!genre || item.genres.some((entry) => entry.id === Number(genre))) && (!year || item.year === String(year)) && (!language || item.originalLanguage === language) && (!rating || item.voteAverage >= Number(rating)));
      }
      return { results, page: data.page, totalPages: Math.min(data.total_pages || 1, 500), totalResults: data.total_results || results.length, catalogMode: 'tmdb' };
    }
    if (query.trim()) {
      data = await tmdbFetch(type === 'tv' ? '/search/tv' : '/search/movie', { query: query.trim(), page, include_adult: 'false' });
      let results = list(data, type);
      if (genre || year || language || rating) {
        results = results.filter((item) => {
          if (genre && !item.genres.some((entry) => entry.id === Number(genre))) return false;
          if (year && item.year !== String(year)) return false;
          if (language && item.originalLanguage !== language) return false;
          if (rating && item.voteAverage < Number(rating)) return false;
          return true;
        });
      }
      return { results, page: data.page, totalPages: Math.min(data.total_pages || 1, 500), totalResults: data.total_results || results.length, catalogMode: 'tmdb' };
    }
    if (type === 'all') {
      const [movies, shows] = await Promise.all([tmdbFetch('/discover/movie', params), tmdbFetch('/discover/tv', tvParams)]);
      const results = [...list(movies, 'movie'), ...list(shows, 'tv')].sort((a, b) => b.popularity - a.popularity);
      return { results, page, totalPages: Math.min(Math.max(movies.total_pages || 1, shows.total_pages || 1), 500), totalResults: (movies.total_results || 0) + (shows.total_results || 0), catalogMode: 'tmdb' };
    }
    data = await tmdbFetch(type === 'tv' ? '/discover/tv' : '/discover/movie', type === 'tv' ? tvParams : params);
    return { results: list(data, type), page: data.page, totalPages: Math.min(data.total_pages || 1, 500), totalResults: data.total_results || 0, catalogMode: 'tmdb' };
  } catch (error) {
    console.error('TMDB browse fallback:', error.name || 'Error');
    const results = fallbackSearch({ query, type, genre, year, language, rating });
    return { results, page: 1, totalPages: 1, totalResults: results.length, catalogMode: 'demo', notice: 'Live TMDB data is temporarily unavailable.' };
  }
}

export async function getGenres() {
  if (!tmdbConfigured()) return fallbackGenres;
  try {
    const [movies, shows] = await Promise.all([tmdbFetch('/genre/movie/list'), tmdbFetch('/genre/tv/list')]);
    return [
      ...(movies.genres || []).map((genre) => ({ ...genre, mediaType: 'movie' })),
      ...(shows.genres || []).map((genre) => ({ ...genre, mediaType: 'tv' })),
    ];
  } catch {
    return fallbackGenres;
  }
}

function certification(item, type) {
  if (type === 'tv') {
    const rating = item.content_ratings?.results?.find((entry) => entry.iso_3166_1 === 'US')?.rating;
    return rating || item.content_ratings?.results?.[0]?.rating || null;
  }
  const us = item.release_dates?.results?.find((entry) => entry.iso_3166_1 === 'US');
  return us?.release_dates?.find((entry) => entry.certification)?.certification || null;
}

export async function getDetails(mediaType, id) {
  if (!tmdbConfigured()) return fallbackDetails(mediaType, id);
  try {
    const type = mediaType === 'tv' ? 'tv' : 'movie';
    const suffix = type === 'tv' ? 'credits,videos,similar,content_ratings' : 'credits,videos,similar,release_dates';
    const item = await tmdbFetch(`/${type}/${id}`, { append_to_response: suffix });
    const credits = item.credits || {};
    const normalized = normalize(item, type);
    normalized.cast = (credits.cast || []).slice(0, 12).map((person) => ({ id: person.id, name: person.name, character: person.character, profilePath: image(person.profile_path, 'w185') }));
    normalized.director = type === 'movie'
      ? credits.crew?.find((person) => person.job === 'Director')?.name || null
      : item.created_by?.map((person) => person.name).join(', ') || null;
    normalized.creator = type === 'tv' ? item.created_by?.map((person) => person.name).join(', ') || null : null;
    normalized.ageRating = certification(item, type);
    normalized.seasons = type === 'tv' ? (item.seasons || []).map((season) => ({
      id: season.id, seasonNumber: season.season_number, name: season.name, overview: season.overview,
      airDate: season.air_date, episodeCount: season.episode_count, posterPath: image(season.poster_path),
    })) : undefined;
    normalized.videos = (item.videos?.results || []).filter((video) => video.site === 'YouTube' && ['Trailer', 'Teaser'].includes(video.type)).map((video) => ({ key: video.key, name: video.name, official: video.official }));
    normalized.similar = list(item.similar, type).slice(0, 12);
    normalized.catalogMode = 'tmdb';
    return normalized;
  } catch (error) {
    console.error('TMDB details fallback:', error.name || 'Error');
    return fallbackDetails(mediaType, id);
  }
}

export async function getSeason(mediaType, id, seasonNumber) {
  if (mediaType !== 'tv') return null;
  if (!tmdbConfigured()) {
    const item = fallbackDetails('tv', id);
    return item?.seasons?.find((season) => season.seasonNumber === Number(seasonNumber)) || null;
  }
  try {
    const season = await tmdbFetch(`/tv/${id}/season/${seasonNumber}`);
    return {
      id: season.id,
      seasonNumber: season.season_number,
      name: season.name,
      overview: season.overview,
      airDate: season.air_date,
      posterPath: image(season.poster_path),
      episodes: (season.episodes || []).map((episode) => ({
        id: episode.id,
        episodeNumber: episode.episode_number,
        name: episode.name,
        overview: episode.overview,
        runtime: episode.runtime,
        airDate: episode.air_date,
        stillPath: image(episode.still_path, 'w300'),
      })),
    };
  } catch (error) {
    console.error('TMDB season fallback:', error.name || 'Error');
    const item = fallbackDetails('tv', id);
    return item?.seasons?.find((season) => season.seasonNumber === Number(seasonNumber)) || null;
  }
}
