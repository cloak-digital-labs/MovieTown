import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ChevronDown,
  Film,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Tv,
  X,
} from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { useSEO } from '../lib/seo.js';
import { LANGUAGES, OTT_FILTERS, SORT_OPTIONS } from '../lib/format.js';
import MovieCard from '../components/MovieCard.jsx';
import Select from '../components/Select.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Pagination from '../components/Pagination.jsx';
import StatePanel from '../components/StatePanel.jsx';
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
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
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

  const genreOptions = useMemo(() => {
    const all = { value: '', label: 'All genres' };
    const mapped = genres.map((entry) => ({ value: String(entry.id), label: entry.name }));
    if (genre && !genres.some((entry) => String(entry.id) === String(genre))) {
      return [
        all,
        {
          value: genre,
          label: genresApi.loading ? 'Loading genre...' : `Genre #${genre}`,
        },
        ...mapped,
      ];
    }
    return [all, ...mapped];
  }, [genres, genre, genresApi.loading]);

  const languageOptions = useMemo(() => [
    { value: '', label: 'Any language' },
    ...LANGUAGES.map((entry) => ({ value: entry.code, label: entry.label })),
  ], []);

  const yearOptions = useMemo(() => [
    { value: '', label: 'Any year' },
    ...years.map((entry) => ({ value: entry, label: entry })),
  ], [years]);

  const sortOptions = useMemo(
    () => SORT_OPTIONS.map((entry) => ({ value: entry.id, label: entry.label })),
    [],
  );

  const providerOptions = useMemo(() => [
    { value: '', label: 'All providers' },
    ...OTT_FILTERS.map((entry) => ({ value: entry.id, label: entry.label })),
  ], []);

  const updateParams = (changes, resetPage = true) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === '' || value === null || value === undefined) next.delete(key);
      else next.set(key, value);
    }
    if (resetPage) next.delete('page');
    setParams(next);
  };

  const resetFilters = () => {
    setParams(new URLSearchParams());
  };

  const activeFilterCount = [genre, language, year, provider, sort !== 'popular' ? sort : '']
    .filter(Boolean).length;
  const hasFilters = activeFilterCount > 0;

  const activeFilterChips = [
    genre ? {
      key: 'genre',
      label: `Genre: ${genreOptions.find((entry) => String(entry.value) === String(genre))?.label || `#${genre}`}`,
      onRemove: () => updateParams({ genre: '' }),
    } : null,
    language ? {
      key: 'language',
      label: `Language: ${languageOptions.find((entry) => entry.value === language)?.label || language}`,
      onRemove: () => updateParams({ language: '' }),
    } : null,
    year ? {
      key: 'year',
      label: `Year: ${year}`,
      onRemove: () => updateParams({ year: '' }),
    } : null,
    provider ? {
      key: 'provider',
      label: `OTT: ${providerOptions.find((entry) => entry.value === provider)?.label || provider}`,
      onRemove: () => updateParams({ provider: '' }),
    } : null,
    sort !== 'popular' ? {
      key: 'sort',
      label: `Sort: ${sortOptions.find((entry) => entry.value === sort)?.label || sort}`,
      onRemove: () => updateParams({ sort: '' }),
    } : null,
  ].filter(Boolean);

  const renderFilterControls = (prefix) => (
    <>
      <div className="min-w-0">
        <label id={`${prefix}-genre-label`} htmlFor={`${prefix}-genre`} className="label">Genre</label>
        <Select
          id={`${prefix}-genre`}
          labelledBy={`${prefix}-genre-label`}
          value={genre}
          options={genreOptions}
          loading={genresApi.loading && !genres.length}
          placeholder="All genres"
          emptyLabel="No genres available"
          onChange={(next) => updateParams({ genre: next })}
        />
        {genresApi.error && !genres.length ? (
          <button
            type="button"
            onClick={genresApi.reload}
            className="mt-1.5 text-[11px] font-medium text-ember-400 transition-colors hover:text-ember-300"
          >
            Couldn&apos;t load genres. Retry
          </button>
        ) : null}
      </div>
      <div className="min-w-0">
        <label id={`${prefix}-language-label`} htmlFor={`${prefix}-language`} className="label">Language</label>
        <Select
          id={`${prefix}-language`}
          labelledBy={`${prefix}-language-label`}
          value={language}
          options={languageOptions}
          placeholder="Any language"
          onChange={(next) => updateParams({ language: next })}
        />
      </div>
      <div className="min-w-0">
        <label id={`${prefix}-year-label`} htmlFor={`${prefix}-year`} className="label">Year</label>
        <Select
          id={`${prefix}-year`}
          labelledBy={`${prefix}-year-label`}
          value={year}
          options={yearOptions}
          placeholder="Any year"
          onChange={(next) => updateParams({ year: next })}
        />
      </div>
      <div className="min-w-0">
        <label id={`${prefix}-sort-label`} htmlFor={`${prefix}-sort`} className="label">Sort</label>
        <Select
          id={`${prefix}-sort`}
          labelledBy={`${prefix}-sort-label`}
          value={sort}
          options={sortOptions}
          placeholder="Most Popular"
          onChange={(next) => updateParams({ sort: next === 'popular' ? '' : next })}
        />
      </div>
      <div className="min-w-0">
        <label id={`${prefix}-provider-label`} htmlFor={`${prefix}-provider`} className="label">OTT provider (IN)</label>
        <Select
          id={`${prefix}-provider`}
          labelledBy={`${prefix}-provider-label`}
          value={provider}
          options={providerOptions}
          placeholder="All providers"
          onChange={(next) => updateParams({ provider: next })}
        />
      </div>
    </>
  );

  return (
    <div className="container-page pb-12 pt-7 sm:pt-9">
      <PageHeader
        eyebrow="Browse"
        icon={isTv ? Tv : Film}
        title={activeLabel}
        description={data?.totalResults != null ? `${data.totalResults.toLocaleString()} titles found` : 'Explore the catalogue'}
        actions={category ? (
          <button type="button" className="btn-secondary text-xs" onClick={() => updateParams({ category: '' })}>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear collection
          </button>
        ) : null}
      />

      {!category ? (
        <>
          <div className="mt-6 sm:hidden">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((value) => !value)}
              aria-expanded={mobileFiltersOpen}
              aria-controls="browse-mobile-filters"
              className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold transition-all duration-200 ${
                mobileFiltersOpen || hasFilters
                  ? 'border-brand/40 bg-brand/[0.08] text-white'
                  : 'border-white/[0.08] bg-ink-900/70 text-zinc-200'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <SlidersHorizontal className="h-4 w-4 text-brand-300" aria-hidden="true" />
                Filters
                {activeFilterCount > 0 ? (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-[10px] font-bold text-ink-950">
                    {activeFilterCount}
                  </span>
                ) : null}
              </span>
              <ChevronDown
                className={`h-4 w-4 text-zinc-400 transition-transform duration-300 ${
                  mobileFiltersOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            <div
              id="browse-mobile-filters"
              aria-hidden={!mobileFiltersOpen}
              inert={!mobileFiltersOpen}
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                mobileFiltersOpen
                  ? 'grid-rows-[1fr] opacity-100'
                  : 'pointer-events-none grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="min-h-0 overflow-hidden">
                <div className="card mt-3 grid gap-4 p-4">
                  {renderFilterControls('mobile')}
                  <div className="flex items-center gap-2 border-t border-white/[0.06] pt-4">
                    {hasFilters ? (
                      <button
                        type="button"
                        className="btn-ghost flex-1 px-2 py-2.5 text-xs"
                        onClick={resetFilters}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Reset filters
                      </button>
                    ) : <span className="flex-1" />}
                    <button
                      type="button"
                      className="btn-primary flex-1 px-3 py-2.5 text-xs"
                      onClick={() => setMobileFiltersOpen(false)}
                    >
                      Show results
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="card mt-6 hidden gap-4 p-5 sm:grid sm:grid-cols-2 lg:grid-cols-5">
            {renderFilterControls('desktop')}
            {hasFilters ? (
              <div className="flex justify-end border-t border-white/[0.06] pt-3 sm:col-span-2 lg:col-span-5">
                <button
                  type="button"
                  className="btn-ghost min-h-9 px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
                  onClick={resetFilters}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset filters
                </button>
              </div>
            ) : null}
          </div>

          {activeFilterChips.length ? (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {activeFilterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-brand/30 bg-brand/10 px-3 py-1.5 text-xs font-semibold text-brand-100 transition-colors hover:border-brand/50 hover:bg-brand/15 hover:text-white sm:min-h-9"
                  aria-label={`Remove filter: ${chip.label}`}
                >
                  {chip.label}
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-10 items-center px-2 text-xs font-semibold text-zinc-400 transition-colors hover:text-white sm:min-h-9"
              >
                Clear all
              </button>
            </div>
          ) : null}
        </>
      ) : null}

      <div className="mt-6 sm:mt-7">
        {loading ? (
          <GridSkeleton count={18} />
        ) : error ? (
          <StatePanel tone="error" title="Unable to load titles" description={error.message}>
            <button type="button" className="btn-primary" onClick={reload}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
          </StatePanel>
        ) : !data?.items?.length ? (
          <StatePanel
            icon={isTv ? Tv : Film}
            title="No titles found"
            description="Try adjusting or clearing the filters."
          >
            {hasFilters || category ? (
              <button type="button" className="btn-secondary" onClick={resetFilters}>Reset filters</button>
            ) : null}
          </StatePanel>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 md:gap-5 lg:grid-cols-5 xl:grid-cols-6">
              {data.items.map((item, index) => (
                <MovieCard
                  key={`${item.mediaType}-${item.id}`}
                  item={{ ...item, mediaType: item.mediaType || mediaType }}
                  className="stagger-item"
                  style={{ '--stagger-index': index % 12 }}
                />
              ))}
            </div>

            <Pagination
              page={page}
              totalPages={data.totalPages}
              onChange={(nextPage) => {
                if (nextPage <= 1) updateParams({ page: '' }, false);
                else updateParams({ page: String(nextPage) }, false);
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}
