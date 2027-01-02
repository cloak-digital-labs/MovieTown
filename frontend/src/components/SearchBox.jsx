import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Loader2, Search, Star, X } from 'lucide-react';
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
  const [activeIndex, setActiveIndex] = useState(-1);
  const debounced = useDebouncedValue(query.trim(), 280);

  useEffect(() => {
    setOpen(false);
    setActiveIndex(-1);
  }, [location.pathname, location.search]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [debounced, results]);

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
  const activeOptionId = showPanel && activeIndex >= 0 && results[activeIndex]
    ? `${inputId}-option-${activeIndex}`
    : undefined;

  const closePanel = () => {
    setOpen(false);
    setActiveIndex(-1);
  };

  const goToResult = (item) => {
    if (!item) return;
    closePanel();
    navigate(titlePath(item));
    onNavigate?.();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      if (!hasQuery || results.length === 0) return;
      event.preventDefault();
      if (!showPanel) setOpen(true);
      setActiveIndex((previous) => (previous + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      if (!hasQuery || results.length === 0) return;
      event.preventDefault();
      if (!showPanel) setOpen(true);
      setActiveIndex((previous) => (previous <= 0 ? results.length - 1 : previous - 1));
    } else if (event.key === 'Enter') {
      if (showPanel && activeIndex >= 0 && results[activeIndex]) {
        event.preventDefault();
        goToResult(results[activeIndex]);
      }
    } else if (event.key === 'Escape' && showPanel) {
      event.preventDefault();
      closePanel();
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative ${className}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) closePanel();
      }}
    >
      <form onSubmit={submit} role="search">
        <label htmlFor={inputId} className="sr-only">Search movies and TV series</label>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
        <input
          id={inputId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => { if (results.length) setOpen(true); }}
          placeholder="Search movies, TV series..."
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-haspopup="listbox"
          aria-expanded={showPanel}
          aria-controls={`${inputId}-results`}
          aria-activedescendant={activeOptionId}
          className="input h-10 w-full rounded-full border-white/[0.08] bg-white/[0.04] pl-10 pr-10 text-sm shadow-none focus:border-brand-500/70 focus:bg-ink-950/90"
        />
        {query ? (
          <button
            type="button"
            onClick={() => { setQuery(''); setResults([]); closePanel(); }}
            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-white/[0.07] hover:text-white"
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
          className={`absolute left-0 right-0 top-full z-50 mt-2 max-h-[60vh] origin-top overflow-y-auto overscroll-contain rounded-2xl border border-white/10 bg-ink-900/95 p-1.5 shadow-lift backdrop-blur-xl transition-[opacity,transform,visibility] duration-200 ease-out ${
            showPanel
              ? 'visible translate-y-0 scale-100 opacity-100'
              : 'pointer-events-none invisible -translate-y-1.5 scale-[0.98] opacity-0'
          }`}
          style={{ maxHeight: 'min(60dvh, 420px)' }}
        >
          {loading ? (
            <div role="status" className="flex items-center gap-2 px-3 py-3 text-xs text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin text-brand-500" aria-hidden="true" />
              Searching...
            </div>
          ) : results.length === 0 ? (
            <p role="status" className="px-3 py-3 text-xs text-zinc-400">No matches found for &ldquo;{debounced}&rdquo;.</p>
          ) : (
            <div className="space-y-0.5">
              <ul role="listbox" aria-label="Search suggestions" className="space-y-0.5">
                {results.map((item, index) => (
                  <li key={`${item.mediaType}-${item.id}`} role="presentation">
                    <Link
                      id={`${inputId}-option-${index}`}
                      to={titlePath(item)}
                      role="option"
                      aria-selected={activeIndex === index}
                      tabIndex={-1}
                      onMouseEnter={() => { preloadRoute('/title'); setActiveIndex(index); }}
                      onFocus={() => preloadRoute('/title')}
                      onClick={() => { closePanel(); onNavigate?.(); }}
                      className={`group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors ${
                        activeIndex === index ? 'bg-white/[0.07]' : 'hover:bg-white/[0.06]'
                      }`}
                    >
                    <Artwork
                      path={item.posterPath}
                      size="w92"
                      sizes="40px"
                      title={item.title}
                      className="h-14 w-10 shrink-0 rounded-lg object-cover ring-1 ring-white/[0.06]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-white transition-colors group-hover:text-brand-200">{item.title}</span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500">
                        {item.year ? <span>{item.year}</span> : null}
                        {item.year ? <span className="h-1 w-1 rounded-full bg-zinc-700" aria-hidden="true" /> : null}
                        <span>{item.mediaType === 'tv' ? 'TV Series' : 'Movie'}</span>
                        {Number.isFinite(item.rating) && item.rating > 0 ? (
                          <>
                            <span className="h-1 w-1 rounded-full bg-zinc-700" aria-hidden="true" />
                            <span className="inline-flex items-center gap-0.5 text-brand-300">
                              <Star className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                              {item.rating.toFixed(1)}
                            </span>
                          </>
                        ) : null}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
              </ul>
              <div className="border-t border-white/[0.06] pt-1">
                <button
                  type="button"
                  onClick={submit}
                  onMouseEnter={() => setActiveIndex(-1)}
                  className="w-full rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-brand-300 transition-colors hover:bg-white/[0.05] hover:text-brand-200"
                >
                  View all results for &ldquo;{debounced}&rdquo;
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
