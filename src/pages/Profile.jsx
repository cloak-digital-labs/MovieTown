import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Bookmark, Clock3, History, Loader2, LogOut, Settings, UserRound } from 'lucide-react';
import { api, formatDate, watchPath } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useI18n } from '../lib/i18n.jsx';
import { useSEO } from '../lib/seo.js';
import Avatar from '../components/Avatar.jsx';
import Artwork from '../components/Artwork.jsx';
import MovieCard from '../components/MovieCard.jsx';
import { PageSkeleton } from '../components/Skeleton.jsx';

const tabs = [['watchlist', 'myWatchlist', Bookmark], ['continue', 'continueWatching', Clock3], ['history', 'watchHistory', History], ['recently', 'recentlyViewed', History], ['settings', 'editProfile', Settings]];
function Empty({ icon: Icon, title, text }) { return <div className="rounded-3xl border border-dashed border-white/10 bg-white/[.02] px-6 py-16 text-center"><Icon className="mx-auto mb-4 h-9 w-9 text-zinc-700" /><h3 className="text-lg font-semibold">{title}</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-zinc-500">{text}</p><Link to="/movies" className="btn-secondary mt-6">Explore movies</Link></div>; }
function HistoryList({ items, emptyText }) {
  if (!items.length) return <Empty icon={History} title="Nothing here yet" text={emptyText} />;
  return <div className="space-y-3">{items.map((item) => <Link key={item.id} to={watchPath(item)} className="group flex items-center gap-4 rounded-2xl border border-white/[.07] bg-panel/50 p-3 hover:border-white/20 hover:bg-white/[.05]"><Artwork src={item.posterPath} title={item.title} className="h-20 w-28 shrink-0 rounded-xl object-cover sm:h-24 sm:w-36" /><div className="min-w-0 flex-1"><p className="text-[10px] font-bold uppercase tracking-widest text-brand-400">{item.mediaType === 'tv' ? 'TV Show' : 'Movie'}</p><h3 className="mt-1 truncate font-semibold group-hover:text-brand-400">{item.title}</h3><p className="mt-2 text-xs text-zinc-500">{formatDate(item.viewedAt || item.updatedAt || item.createdAt)}</p></div><span className="hidden text-xs text-zinc-600 sm:block">View →</span></Link>)}</div>;
}

export default function Profile() {
  const { user, loading: authLoading, setUser, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [tab, setTab] = useState('watchlist');
  const [data, setData] = useState({ watchlist: [], continue: [], history: [], genres: [] });
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState({ name: '', avatarUrl: '', favoriteGenres: [] });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useSEO('Your profile');
  useEffect(() => {
    if (!user) return;
    setProfile({ name: user.name, avatarUrl: user.avatarUrl || '', favoriteGenres: user.favoriteGenres || [] });
    setLoading(true);
    Promise.all([api('/api/user/watchlist'), api('/api/user/continue'), api('/api/user/history'), api('/api/catalog/genres')]).then(([watchlist, continueData, history, genres]) => setData({ watchlist: watchlist.items, continue: continueData.items, history: history.items, genres: genres.genres })).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [user?.id]);
  if (authLoading) return <PageSkeleton />;
  if (!user) return <Navigate to="/login" state={{ from: '/profile' }} replace />;
  const saveProfile = async (event) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try { const result = await api('/api/auth/profile', { method: 'PATCH', body: { name: profile.name, avatarUrl: profile.avatarUrl || null, favoriteGenres: profile.favoriteGenres } }); setUser(result.user); setMessage('Profile changes saved.'); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const changePassword = async (event) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try { await api('/api/auth/change-password', { method: 'POST', body: passwords }); setMessage('Password updated. Other sessions were signed out.'); setPasswords({ currentPassword: '', newPassword: '' }); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const toggleGenre = (id) => setProfile((current) => ({ ...current, favoriteGenres: current.favoriteGenres.includes(id) ? current.favoriteGenres.filter((genre) => genre !== id) : [...current.favoriteGenres, id] }));
  const signOut = async () => { await logout(); navigate('/'); };
  const visibleItems = tab === 'watchlist' ? data.watchlist : tab === 'continue' ? data.continue : tab === 'history' ? data.history : data.history.slice(0, 12);
  return <div className="mx-auto max-w-7xl px-5 pb-12 pt-28 sm:px-8">
    <section className="relative overflow-hidden rounded-3xl border border-white/[.08] bg-gradient-to-br from-brand-950/50 via-panel to-panel p-6 sm:p-8"><div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand-600/20 blur-3xl" /><div className="relative flex flex-col gap-6 sm:flex-row sm:items-center"><Avatar user={user} size="lg" /><div className="flex-1"><div className="flex flex-wrap items-center gap-3"><h1 className="text-3xl font-black tracking-tight">{user.name}</h1><span className="rounded-full border border-brand-500/30 bg-brand-600/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-400">{user.role.replace('_', ' ')}</span></div><p className="mt-2 text-sm text-zinc-500">{user.email} · Member since {formatDate(user.createdAt)}</p></div><button onClick={signOut} className="btn-secondary self-start"><LogOut className="h-4 w-4" />{t('signOut')}</button></div></section>
    <div className="no-scrollbar mt-8 flex gap-2 overflow-x-auto border-b border-white/[.07] pb-3">{tabs.map(([id, label, Icon]) => <button key={id} onClick={() => setTab(id)} className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium ${tab === id ? 'bg-brand-600 text-white shadow-glow' : 'text-zinc-400 hover:bg-white/[.06] hover:text-white'}`}><Icon className="h-4 w-4" />{t(label)}</button>)}</div>
    {error && <div className="mt-5 rounded-xl border border-red-900/50 bg-red-950/20 p-4 text-sm text-red-200">{error}</div>}{message && <div className="mt-5 rounded-xl border border-emerald-900/50 bg-emerald-950/20 p-4 text-sm text-emerald-200">{message}</div>}
    <div className="mt-8">{loading ? <PageSkeleton /> : tab === 'settings' ? <div className="grid gap-6 lg:grid-cols-2"><form onSubmit={saveProfile} className="rounded-3xl border border-white/[.08] bg-panel/60 p-6"><div className="mb-6 flex items-center gap-3"><UserRound className="h-5 w-5 text-brand-400" /><h2 className="text-xl font-bold">{t('editProfile')}</h2></div><div className="space-y-5"><label className="block"><span className="label">{t('name')}</span><input required minLength="2" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className="input-dark" /></label><label className="block"><span className="label">Avatar URL <span className="normal-case text-zinc-600">(optional)</span></span><input type="url" value={profile.avatarUrl} onChange={(e) => setProfile({ ...profile, avatarUrl: e.target.value })} className="input-dark" placeholder="https://…" /></label><div><span className="label">{t('favoriteGenres')}</span><div className="flex flex-wrap gap-2">{data.genres.filter((genre) => genre.mediaType === 'movie').slice(0, 12).map((genre) => <button type="button" key={genre.id} onClick={() => toggleGenre(genre.id)} className={`rounded-full border px-3 py-1.5 text-xs ${profile.favoriteGenres.includes(genre.id) ? 'border-brand-500 bg-brand-600/20 text-brand-400' : 'border-white/10 text-zinc-400 hover:border-white/25'}`}>{genre.name}</button>)}</div></div><button disabled={busy} className="btn-primary">{busy && <Loader2 className="h-4 w-4 animate-spin" />}{t('saveChanges')}</button></div></form><form onSubmit={changePassword} className="rounded-3xl border border-white/[.08] bg-panel/60 p-6"><div className="mb-6 flex items-center gap-3"><Settings className="h-5 w-5 text-brand-400" /><h2 className="text-xl font-bold">{t('changePassword')}</h2></div><div className="space-y-5"><label className="block"><span className="label">{t('currentPassword')}</span><input required type="password" autoComplete="current-password" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} className="input-dark" /></label><label className="block"><span className="label">{t('newPassword')}</span><input required minLength="8" type="password" autoComplete="new-password" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} className="input-dark" placeholder="At least 8 characters" /></label><button disabled={busy} className="btn-primary">{busy && <Loader2 className="h-4 w-4 animate-spin" />}{t('changePassword')}</button></div></form></div> : tab === 'continue' ? data.continue.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.continue.map((item) => <Link key={item.id} to={watchPath(item)} className="group overflow-hidden rounded-2xl border border-white/[.07] bg-panel"><Artwork src={item.posterPath} title={item.title} className="aspect-video w-full object-cover transition group-hover:scale-105" /><div className="p-4"><h3 className="font-semibold group-hover:text-brand-400">{item.title}</h3><div className="mt-3 h-1 rounded-full bg-white/10"><div className="h-full rounded-full bg-brand-500" style={{ width: `${item.durationSeconds ? Math.min(100, item.positionSeconds / item.durationSeconds * 100) : 0}%` }} /></div><p className="mt-2 text-xs text-zinc-500">{Math.round(item.positionSeconds / 60)} min watched</p></div></Link>)}</div> : <Empty icon={Clock3} title="No active playback" text="Start a title and your progress will appear here." /> : tab === 'watchlist' ? data.watchlist.length ? <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">{data.watchlist.map((item) => <MovieCard key={item.id} item={{ ...item, id: item.tmdbId }} showWatchlist={false} />)}</div> : <Empty icon={Bookmark} title={t('noWatchlist')} text="Save movies and shows to find them quickly later." /> : <HistoryList items={visibleItems} emptyText={t('noHistory')} />}</div>
  </div>;
}
