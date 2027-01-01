import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { useSEO } from '../lib/seo.js';
import MovieCard from '../components/MovieCard.jsx';
import { GridSkeleton } from '../components/Skeleton.jsx';
import NotFound from './NotFound.jsx';

const COLLECTIONS = {
  'bollywood-movies': {
    title: 'Bollywood Movies',
    description: 'Popular Hindi-language films from Bollywood.',
    language: 'hi',
  },
  hollywood: {
    title: 'Hollywood',
    description: 'Popular English-language films from Hollywood.',
    language: 'en',
  },
  punjabi: {
    title: 'Punjabi',
    description: 'Popular Punjabi-language films.',
    language: 'pa',
  },
  'south-indian': {
    title: 'South Indian',
    description: 'Popular Telugu, Tamil, Malayalam and Kannada films.',
    languages: ['te', 'ta', 'ml', 'kn'],
  },
};

const GRID_CLASS = 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 md:gap-5 lg:grid-cols-5 xl:grid-cols-6';

const SOUTH_PATHS = {
  te: '/catalog/discover?type=movie&language=te&sort=popular&page=1',
  ta: '/catalog/discover?type=movie&language=ta&sort=popular&page=1',
  ml: '/catalog/discover?type=movie&language=ml&sort=popular&page=1',
  kn: '/catalog/discover?type=movie&language=kn&sort=popular&page=1',
};

function CollectionHeader({ title, description, meta }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-widest text-brand-400">Category</p>
      <h1 className="mt-1 text-3xl font-black tracking-tight text-white sm:text-4xl">{title}</h1>
      <p className="mt-1.5 text-sm text-zinc-500">{meta || description}</p>
    </div>
  );
}

function CollectionResults({
  loading,
  error,
  items = [],
  totalPages = 0,
  page = 1,
  onRetry,
  onPageChange,
}) {
  if (loading) return <GridSkeleton count={18} />;

  if (error && items.length === 0) {
    return (
      <div className="card mx-auto max-w-md p-8 text-center">
        <AlertTriangle className="mx-auto mb-3 h-9 w-9 text-brand-500" aria-hidden="true" />
        <h2 className="text-lg font-bold text-white">Unable to load titles</h2>
        <p className="mt-2 text-sm text-zinc-400">{error.message}</p>
        <button type="button" className="btn-primary mt-5" onClick={onRetry}>Try again</button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="card p-10 text-center sm:p-12">
        <h2 className="text-lg font-bold text-white">No titles found</h2>
        <p className="mt-2 text-sm text-zinc-500">Try browsing the full catalogue instead.</p>
        <Link to="/movies" className="btn-secondary mt-5">Browse all movies</Link>
      </div>
    );
  }

  return (
    <>
      <div className={GRID_CLASS}>
        {items.map((item) => (
          <MovieCard key={`${item.mediaType || 'movie'}-${item.id}`} item={{ ...item, mediaType: item.mediaType || 'movie' }} />
        ))}
      </div>

      {totalPages > 1 && onPageChange ? (
        <nav className="mt-8 flex flex-wrap items-center justify-center gap-2 sm:gap-4" aria-label="Pagination">
          <button
            type="button"
            className="btn-secondary px-3 py-2 text-xs sm:text-sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Previous
          </button>
          <span className="text-xs font-medium text-zinc-400">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            className="btn-secondary px-3 py-2 text-xs sm:text-sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </nav>
      ) : null}
    </>
  );
}

function LanguageCollection({ config, language, slug }) {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  useSEO({
    title: config.title,
    description: config.description,
    canonical: `/genre/${slug}`,
    robots: page > 1 ? 'noindex,follow' : undefined,
  });

  const path = useMemo(() => {
    const query = new URLSearchParams({
      type: 'movie',
      language,
      sort: 'popular',
      page: String(page),
    });
    return `/catalog/discover?${query.toString()}`;
  }, [language, page]);

  const { data, loading, error, reload } = useApi(path, { cacheMs: 30000 });
  const items = data?.items || [];

  const updatePage = (nextPage) => {
    const next = new URLSearchParams();
    if (nextPage > 1) next.set('page', String(nextPage));
    setParams(next);
  };

  return (
    <div className="container-page pb-12 pt-6 sm:pt-8">
      <CollectionHeader
        title={config.title}
        description={config.description}
        meta={data?.totalResults != null ? `${data.totalResults.toLocaleString()} titles found` : 'Explore the collection'}
      />
      <div className="mt-5 sm:mt-6">
        <CollectionResults
          loading={loading}
          error={error}
          items={items}
          totalPages={data?.totalPages || 0}
          page={page}
          onRetry={reload}
          onPageChange={updatePage}
        />
      </div>
    </div>
  );
}

function SouthIndianCollection({ config, slug }) {
  useSEO({ title: config.title, description: config.description, canonical: `/genre/${slug}` });
  const te = useApi(SOUTH_PATHS.te, { cacheMs: 30000 });
  const ta = useApi(SOUTH_PATHS.ta, { cacheMs: 30000 });
  const ml = useApi(SOUTH_PATHS.ml, { cacheMs: 30000 });
  const kn = useApi(SOUTH_PATHS.kn, { cacheMs: 30000 });
  const requests = [te, ta, ml, kn];

  const loading = requests.some((request) => request.loading);
  const allFailed = requests.every((request) => request.error);
  const firstError = requests.find((request) => request.error)?.error || null;

  const items = useMemo(() => {
    const unique = new Map();
    for (const request of [te, ta, ml, kn]) {
      for (const item of request.data?.items || []) {
        if (!unique.has(item.id)) unique.set(item.id, item);
      }
    }
    return [...unique.values()]
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      .slice(0, 24);
  }, [te.data, ta.data, ml.data, kn.data]);

  const retryAll = () => {
    for (const request of requests) request.reload();
  };

  return (
    <div className="container-page pb-12 pt-6 sm:pt-8">
      <CollectionHeader
        title={config.title}
        description={config.description}
        meta={items.length > 0 ? `${items.length} top picks across Telugu, Tamil, Malayalam and Kannada` : 'Explore the collection'}
      />
      <div className="mt-5 sm:mt-6">
        <CollectionResults
          loading={loading}
          error={allFailed ? firstError : null}
          items={items}
          onRetry={retryAll}
        />
      </div>
    </div>
  );
}

export default function GenreCollection() {
  const { slug } = useParams();
  const config = COLLECTIONS[slug];

  if (!config) return <NotFound />;
  if (config.language) {
    return <LanguageCollection key={slug} config={config} language={config.language} slug={slug} />;
  }
  return <SouthIndianCollection key={slug} config={config} slug={slug} />;
}
