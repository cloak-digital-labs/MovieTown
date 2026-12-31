import { createTmdbProvider } from './createTmdbProvider.js';

// https://vidsrc.mov
// movie: /embed/movie/{tmdbId}
// tv:    /embed/tv/{tmdbId}/{season}/{episode}
export default createTmdbProvider({
  id: 'vidsrc',
  origin: 'https://vidsrc.mov',
  buildMoviePath: (tmdbId) => `/embed/movie/${tmdbId}`,
  buildTvPath: (tmdbId, season, episode) => `/embed/tv/${tmdbId}/${season}/${episode}`,
});
