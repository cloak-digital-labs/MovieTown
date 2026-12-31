import { createTmdbProvider } from './createTmdbProvider.js';

// https://vidy.st (canonical serving host after redirect: https://www.vidy.st)
// movie: /movie/{tmdbId}
// tv:    /tv/{tmdbId}/{season}/{episode}
export default createTmdbProvider({
  id: 'vidy',
  origin: 'https://www.vidy.st',
  buildMoviePath: (tmdbId) => `/movie/${tmdbId}`,
  buildTvPath: (tmdbId, season, episode) => `/tv/${tmdbId}/${season}/${episode}`,
});
