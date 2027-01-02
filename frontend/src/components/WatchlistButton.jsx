import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bookmark, BookmarkCheck, Loader2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';

export default function WatchlistButton({ item, className = '' }) {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [inList, setInList] = useState(false);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user || !item) {
      setInList(false);
      return undefined;
    }
    let active = true;
    setChecking(true);
    api.get('/user/watchlist?limit=100')
      .then((data) => {
        if (!active) return;
        const found = (data.items || []).some((entry) => entry.tmdbId === item.id && entry.mediaType === item.mediaType);
        setInList(found);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [user, item?.id, item?.mediaType]);

  if (!item) return null;

  const toggle = async () => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (inList) {
        await api.delete(`/user/watchlist/${item.mediaType}/${item.id}`);
        setInList(false);
      } else {
        await api.post('/user/watchlist', {
          tmdbId: item.id,
          mediaType: item.mediaType,
          title: item.title,
          posterPath: item.posterPath ?? null,
        });
        setInList(true);
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to update watchlist.');
    } finally {
      setBusy(false);
    }
  };

  const disabled = authLoading || checking || busy;

  return (
    <span className={`inline-flex flex-col items-start gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={toggle}
        disabled={disabled}
        aria-pressed={inList}
        className={
          inList
            ? 'btn-secondary border-brand/50 bg-brand/10 text-brand-200 hover:border-brand/70 hover:bg-brand/15'
            : 'btn-secondary'
        }
      >
        {busy || checking ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : inList ? (
          <BookmarkCheck className="h-4 w-4 text-brand-300" aria-hidden="true" />
        ) : (
          <Bookmark className="h-4 w-4" aria-hidden="true" />
        )}
        {inList ? 'In Watchlist' : 'Add to Watchlist'}
      </button>
      {error ? <span className="max-w-full break-words text-xs text-ember-300" role="alert">{error}</span> : null}
    </span>
  );
}
