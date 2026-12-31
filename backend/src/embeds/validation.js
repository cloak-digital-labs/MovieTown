import { MAX_SEASON_OR_EPISODE, MAX_TMDB_ID } from '../validation.js';

export function isValidTmdbId(value) {
  return Number.isSafeInteger(value) && value > 0 && value <= MAX_TMDB_ID;
}

export function isValidSeasonOrEpisode(value) {
  return Number.isSafeInteger(value) && value > 0 && value <= MAX_SEASON_OR_EPISODE;
}

export function isValidMediaType(value) {
  return value === 'movie' || value === 'tv';
}

export function isValidYouTubeKey(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{11}$/.test(value);
}

/**
 * Final safety gate for every provider URL. Only https, exact allow-listed
 * hostnames, default port and no embedded credentials are accepted.
 */
export function validateEmbedUrl(rawUrl, allowedHosts) {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:') return null;
    if (url.username || url.password || url.port) return null;
    if (!allowedHosts.includes(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function validatePlaybackContext({ mediaType, tmdbId, season, episode, videoKey, requiresVideoKey = false }) {
  if (!isValidMediaType(mediaType)) return false;
  if (requiresVideoKey) return isValidYouTubeKey(videoKey);
  if (!isValidTmdbId(tmdbId)) return false;
  if (mediaType === 'tv') return isValidSeasonOrEpisode(season) && isValidSeasonOrEpisode(episode);
  return true;
}
