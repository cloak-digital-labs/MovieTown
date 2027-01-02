import { RefreshCw, TrendingUp } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { useSEO } from '../lib/seo.js';
import Row from '../components/Row.jsx';
import PageHeader from '../components/PageHeader.jsx';
import StatePanel from '../components/StatePanel.jsx';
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
      <div className="container-page pt-7 sm:pt-9">
        <PageHeader
          eyebrow="Trending"
          icon={TrendingUp}
          title="Trending Movies"
          description="New releases, trending hits and popular movies right now."
        />
      </div>

      {initialLoading ? (
        <>
          <RowSkeleton />
          <RowSkeleton />
          <RowSkeleton />
        </>
      ) : !hasItems && firstError ? (
        <div className="container-page pt-6">
          <StatePanel tone="error" title="Unable to load trending movies" description={firstError.message}>
            <button type="button" className="btn-primary" onClick={retryAll}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
          </StatePanel>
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
