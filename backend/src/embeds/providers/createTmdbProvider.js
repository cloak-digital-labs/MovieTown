import { PROVIDER_BY_ID } from '../provider-config.js';
import { validateEmbedUrl, validatePlaybackContext } from '../validation.js';

export function createTmdbProvider({ id, origin, buildMoviePath, buildTvPath }) {
  const definition = PROVIDER_BY_ID.get(id);
  if (!definition) throw new Error(`Unknown provider: ${id}`);

  return Object.freeze({
    id,
    buildEmbedUrl(context = {}) {
      const { mediaType, tmdbId, season, episode } = context;
      if (!validatePlaybackContext({ mediaType, tmdbId, season, episode })) return null;
      const raw = mediaType === 'movie'
        ? new URL(buildMoviePath(tmdbId), origin).toString()
        : new URL(buildTvPath(tmdbId, season, episode), origin).toString();
      return validateEmbedUrl(raw, definition.allowedHosts);
    },
  });
}
