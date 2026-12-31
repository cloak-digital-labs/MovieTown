import { createTmdbProvider } from './createTmdbProvider.js';

// https://player.videasy.org
// movie: /movie/{tmdbId}
// tv:    /tv/{tmdbId}/{season}/{episode}
export default createTmdbProvider({
  id: 'videasy',
  origin: 'https://player.videasy.org',
  buildMoviePath: (tmdbId) => `/movie/${tmdbId}`,
  buildTvPath: (tmdbId, season, episode) => `/tv/${tmdbId}/${season}/${episode}`,
});
