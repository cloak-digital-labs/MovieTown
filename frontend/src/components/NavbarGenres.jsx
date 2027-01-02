import { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ChevronRight, Film } from 'lucide-react';
import { api } from '../lib/api.js';
import NavbarDropdown from './NavbarDropdown.jsx';

function buildGenreLinks(data) {
  const seen = new Set();
  const items = [];

  const add = (list, mediaType) => {
    for (const genre of list || []) {
      if (!genre || !genre.name) continue;
      const nameKey = String(genre.name).toLowerCase();
      if (seen.has(nameKey)) continue;
      seen.add(nameKey);
      items.push({
        key: `${mediaType}-${genre.id}`,
        name: genre.name,
        mediaType,
        to: mediaType === 'tv' ? `/tv?genre=${genre.id}` : `/movies?genre=${genre.id}`,
      });
    }
  };

  add(data?.genres?.movie, 'movie');
  add(data?.genres?.tv, 'tv');
  return items;
}

export default function NavbarGenres({ navClass }) {
  const requestedRef = useRef(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const genres = useMemo(() => buildGenreLinks(data), [data]);

  const loadGenres = useCallback((force = false) => {
    if (requestedRef.current && !force) return;
    requestedRef.current = true;
    setLoading(true);
    setError(null);
    api.get('/catalog/genres', { cacheMs: 300000 })
      .then((result) => setData(result))
      .catch((requestError) => {
        requestedRef.current = false;
        setError(requestError);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <NavbarDropdown
      label="Genres"
      to="/genres"
      navClass={navClass}
      onOpen={loadGenres}
    >
      {({ closeMenu }) => (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand/25 bg-brand/10 text-brand-300">
                <Film className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-white">Browse by genre</p>
                <p className="text-[11px] text-zinc-500">All movie and TV genres</p>
              </div>
            </div>
            <Link
              to="/genres"
              onClick={closeMenu}
              className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-brand-200 transition-colors hover:border-brand/40 hover:text-white"
            >
              All genres
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {loading && !data ? (
            <div className="grid grid-cols-4 gap-1.5" aria-label="Loading genres">
              {Array.from({ length: 16 }).map((_, index) => (
                <div key={index} className="skeleton-shimmer h-10 rounded-xl bg-ink-800" />
              ))}
            </div>
          ) : error && !data ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ember-500/30 bg-ember-500/[0.07] px-3 py-3 text-xs text-zinc-300">
              <span className="inline-flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-ember-400" aria-hidden="true" />
                Unable to load genres.
              </span>
              <button
                type="button"
                className="btn-secondary min-h-9 px-3 py-1 text-[11px]"
                onClick={() => loadGenres(true)}
              >
                Try again
              </button>
            </div>
          ) : genres.length === 0 ? (
            <p className="px-1 py-2 text-xs text-zinc-500">No genres available right now.</p>
          ) : (
            <div className="grid grid-cols-4 gap-1.5">
              {genres.map((genre) => (
                <Link
                  key={genre.key}
                  to={genre.to}
                  onClick={closeMenu}
                  title={genre.name}
                  className="group flex min-h-10 min-w-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-zinc-300 transition-colors duration-200 hover:bg-white/[0.07] hover:text-white"
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      genre.mediaType === 'tv' ? 'bg-zinc-500 group-hover:bg-brand-300' : 'bg-brand-500/70 group-hover:bg-brand-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{genre.name}</span>
                  {genre.mediaType === 'tv' ? (
                    <span className="ml-auto shrink-0 rounded-md bg-white/[0.06] px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide text-zinc-500">
                      TV
                    </span>
                  ) : null}
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </NavbarDropdown>
  );
}
