import { createTmdbProvider } from './createTmdbProvider.js';

// https://vidstuck.cc/documentation
// movie: /embed/movie/{tmdbId}
// tv:    /embed/tv/{tmdbId}/{season}/{episode}
export default createTmdbProvider({
  id: 'vidstuck',
  origin: 'https://vidstuck.cc',
  buildMoviePath: (tmdbId) => `/embed/movie/${tmdbId}`,
  buildTvPath: (tmdbId, season, episode) => `/embed/tv/${tmdbId}/${season}/${episode}`,
});
