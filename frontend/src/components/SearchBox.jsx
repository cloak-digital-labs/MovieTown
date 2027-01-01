import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Loader2, Search, X } from 'lucide-react';
import { api, titlePath } from '../lib/api.js';
import { useDebouncedValue } from '../lib/hooks.js';
import { preloadRoute } from '../lib/preload.js';
import Artwork from './Artwork.jsx';

export default function SearchBox({ className = '', onNavigate }) {
  const navigate = useNavigate();
  const location = useLocation();
  const containerRef = useRef(null);
  const inputId = useId();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const debounced = useDebouncedValue(query.trim(), 280);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (debounced.length < 2) {
      setResults([]);
      setLoading(false);
      setOpen(false);
      return undefined;
    }
    let active = true;
    setLoading(true);
    setOpen(true);
    api.get(`/catalog/search?q=${encodeURIComponent(debounced)}&type=multi`, { cacheMs: 60000 })
      .then((data) => {
        if (!active) return;
        setResults((data.items || []).slice(0, 6));
      })
      .catch(() => {
        if (active) {
          setResults([]);
          setLoading(false);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debounced]);

  useEffect(() => {
    if (!open) return undefined;
    const handlePointer = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) setOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('touchstart', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('touchstart', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const submit = (event) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setOpen(false);
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
    onNavigate?.();
  };

  const hasQuery = debounced.length >= 2;
  const showPanel = open && hasQuery;

  return (
    <div
      ref={containerRef}
      className={`relative ${className}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <form onSubmit={submit} role="search">
        <label htmlFor={inputId} className="sr-only">Search movies and TV series</label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
        <input
          id={inputId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => { if (results.length) setOpen(true); }}
          placeholder="Search movies, TV series..."
          autoComplete="off"
          aria-expanded={showPanel}
          aria-controls={`${inputId}-results`}
          className="input h-10 w-full pl-9 pr-9"
        />
        {query ? (
          <button
            type="button"
            onClick={() => { setQuery(''); setResults([]); setOpen(false); }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-500 transition hover:text-white"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </form>

      {hasQuery ? (
        <div
          id={`${inputId}-results`}
          aria-hidden={!showPanel}
          className={`card absolute left-0 right-0 top-full z-50 mt-2 max-h-[60vh] origin-top overflow-y-auto overscroll-contain p-1.5 transition-[opacity,transform,visibility] duration-200 ease-out ${
            showPanel
              ? 'visible translate-y-0 scale-100 opacity-100'
              : 'pointer-events-none invisible -translate-y-1.5 scale-[0.98] opacity-0'
          }`}
          style={{ maxHeight: 'min(60dvh, 420px)' }}
        >
          {loading ? (
            <div className="flex items-center gap-2 px-3 py-3 text-xs text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin text-brand-500" aria-hidden="true" />
              Searching...
            </div>
          ) : results.length === 0 ? (
            <p className="px-3 py-3 text-xs text-zinc-400">No matches found for &ldquo;{debounced}&rdquo;.</p>
          ) : (
            <ul className="space-y-0.5">
              {results.map((item) => (
                <li key={`${item.mediaType}-${item.id}`}>
                  <Link
                    to={titlePath(item)}
                    onMouseEnter={() => preloadRoute('/title')}
                    onFocus={() => preloadRoute('/title')}
                    onClick={() => { setOpen(false); onNavigate?.(); }}
                    className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-white/[0.06]"
                  >
                    <Artwork
                      path={item.posterPath}
                      size="w92"
                      sizes="40px"
                      title={item.title}
                      className="h-14 w-10 shrink-0 rounded object-cover"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-white">{item.title}</span>
                      <span className="block text-xs text-zinc-500">
                        {[item.year, item.mediaType === 'tv' ? 'TV Series' : 'Movie'].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
              <li className="border-t border-white/[0.06] pt-1">
                <button
                  type="button"
                  onClick={submit}
                  className="w-full rounded-lg px-3 py-2 text-left text-xs font-semibold text-brand-400 transition-colors hover:bg-white/[0.05] hover:text-brand-500"
                >
                  View all results for &ldquo;{debounced}&rdquo;
                </button>
              </li>
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
