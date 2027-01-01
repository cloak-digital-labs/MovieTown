import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ChevronLeft, ChevronRight, Search as SearchIcon } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { useSEO } from '../lib/seo.js';
import MovieCard from '../components/MovieCard.jsx';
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
    next.set('page', String(nextPage));
    setParams(next);
  };

  return (
    <div className="container-page pb-12 pt-6 sm:pt-8">
      <p className="text-xs font-semibold uppercase tracking-widest text-brand-400">Search</p>
      <h1 className="mt-1 text-3xl font-black tracking-tight text-white sm:text-4xl">Find something to watch</h1>

      <form onSubmit={submit} className="mt-5 flex max-w-2xl gap-2 sm:mt-6" role="search">
        <label htmlFor="searchPageInput" className="sr-only">Search movies and TV series</label>
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
          <input
            id="searchPageInput"
            type="search"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Search movies, TV series..."
            className="input h-11 pl-9"
            autoComplete="off"
          />
        </div>
        <button type="submit" className="btn-primary h-11 shrink-0">Search</button>
      </form>

      {query ? (
        <>
          <div className="mt-5 flex flex-wrap items-center gap-2 sm:mt-6" role="tablist" aria-label="Result type">
            {TYPES.map((entry) => (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={type === entry.id}
                onClick={() => setType(entry.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  type === entry.id ? 'bg-brand text-white shadow-glow' : 'bg-white/[0.05] text-zinc-400 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {entry.label}
              </button>
            ))}
            {data?.totalResults != null ? (
              <span className="ml-auto text-xs text-zinc-500">
                {data.totalResults.toLocaleString()} results for &ldquo;{query}&rdquo;
              </span>
            ) : null}
          </div>

          <div className="mt-5 sm:mt-6">
            {loading ? (
              <GridSkeleton count={12} />
            ) : error ? (
              <div className="card mx-auto max-w-md p-8 text-center">
                <AlertTriangle className="mx-auto mb-3 h-9 w-9 text-brand-500" aria-hidden="true" />
                <h2 className="text-lg font-bold text-white">Search failed</h2>
                <p className="mt-2 text-sm text-zinc-400">{error.message}</p>
                <button type="button" className="btn-primary mt-5" onClick={reload}>Try again</button>
              </div>
            ) : !data?.items?.length ? (
              <div className="card p-10 text-center sm:p-12">
                <h2 className="text-lg font-bold text-white">No results found</h2>
                <p className="mt-2 text-sm text-zinc-500">No titles matched &ldquo;{query}&rdquo;. Try a different spelling or type.</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 md:gap-5 lg:grid-cols-5 xl:grid-cols-6">
                  {data.items.map((item) => (
                    <MovieCard key={`${item.mediaType}-${item.id}`} item={item} />
                  ))}
                </div>
                {data.totalPages > 1 ? (
                  <nav className="mt-8 flex flex-wrap items-center justify-center gap-2 sm:gap-4" aria-label="Pagination">
                    <button type="button" className="btn-secondary px-3 py-2 text-xs sm:text-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      Previous
                    </button>
                    <span className="text-xs font-medium text-zinc-400">Page {page} of {data.totalPages}</span>
                    <button type="button" className="btn-secondary px-3 py-2 text-xs sm:text-sm" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>
                      Next
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </nav>
                ) : null}
              </>
            )}
          </div>
        </>
      ) : (
        <div className="card mt-6 p-10 text-center sm:mt-8">
          <SearchIcon className="mx-auto mb-3 h-9 w-9 text-zinc-600" aria-hidden="true" />
          <h2 className="text-lg font-bold text-white">Start typing to search</h2>
          <p className="mt-2 text-sm text-zinc-500">Search across movies and TV series using TMDB metadata.</p>
        </div>
      )}
    </div>
  );
}
