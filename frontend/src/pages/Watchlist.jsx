import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bookmark, RefreshCw, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi } from '../lib/hooks.js';
import { useSEO } from '../lib/seo.js';
import { GridSkeleton } from '../components/Skeleton.jsx';
import MovieCard from '../components/MovieCard.jsx';
import PageHeader from '../components/PageHeader.jsx';
import StatePanel from '../components/StatePanel.jsx';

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
    <div className="container-page pb-12 pt-7 sm:pt-9">
      <PageHeader
        eyebrow="Saved for later"
        icon={Bookmark}
        title="My Watchlist"
        description={items.length ? `${items.length} saved title${items.length === 1 ? '' : 's'} ready for your next movie night.` : 'Keep track of titles you want to watch.'}
      />

      {removeError ? (
        <div className="alert-error mt-5" role="alert">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{removeError}</span>
        </div>
      ) : null}

      <div className="mt-7 sm:mt-8">
        {loading && !data ? (
          <GridSkeleton count={12} />
        ) : error ? (
          <StatePanel tone="error" title="Unable to load your watchlist" description={error.message}>
            <button type="button" className="btn-primary" onClick={reload}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
          </StatePanel>
        ) : items.length === 0 ? (
          <StatePanel
            icon={Bookmark}
            title="Your watchlist is empty"
            description="Open any movie or TV series and press “Add to Watchlist”."
          >
            <Link to="/movies" className="btn-primary">Browse movies</Link>
            <Link to="/trending" className="btn-secondary">See what&apos;s trending</Link>
          </StatePanel>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 md:gap-5 lg:grid-cols-5 xl:grid-cols-6">
            {items.map((item, index) => {
              const key = `${item.mediaType}-${item.tmdbId}`;
              const entry = {
                id: item.tmdbId,
                mediaType: item.mediaType,
                title: item.title,
                posterPath: item.posterPath,
                year: null,
              };
              return (
                <div
                  key={key}
                  className="stagger-item min-w-0"
                  style={{ '--stagger-index': index % 12 }}
                >
                  <MovieCard item={entry} />
                  <button
                    type="button"
                    onClick={() => remove(item)}
                    disabled={removing === key}
                    className="mt-1.5 inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-semibold text-zinc-500 transition-colors hover:bg-ember-500/10 hover:text-ember-300 disabled:opacity-50"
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
