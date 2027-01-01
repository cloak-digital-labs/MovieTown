import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  KeyRound,
  LogOut,
  Play,
  Save,
  Shield,
  Trash2,
  User,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useApi } from '../lib/hooks.js';
import { useAuth } from '../lib/auth.jsx';
import { useSEO } from '../lib/seo.js';
import { episodeLabel, formatDateTime } from '../lib/format.js';
import { preloadRoute } from '../lib/preload.js';
import Artwork from '../components/Artwork.jsx';
import ContinueWatching from '../components/ContinueWatching.jsx';
import { Spinner } from '../components/Skeleton.jsx';

export default function Profile() {
  useSEO({
    title: 'Profile',
    description: 'Manage your MovieTown account, watchlist and viewing history.',
    robots: 'noindex,follow',
    canonical: '/profile',
  });
  const { user, logout, logoutAll, updateProfile } = useAuth();
  const navigate = useNavigate();
  const historyApi = useApi('/user/history?limit=50', { enabled: Boolean(user) });
  const continueApi = useApi('/user/continue', { enabled: Boolean(user) });

  const [name, setName] = useState(user?.name || '');
  const [nameBusy, setNameBusy] = useState(false);
  const [nameMessage, setNameMessage] = useState('');
  const [nameError, setNameError] = useState('');

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [activityError, setActivityError] = useState('');

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  if (!user) return <Spinner label="Loading profile..." />;

  const saveName = async (event) => {
    event.preventDefault();
    setNameMessage('');
    setNameError('');
    if (name.trim().length < 2) {
      setNameError('Name must be at least 2 characters.');
      return;
    }
    setNameBusy(true);
    try {
      await updateProfile({ name: name.trim() });
      setNameMessage('Profile updated.');
    } catch (error) {
      setNameError(error.message);
    } finally {
      setNameBusy(false);
    }
  };

  const savePassword = async (event) => {
    event.preventDefault();
    setPasswordMessage('');
    setPasswordError('');
    if (passwords.newPassword.length < 10) {
      setPasswordError('New password must be at least 10 characters.');
      return;
    }
    if (passwords.newPassword !== passwords.confirm) {
      setPasswordError('New passwords do not match.');
      return;
    }
    setPasswordBusy(true);
    try {
      await api.post('/auth/password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
      setPasswordMessage('Password changed. Other sessions were signed out.');
    } catch (error) {
      setPasswordError(error.message);
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const handleLogoutAll = async () => {
    if (!window.confirm('Sign out of all sessions, including this one?')) return;
    await logoutAll();
    navigate('/');
  };

  const removeHistory = async (item) => {
    setActivityError('');
    const query = item.mediaType === 'tv'
      ? `?season=${item.seasonNumber || 0}&episode=${item.episodeNumber || 0}`
      : '';
    try {
      await api.delete(`/user/history/${item.mediaType}/${item.tmdbId}${query}`);
      historyApi.reload();
      continueApi.reload();
    } catch (error) {
      setActivityError(error.message);
    }
  };

  const removeContinue = async (item) => {
    setActivityError('');
    const query = item.mediaType === 'tv'
      ? `?season=${item.seasonNumber || 0}&episode=${item.episodeNumber || 0}`
      : '';
    try {
      await api.delete(`/user/history/${item.mediaType}/${item.tmdbId}${query}`);
      continueApi.reload();
    } catch (error) {
      setActivityError(error.message);
    }
  };

  const initials = user.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="pb-12">
      <div className="container-page pt-6 sm:pt-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-xl font-black text-white shadow-glow sm:h-16 sm:w-16 sm:text-2xl">
              {initials || <User className="h-7 w-7" aria-hidden="true" />}
            </div>
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-black tracking-tight text-white sm:text-3xl">{user.name}</h1>
              <p className="mt-0.5 truncate text-sm text-zinc-500">{user.email}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-semibold capitalize text-zinc-300">
                  {user.role} account
                </span>
                <span className="text-zinc-600">Joined {formatDateTime(user.createdAt)}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {user.role === 'admin' ? (
              <Link
                to="/admin"
                onMouseEnter={() => preloadRoute('/admin')}
                onFocus={() => preloadRoute('/admin')}
                className="btn-secondary"
              >
                <Shield className="h-4 w-4" aria-hidden="true" />
                Admin dashboard
              </Link>
            ) : null}
            <button type="button" className="btn-secondary" onClick={handleLogout}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </div>

      {continueApi.data?.items?.length ? (
        <ContinueWatching items={continueApi.data.items} onRemove={removeContinue} />
      ) : null}

      <div className="container-page mt-6 sm:mt-8">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-6">
          <div className="min-w-0 space-y-5">
            <section className="card p-4 sm:p-5" aria-label="Account details">
              <h2 className="text-base font-bold text-white">Account details</h2>
              <form onSubmit={saveName} className="mt-4 space-y-3">
                <div>
                  <label htmlFor="profile-name" className="label">Display name</label>
                  <input
                    id="profile-name"
                    className="input"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={80}
                    minLength={2}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="profile-email" className="label">Email</label>
                  <input id="profile-email" className="input cursor-not-allowed opacity-60" value={user.email} readOnly disabled />
                </div>
                {nameError ? <p className="text-xs text-brand-400" role="alert">{nameError}</p> : null}
                {nameMessage ? (
                  <p className="inline-flex items-center gap-1.5 text-xs text-emerald-400" role="status">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {nameMessage}
                  </p>
                ) : null}
                <button type="submit" className="btn-primary w-full sm:w-auto" disabled={nameBusy}>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  {nameBusy ? 'Saving...' : 'Save profile'}
                </button>
              </form>
            </section>

            <section className="card p-4 sm:p-5" aria-label="Change password">
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <KeyRound className="h-4 w-4 text-brand-500" aria-hidden="true" />
                Change password
              </h2>
              <form onSubmit={savePassword} className="mt-4 space-y-3">
                <div>
                  <label htmlFor="current-password" className="label">Current password</label>
                  <input
                    id="current-password"
                    type="password"
                    className="input"
                    autoComplete="current-password"
                    required
                    value={passwords.currentPassword}
                    onChange={(event) => setPasswords((value) => ({ ...value, currentPassword: event.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="new-password" className="label">New password</label>
                  <input
                    id="new-password"
                    type="password"
                    className="input"
                    autoComplete="new-password"
                    minLength={10}
                    maxLength={128}
                    required
                    value={passwords.newPassword}
                    onChange={(event) => setPasswords((value) => ({ ...value, newPassword: event.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="confirm-new-password" className="label">Confirm new password</label>
                  <input
                    id="confirm-new-password"
                    type="password"
                    className="input"
                    autoComplete="new-password"
                    minLength={10}
                    maxLength={128}
                    required
                    value={passwords.confirm}
                    onChange={(event) => setPasswords((value) => ({ ...value, confirm: event.target.value }))}
                  />
                </div>
                {passwordError ? <p className="text-xs text-brand-400" role="alert">{passwordError}</p> : null}
                {passwordMessage ? (
                  <p className="inline-flex items-center gap-1.5 text-xs text-emerald-400" role="status">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {passwordMessage}
                  </p>
                ) : null}
                <button type="submit" className="btn-primary w-full sm:w-auto" disabled={passwordBusy}>
                  {passwordBusy ? 'Updating...' : 'Update password'}
                </button>
              </form>
              <button type="button" className="btn-ghost mt-4 px-0 text-xs text-zinc-400 hover:bg-transparent hover:text-brand-400" onClick={handleLogoutAll}>
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out of all sessions
              </button>
            </section>
          </div>

          <div className="min-w-0">
            <section className="card p-4 sm:p-5" aria-label="Watch history">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-base font-bold text-white">
                  <Clock className="h-4 w-4 text-brand-500" aria-hidden="true" />
                  Watch history
                </h2>
                <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => { historyApi.reload(); continueApi.reload(); }}>
                  Refresh
                </button>
              </div>

              {activityError ? (
                <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-brand-400" role="alert">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  {activityError}
                </p>
              ) : null}

              <div className="scrollbar-hide mt-4 max-h-[620px] overflow-y-auto pr-1">
                {historyApi.loading && !historyApi.data ? (
                  <Spinner label="Loading history..." />
                ) : historyApi.error ? (
                  <p className="py-6 text-sm text-zinc-400">{historyApi.error.message}</p>
                ) : !historyApi.data?.items?.length ? (
                  <div className="py-10 text-center">
                    <p className="text-sm text-zinc-400">Nothing watched yet.</p>
                    <Link to="/movies" className="btn-secondary mt-4">Browse movies</Link>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {historyApi.data.items.map((item) => {
                      const key = `${item.mediaType}-${item.tmdbId}-${item.seasonNumber || 0}-${item.episodeNumber || 0}`;
                      const target = item.mediaType === 'tv'
                        ? `/watch/tv/${item.tmdbId}?season=${item.seasonNumber || 1}&episode=${item.episodeNumber || 1}`
                        : `/watch/movie/${item.tmdbId}`;
                      return (
                        <li key={key} className="flex flex-wrap items-center gap-2.5 rounded-xl border border-white/[0.06] bg-ink-900/60 p-2.5 transition-colors hover:border-white/[0.12]">
                          <Artwork path={item.posterPath} size="w92" sizes="44px" title={item.title} className="h-16 w-11 shrink-0 rounded-md object-cover" />
                          <div className="min-w-0 flex-1">
                            <Link to={`/title/${item.mediaType}/${item.tmdbId}`} className="line-clamp-1 text-sm font-semibold text-white transition-colors hover:text-brand-400">
                              {item.title}
                            </Link>
                            <p className="mt-0.5 text-[11px] text-zinc-500">
                              {[episodeLabel(item) || (item.mediaType === 'tv' ? 'TV Series' : 'Movie'), formatDateTime(item.watchedAt)].filter(Boolean).join(' · ')}
                            </p>
                            {item.completed ? <span className="mt-1 inline-block rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">Completed</span> : null}
                          </div>
                          <div className="flex w-full items-center justify-end gap-1 border-t border-white/[0.06] pt-1.5 sm:w-auto sm:border-0 sm:pt-0">
                            <Link
                              to={target}
                              className="btn-ghost min-h-10 px-3 text-xs font-semibold text-brand-400 sm:min-h-0 sm:px-2 sm:py-2"
                              aria-label={`Play ${item.title}`}
                            >
                              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                              <span className="sm:hidden">Play</span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => removeHistory(item)}
                              className="btn-ghost min-h-10 px-3 text-xs font-semibold text-zinc-500 hover:text-brand-400 sm:min-h-0 sm:px-2 sm:py-2"
                              aria-label={`Remove ${item.title} from history`}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                              <span className="sm:hidden">Remove</span>
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
