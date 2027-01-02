import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Film, RefreshCw, Search as SearchIcon } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { useSEO } from '../lib/seo.js';
import MovieCard from '../components/MovieCard.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Pagination from '../components/Pagination.jsx';
import StatePanel from '../components/StatePanel.jsx';
import { GridSkeleton } from '../components/Skeleton.jsx';

const TYPES = [
  { id: 'multi', label: 'All' },
  { id: 'movie', label: 'Movies' },
  { id: 'tv', label: 'TV Series' },
];

export default function Search() {
  const [params, setParams] = useSearchParams();
  const query = (params.get('q') || '').trim();
  const rawType = params.get('type') || 'multi';
  const type = TYPES.some((entry) => entry.id === rawType) ? rawType : 'multi';
  const rawPage = Number(params.get('page'));
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const [input, setInput] = useState(query);
  useSEO({
    title: query ? `Search: ${query}` : 'Search',
    description: 'Search movies and TV series on MovieTown.',
    robots: 'noindex,follow',
    canonical: '/search',
  });

  useEffect(() => {
    setInput(query);
  }, [query]);

  const path = query ? `/catalog/search?q=${encodeURIComponent(query)}&type=${type}&page=${page}` : '';
  const { data, loading, error, reload } = useApi(path, { enabled: Boolean(query), cacheMs: 30000 });

  const submit = (event) => {
    event.preventDefault();
    const next = new URLSearchParams(params);
    const value = input.trim();
    if (value) next.set('q', value);
    else next.delete('q');
    next.delete('page');
    setParams(next);
  };

  const setType = (nextType) => {
    const next = new URLSearchParams(params);
    if (nextType === 'multi') next.delete('type');
    else next.set('type', nextType);
    next.delete('page');
    setParams(next);
  };

  const setPage = (nextPage) => {
    const next = new URLSearchParams(params);
    if (nextPage <= 1) next.delete('page');
    else next.set('page', String(nextPage));
    setParams(next);
  };

  return (
    <div className="container-page pb-12 pt-7 sm:pt-9">
      <PageHeader
        eyebrow="Search"
        icon={SearchIcon}
        title="Find something to watch"
        description="Search across movies and TV series using TMDB metadata."
      >
        <form onSubmit={submit} className="flex max-w-2xl gap-2.5" role="search">
          <label htmlFor="searchPageInput" className="sr-only">Search movies and TV series</label>
          <div className="relative min-w-0 flex-1">
            <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
            <input
              id="searchPageInput"
              type="search"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Search movies, TV series..."
              className="input h-12 rounded-full pl-11 pr-4 text-base sm:h-12"
              autoComplete="off"
            />
          </div>
          <button type="submit" className="btn-primary h-12 shrink-0 px-5 sm:px-7">
            Search
          </button>
        </form>
      </PageHeader>

      {query ? (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-7">
            <div className="inline-flex rounded-full border border-white/10 bg-white/[0.04] p-1" role="tablist" aria-label="Result type">
              {TYPES.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  role="tab"
                  aria-selected={type === entry.id}
                  onClick={() => setType(entry.id)}
                  className={`min-h-9 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 ${
                    type === entry.id
                      ? 'bg-brand text-ink-950 shadow-glow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {entry.label}
                </button>
              ))}
            </div>
            {data?.totalResults != null ? (
              <span className="text-xs text-zinc-500 sm:ml-auto">
                {data.totalResults.toLocaleString()} results for &ldquo;<span className="text-zinc-300">{query}</span>&rdquo;
              </span>
            ) : null}
          </div>

          <div className="mt-6">
            {loading ? (
              <GridSkeleton count={12} />
            ) : error ? (
              <StatePanel tone="error" title="Search failed" description={error.message}>
                <button type="button" className="btn-primary" onClick={reload}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Try again
                </button>
              </StatePanel>
            ) : !data?.items?.length ? (
              <StatePanel
                icon={Film}
                title="No results found"
                description={`No titles matched "${query}". Try a different spelling or type.`}
              />
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 md:gap-5 lg:grid-cols-5 xl:grid-cols-6">
                  {data.items.map((item, index) => (
                    <MovieCard
                      key={`${item.mediaType}-${item.id}`}
                      item={item}
                      className="stagger-item"
                      style={{ '--stagger-index': index % 12 }}
                    />
                  ))}
                </div>
                <Pagination page={page} totalPages={data.totalPages} onChange={setPage} />
              </>
            )}
          </div>
        </>
      ) : (
        <div className="mt-8">
          <StatePanel
            icon={SearchIcon}
            title="Start typing to search"
            description="Search across movies and TV series using TMDB metadata."
          >
            <Link to="/trending" className="btn-secondary text-xs">Trending</Link>
            <Link to="/movies" className="btn-secondary text-xs">Browse movies</Link>
            <Link to="/tv" className="btn-secondary text-xs">Browse TV</Link>
          </StatePanel>
        </div>
      )}
    </div>
  );
}
