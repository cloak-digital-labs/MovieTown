import { createTmdbProvider } from './createTmdbProvider.js';

// https://docs.vidfast.vc/embedding
// The documented iframe player origin is https://player.vidfast.vc.
// movie: /movie/{tmdbId}
// tv:    /tv/{tmdbId}/{season}/{episode}
export default createTmdbProvider({
  id: 'vidfast',
  origin: 'https://player.vidfast.vc',
  buildMoviePath: (tmdbId) => `/movie/${tmdbId}`,
  buildTvPath: (tmdbId, season, episode) => `/tv/${tmdbId}/${season}/${episode}`,
});
