import { createTmdbProvider } from './createTmdbProvider.js';

// https://vidzee.site/vidzee-api
// movie: /embed/movie/{tmdbId}
// tv:    /embed/tv/{tmdbId}/{season}/{episode}
export default createTmdbProvider({
  id: 'vidzee',
  origin: 'https://vidzee.site',
  buildMoviePath: (tmdbId) => `/embed/movie/${tmdbId}`,
  buildTvPath: (tmdbId, season, episode) => `/embed/tv/${tmdbId}/${season}/${episode}`,
});
