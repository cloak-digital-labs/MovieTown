import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bookmark, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi } from '../lib/hooks.js';
import { useSEO } from '../lib/seo.js';
import { GridSkeleton } from '../components/Skeleton.jsx';
import MovieCard from '../components/MovieCard.jsx';

export default function Watchlist() {
  useSEO({
    title: 'My Watchlist',
    description: 'Your saved movies and TV series on MovieTown.',
    robots: 'noindex,follow',
    canonical: '/watchlist',
  });
  const { data, loading, error, reload } = useApi('/user/watchlist?limit=100');
  const [items, setItems] = useState([]);
  const [removing, setRemoving] = useState('');
  const [removeError, setRemoveError] = useState('');

  useEffect(() => {
    if (data?.items) setItems(data.items);
  }, [data]);

  const remove = async (item) => {
    const key = `${item.mediaType}-${item.tmdbId}`;
    setRemoving(key);
    setRemoveError('');
    try {
      await api.delete(`/user/watchlist/${item.mediaType}/${item.tmdbId}`);
      setItems((current) => current.filter((entry) => !(entry.mediaType === item.mediaType && entry.tmdbId === item.tmdbId)));
    } catch (requestError) {
      setRemoveError(requestError.message);
    } finally {
      setRemoving('');
    }
  };

  return (
    <div className="container-page pb-12 pt-6 sm:pt-8">
      <p className="text-xs font-semibold uppercase tracking-widest text-brand-400">Saved for later</p>
      <h1 className="mt-1 text-3xl font-black tracking-tight text-white sm:text-4xl">My Watchlist</h1>
      <p className="mt-1.5 text-sm text-zinc-500">
        {items.length ? `${items.length} saved title${items.length === 1 ? '' : 's'}` : 'Keep track of titles you want to watch.'}
      </p>

      {removeError ? (
        <p className="mt-4 inline-flex items-center gap-1.5 text-sm text-brand-400" role="alert">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          {removeError}
        </p>
      ) : null}

      <div className="mt-6 sm:mt-8">
        {loading && !data ? (
          <GridSkeleton count={12} />
        ) : error ? (
          <div className="card mx-auto max-w-md p-8 text-center">
            <AlertTriangle className="mx-auto mb-3 h-9 w-9 text-brand-500" aria-hidden="true" />
            <h2 className="text-lg font-bold text-white">Unable to load your watchlist</h2>
            <p className="mt-2 text-sm text-zinc-400">{error.message}</p>
            <button type="button" className="btn-primary mt-5" onClick={reload}>Try again</button>
          </div>
        ) : items.length === 0 ? (
          <div className="card p-10 text-center sm:p-12">
            <Bookmark className="mx-auto mb-3 h-9 w-9 text-zinc-600" aria-hidden="true" />
            <h2 className="text-lg font-bold text-white">Your watchlist is empty</h2>
            <p className="mt-2 text-sm text-zinc-500">Open any movie or TV series and press &ldquo;Add to Watchlist&rdquo;.</p>
            <Link to="/movies" className="btn-primary mt-5">Browse movies</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 md:gap-5 lg:grid-cols-5 xl:grid-cols-6">
            {items.map((item) => {
              const key = `${item.mediaType}-${item.tmdbId}`;
              const entry = {
                id: item.tmdbId,
                mediaType: item.mediaType,
                title: item.title,
                posterPath: item.posterPath,
                year: null,
              };
              return (
                <div key={key} className="min-w-0">
                  <MovieCard item={entry} />
                  <button
                    type="button"
                    onClick={() => remove(item)}
                    disabled={removing === key}
                    className="mt-1 inline-flex min-h-9 items-center gap-1 py-1.5 text-xs font-medium text-zinc-500 transition-colors hover:text-brand-400 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {removing === key ? 'Removing...' : 'Remove'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
