import { createTmdbProvider } from './createTmdbProvider.js';

// https://vidlink.pro
// movie: /movie/{tmdbId}
// tv:    /tv/{tmdbId}/{season}/{episode}
export default createTmdbProvider({
  id: 'vidlink',
  origin: 'https://vidlink.pro',
  buildMoviePath: (tmdbId) => `/movie/${tmdbId}`,
  buildTvPath: (tmdbId, season, episode) => `/tv/${tmdbId}/${season}/${episode}`,
});
