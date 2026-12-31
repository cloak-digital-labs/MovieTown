import { createTmdbProvider } from './createTmdbProvider.js';

// https://cinesrc.st/docs
// movie: /embed/movie/{tmdbId}
// tv:    /embed/tv/{tmdbId}?s={season}&e={episode}
export default createTmdbProvider({
  id: 'cinesrc',
  origin: 'https://cinesrc.st',
  buildMoviePath: (tmdbId) => `/embed/movie/${tmdbId}`,
  buildTvPath: (tmdbId, season, episode) => `/embed/tv/${tmdbId}?s=${season}&e=${episode}`,
});
