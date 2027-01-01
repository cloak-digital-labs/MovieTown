import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { useSEO } from '../lib/seo.js';
import { LANGUAGES, OTT_FILTERS, SORT_OPTIONS } from '../lib/format.js';
import MovieCard from '../components/MovieCard.jsx';
import { GridSkeleton } from '../components/Skeleton.jsx';

const CATEGORY_LABELS = {
  trending: 'Trending',
  popular: 'Popular',
  top_rated: 'Top Rated',
  upcoming: 'Upcoming',
  now_playing: 'Now Playing',
  on_the_air: 'On The Air',
};

export default function Browse({ mediaType = 'movie' }) {
  const isTv = mediaType === 'tv';
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const category = params.get('category') || '';
  const genre = params.get('genre') || '';
  const language = params.get('language') || '';
  const year = params.get('year') || '';
  const requestedSort = params.get('sort') || 'popular';
  const sort = requestedSort === 'rating' ? 'top_rated' : requestedSort;
  const provider = params.get('provider') || '';

  const basePath = isTv ? '/tv' : '/movies';
  const activeLabel = category
    ? `${CATEGORY_LABELS[category] || category} ${isTv ? 'TV Series' : 'Movies'}`
    : (isTv ? 'TV Series' : 'Movies');
  const hasFilterParams = Boolean(genre || language || year || provider || (sort && sort !== 'popular') || category || page > 1);
  const canonical = hasFilterParams ? basePath : basePath;
  useSEO({
    title: activeLabel,
    description: isTv
      ? `Browse ${activeLabel.toLowerCase()} on MovieTown. Discover popular, trending and top rated TV series by genre, language and provider.`
      : `Browse ${activeLabel.toLowerCase()} on MovieTown. Discover popular, trending, top rated and upcoming movies by genre, language and provider.`,
    canonical,
    robots: hasFilterParams ? 'noindex,follow' : undefined,
  });

  const path = useMemo(() => {
    if (category) {
      const query = new URLSearchParams({ type: mediaType, category, page: String(page) });
      return `/catalog/list?${query.toString()}`;
    }
    const query = new URLSearchParams({ type: mediaType, sort, page: String(page) });
    if (genre) query.set('genre', genre);
    if (language) query.set('language', language);
    if (year) query.set('year', year);
    if (provider) query.set('provider', provider);
    return `/catalog/discover?${query.toString()}`;
  }, [mediaType, page, category, genre, language, year, sort, provider]);

  const { data, loading, error, reload } = useApi(path, { cacheMs: 30000 });
  const genresApi = useApi('/catalog/genres', { cacheMs: 300000 });
  const genres = (isTv ? genresApi.data?.genres?.tv : genresApi.data?.genres?.movie) || [];

  const years = useMemo(() => {
    const current = new Date().getFullYear();
    return Array.from({ length: 61 }, (_, index) => String(current + 1 - index));
  }, []);

  const updateParams = (changes, resetPage = true) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === '' || value === null || value === undefined) next.delete(key);
      else next.set(key, value);
    }
    if (resetPage) next.delete('page');
    setParams(next);
  };

  const hasFilters = Boolean(genre || language || year || provider || sort !== 'popular');

  return (
    <div className="container-page pb-12 pt-6 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-400">Browse</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-white sm:text-4xl">
            {category ? `${CATEGORY_LABELS[category] || category} ${isTv ? 'TV Series' : 'Movies'}` : isTv ? 'TV Series' : 'Movies'}
          </h1>
          <p className="mt-1.5 text-sm text-zinc-500">
            {data?.totalResults != null ? `${data.totalResults.toLocaleString()} titles found` : 'Explore the catalogue'}
          </p>
        </div>
        {category ? (
          <button type="button" className="btn-secondary text-xs" onClick={() => updateParams({ category: '' })}>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear collection
          </button>
        ) : null}
      </div>

      {!category ? (
        <div className="card mt-5 grid gap-3.5 p-4 sm:mt-6 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="browse-genre" className="label">Genre</label>
            <select id="browse-genre" className="input" value={genre} onChange={(event) => updateParams({ genre: event.target.value })}>
              <option value="">All genres</option>
              {genres.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="browse-language" className="label">Language</label>
            <select id="browse-language" className="input" value={language} onChange={(event) => updateParams({ language: event.target.value })}>
              <option value="">Any language</option>
              {LANGUAGES.map((entry) => <option key={entry.code} value={entry.code}>{entry.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="browse-year" className="label">Year</label>
            <select id="browse-year" className="input" value={year} onChange={(event) => updateParams({ year: event.target.value })}>
              <option value="">Any year</option>
              {years.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="browse-sort" className="label">Sort</label>
            <select id="browse-sort" className="input" value={sort} onChange={(event) => updateParams({ sort: event.target.value })}>
              {SORT_OPTIONS.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="browse-provider" className="label">OTT provider (IN)</label>
            <select id="browse-provider" className="input" value={provider} onChange={(event) => updateParams({ provider: event.target.value })}>
              <option value="">All providers</option>
              {OTT_FILTERS.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
            </select>
          </div>
          {hasFilters ? (
            <div className="sm:col-span-2 lg:col-span-5">
              <button
                type="button"
                className="btn-ghost px-2 py-1 text-xs"
                onClick={() => setParams(new URLSearchParams())}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Reset filters
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mt-5 sm:mt-6">
        {loading ? (
          <GridSkeleton count={18} />
        ) : error ? (
          <div className="card mx-auto max-w-md p-8 text-center">
            <AlertTriangle className="mx-auto mb-3 h-9 w-9 text-brand-500" aria-hidden="true" />
            <h2 className="text-lg font-bold text-white">Unable to load titles</h2>
            <p className="mt-2 text-sm text-zinc-400">{error.message}</p>
            <button type="button" className="btn-primary mt-5" onClick={reload}>Try again</button>
          </div>
        ) : !data?.items?.length ? (
          <div className="card p-10 text-center sm:p-12">
            <h2 className="text-lg font-bold text-white">No titles found</h2>
            <p className="mt-2 text-sm text-zinc-500">Try adjusting or clearing the filters.</p>
            {hasFilters || category ? (
              <button type="button" className="btn-secondary mt-5" onClick={() => setParams(new URLSearchParams())}>Reset filters</button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 md:gap-5 lg:grid-cols-5 xl:grid-cols-6">
              {data.items.map((item) => (
                <MovieCard key={`${item.mediaType}-${item.id}`} item={{ ...item, mediaType: item.mediaType || mediaType }} />
              ))}
            </div>

            {data.totalPages > 1 ? (
              <nav className="mt-8 flex flex-wrap items-center justify-center gap-2 sm:gap-4" aria-label="Pagination">
                <button
                  type="button"
                  className="btn-secondary px-3 py-2 text-xs sm:text-sm"
                  disabled={page <= 1}
                  onClick={() => updateParams({ page: String(page - 1) }, false)}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </button>
                <span className="text-xs font-medium text-zinc-400">
                  Page {page} of {data.totalPages}
                </span>
                <button
                  type="button"
                  className="btn-secondary px-3 py-2 text-xs sm:text-sm"
                  disabled={page >= data.totalPages}
                  onClick={() => updateParams({ page: String(page + 1) }, false)}
                >
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </nav>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
