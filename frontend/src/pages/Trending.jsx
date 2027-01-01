import { AlertTriangle, RefreshCw, TrendingUp } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { useSEO } from '../lib/seo.js';
import Row from '../components/Row.jsx';
import { RowSkeleton } from '../components/Skeleton.jsx';

const MOVIE_LIMIT = 15;

const SECTIONS = [
  {
    key: 'trending',
    title: 'Trending Now',
    subtitle: 'The most-watched movies this week',
    path: '/catalog/list?type=movie&category=trending&page=1',
    viewAllTo: '/movies?category=trending',
  },
  {
    key: 'new',
    title: 'New Releases',
    subtitle: 'Fresh movies currently playing in theatres',
    path: '/catalog/list?type=movie&category=now_playing&page=1',
    viewAllTo: '/movies?category=now_playing',
  },
  {
    key: 'popular',
    title: 'Popular Movies',
    subtitle: 'Audience favourites right now',
    path: '/catalog/list?type=movie&category=popular&page=1',
    viewAllTo: '/movies?category=popular',
  },
];

const RESULT_KEYS = {
  trending: 'trending',
  new: 'nowPlaying',
  popular: 'popular',
};

export default function Trending() {
  useSEO({
    title: 'Trending Movies',
    description: 'Discover trending, new release and popular movies on MovieTown.',
    canonical: '/trending',
  });

  const trendingApi = useApi(SECTIONS[0].path, { cacheMs: 60000 });
  const nowPlayingApi = useApi(SECTIONS[1].path, { cacheMs: 60000 });
  const popularApi = useApi(SECTIONS[2].path, { cacheMs: 60000 });
  const apis = { trending: trendingApi, nowPlaying: nowPlayingApi, popular: popularApi };

  const sections = SECTIONS.map((section) => {
    const api = apis[RESULT_KEYS[section.key]];
    return {
      ...section,
      items: (api.data?.items || []).slice(0, MOVIE_LIMIT),
      error: api.error,
      loading: api.loading,
    };
  });

  const initialLoading = sections.every((section) => section.loading && !section.items.length);
  const firstError = sections.find((section) => section.error)?.error || null;
  const hasItems = sections.some((section) => section.items.length > 0);

  const retryAll = () => {
    trendingApi.reload();
    nowPlayingApi.reload();
    popularApi.reload();
  };

  return (
    <div className="pb-10">
      <div className="container-page pb-2 pt-6 sm:pt-8">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-brand-400">
          <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
          Trending
        </p>
        <h1 className="mt-1 text-3xl font-black tracking-tight text-white sm:text-4xl">Trending Movies</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-zinc-500">
          New releases, trending hits and popular movies right now.
        </p>
      </div>

      {initialLoading ? (
        <>
          <RowSkeleton />
          <RowSkeleton />
          <RowSkeleton />
        </>
      ) : !hasItems && firstError ? (
        <div className="container-page pt-4">
          <div className="card mx-auto max-w-md p-8 text-center">
            <AlertTriangle className="mx-auto mb-3 h-9 w-9 text-brand-500" aria-hidden="true" />
            <h2 className="text-lg font-bold text-white">Unable to load trending movies</h2>
            <p className="mt-2 text-sm text-zinc-400">{firstError.message}</p>
            <button type="button" className="btn-primary mt-5" onClick={retryAll}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
          </div>
        </div>
      ) : (
        sections.map((section) => (
          <Row
            key={section.key}
            title={section.title}
            subtitle={section.subtitle}
            items={section.items}
            viewAllTo={section.viewAllTo}
          />
        ))
      )}
    </div>
  );
}
