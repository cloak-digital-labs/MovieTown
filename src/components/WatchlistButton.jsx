import { useEffect, useState } from 'react';
import { Bookmark, Check, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';

export default function WatchlistButton({ item, initialSaved = false, compact = false, onChange }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => setSaved(initialSaved), [initialSaved, item.tmdbId, item.id]);
  const toggle = async (event) => {
    event.preventDefault(); event.stopPropagation();
    if (!user) { navigate('/login', { state: { from: window.location.pathname } }); return; }
    setBusy(true); setError('');
    try {
      if (saved) {
        await api(`/api/user/watchlist/${item.tmdbId || item.id}/${item.mediaType}`, { method: 'DELETE' });
        setSaved(false);
      } else {
        await api('/api/user/watchlist', { method: 'POST', body: { tmdbId: item.tmdbId || item.id, mediaType: item.mediaType, title: item.title || item.name, posterPath: item.posterPath } });
        setSaved(true);
      }
      onChange?.(!saved);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <span className="relative inline-flex">
      <button type="button" onClick={toggle} disabled={busy} title={saved ? 'Remove from watchlist' : 'Add to watchlist'} aria-label={saved ? 'Remove from watchlist' : 'Add to watchlist'} className={`focus-ring inline-flex items-center justify-center rounded-full border backdrop-blur-md ${compact ? 'h-8 w-8' : 'h-11 w-11'} ${saved ? 'border-brand-500 bg-brand-600 text-white' : 'border-white/20 bg-black/50 text-white hover:border-brand-500 hover:text-brand-400'}`}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : saved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
      </button>
      {error && <span className="absolute right-0 top-12 z-30 w-44 rounded-lg bg-red-950 p-2 text-xs text-red-200 shadow-card">{error}</span>}
    </span>
  );
}
