import { createTmdbProvider } from './createTmdbProvider.js';

// https://vidnest.org (vidnest.fun redirects here)
// movie: /movie/{tmdbId}
// tv:    /tv/{tmdbId}/{season}/{episode}
export default createTmdbProvider({
  id: 'vidnest',
  origin: 'https://vidnest.org',
  buildMoviePath: (tmdbId) => `/movie/${tmdbId}`,
  buildTvPath: (tmdbId, season, episode) => `/tv/${tmdbId}/${season}/${episode}`,
});
