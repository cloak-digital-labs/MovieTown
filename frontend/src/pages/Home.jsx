import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi } from '../lib/hooks.js';
import { useAuth, useAdsEnabled } from '../lib/auth.jsx';
import { SITE_URL, useSEO } from '../lib/seo.js';
import Hero from '../components/Hero.jsx';
import Row from '../components/Row.jsx';
import ContinueWatching from '../components/ContinueWatching.jsx';
import Reveal from '../components/Reveal.jsx';
import StatePanel from '../components/StatePanel.jsx';
import { BannerAd } from '../components/Ads.jsx';
import { HeroSkeleton, RowSkeleton } from '../components/Skeleton.jsx';

const HOME_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      name: 'MovieTown',
      url: SITE_URL,
      description: 'Discover trending movies and TV series, browse genres and OTT collections, and build your watchlist.',
      potentialAction: {
        '@type': 'SearchAction',
        target: `${SITE_URL}/search?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'Organization',
      name: 'MovieTown',
      url: SITE_URL,
      logo: `${SITE_URL}/favicon.svg`,
    },
  ],
};

const QUICK_LINKS = [
  { to: '/movies', label: 'All Movies' },
  { to: '/tv', label: 'TV Series' },
  { to: '/trending', label: 'Trending' },
  { to: '/movies?sort=top_rated', label: 'Top Rated' },
  { to: '/genre/bollywood-movies', label: 'Bollywood' },
  { to: '/genre/hollywood', label: 'Hollywood' },
  { to: '/genre/south-indian', label: 'South Indian' },
  { to: '/genre/punjabi', label: 'Punjabi' },
];

export default function Home() {
  useSEO({
    title: 'Movies & TV Discovery',
    description: 'Explore trending movies, Bollywood, Hollywood, Punjabi and South Indian films, TV series, genres and OTT collections on MovieTown.',
    canonical: '/',
    jsonLd: HOME_JSON_LD,
  });
  const { user } = useAuth();
  const adsEnabled = useAdsEnabled();
  const { data, loading, error, reload } = useApi('/catalog/home', { cacheMs: 60000 });
  const continueApi = useApi('/user/continue', { enabled: Boolean(user) });

  const removeContinue = async (item) => {
    const query = item.mediaType === 'tv'
      ? `?season=${item.seasonNumber || 0}&episode=${item.episodeNumber || 0}`
      : '';
    try {
      await api.delete(`/user/history/${item.mediaType}/${item.tmdbId}${query}`);
      continueApi.reload();
    } catch {
      // Removing a continue-watching entry is non-critical.
    }
  };

  if (loading && !data) {
    return (
      <div>
        <HeroSkeleton />
        <RowSkeleton />
        <RowSkeleton />
        <RowSkeleton />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="container-page flex min-h-[60vh] items-center justify-center py-16">
        <div className="w-full max-w-lg">
          <StatePanel tone="error" title="Unable to load the catalogue" description={error.message}>
            <button type="button" className="btn-primary" onClick={reload}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
          </StatePanel>
          {error.code === 'TMDB_NOT_CONFIGURED' ? (
            <p className="mt-4 text-center text-xs leading-5 text-zinc-500">
              Add TMDB server credentials to <code className="rounded bg-white/10 px-1.5 py-0.5 text-zinc-300">backend/.dev.vars</code> and restart the API Worker.
            </p>
          ) : null}
        </div>
      </div>
    );
  }

  if (!data) return null;
  const rails = data.rails || {};

  return (
    <div className="pb-10">
      <h1 className="sr-only">MovieTown — Discover movies and TV series</h1>
      <Hero items={data.hero || []} />

      <Reveal as="nav" aria-label="Quick categories" className="container-page pt-5" y={14}>
        <div className="scrollbar-hide flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/[0.07] bg-ink-900/60 p-2 backdrop-blur-xl">
          {QUICK_LINKS.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-zinc-300 transition-colors duration-200 hover:bg-white/[0.07] hover:text-white"
            >
              <span className="h-1 w-1 rounded-full bg-brand-400/80" aria-hidden="true" />
              {link.label}
            </Link>
          ))}
        </div>
      </Reveal>

      {user && continueApi.data?.items?.length ? (
        <ContinueWatching items={continueApi.data.items} onRemove={removeContinue} />
      ) : null}

      <Row title="Trending Movies" items={rails.trendingMovies?.items} viewAllTo="/movies?category=trending" />
      <Row title="Punjabi Movies" subtitle="Popular Punjabi-language films" items={rails.punjabiMovies?.items} viewAllTo="/movies?language=pa" />
      <Row title="Bollywood Movies" subtitle="Popular Hindi-language films" items={rails.bollywoodMovies?.items} viewAllTo="/movies?language=hi" />
      <Row title="Hollywood Movies" subtitle="Popular English-language films" items={rails.hollywoodMovies?.items} viewAllTo="/movies?language=en" />
      <Row title="South Indian Movies" subtitle="Telugu, Tamil, Malayalam and Kannada films" items={rails.southIndianMovies?.items} />
      <Row title="Trending TV Series" items={rails.trendingTv?.items} viewAllTo="/tv?category=trending" />
      <Row title="Popular Movies" items={rails.popularMovies?.items} viewAllTo="/movies?sort=popular" />
      <Row title="Popular TV Series" items={rails.popularTv?.items} viewAllTo="/tv?sort=popular" />
      <Row title="Top Rated Movies" items={rails.topRatedMovies?.items} viewAllTo="/movies?sort=top_rated" />
      <Row title="Top Rated TV Series" items={rails.topRatedTv?.items} viewAllTo="/tv?sort=top_rated" />
      <Row title="Upcoming Movies" items={rails.upcomingMovies?.items} viewAllTo="/movies?category=upcoming" />
      <Row title="Now Playing" items={rails.nowPlayingMovies?.items} viewAllTo="/movies?category=now_playing" />
      <Row title="Netflix Picks" subtitle="Filtered by TMDB watch-provider metadata (India)" items={rails.netflixMovies?.items} viewAllTo="/movies?provider=netflix" />
      <Row title="Prime Video Picks" subtitle="Filtered by TMDB watch-provider metadata (India)" items={rails.primeVideoMovies?.items} viewAllTo="/movies?provider=prime" />
      <Row title="Disney+ Hotstar Picks" subtitle="Filtered by TMDB watch-provider metadata (India)" items={rails.hotstarMovies?.items} viewAllTo="/movies?provider=hotstar" />
      <Row title="ZEE5 Picks" subtitle="Filtered by TMDB watch-provider metadata (India)" items={rails.zee5Movies?.items} viewAllTo="/movies?provider=zee5" />

      {adsEnabled ? (
        <div className="container-page">
          <div className="flex justify-center">
            <BannerAd placementId="banner-300x250" className="my-4 sm:my-6" />
          </div>
        </div>
      ) : null}
    </div>
  );
}
