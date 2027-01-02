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
import Reveal from '../components/Reveal.jsx';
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
      <div className="container-page pt-7 sm:pt-9">
        <Reveal className="card relative overflow-hidden p-5 sm:p-7" y={16}>
          <div
            className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-brand/[0.12] blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-28 left-1/3 h-56 w-56 rounded-full bg-ember-500/10 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-brand-200/40 bg-gradient-to-br from-brand-200 via-brand-500 to-brand-600 text-2xl font-black text-ink-950 shadow-glow sm:h-[4.5rem] sm:w-[4.5rem]">
                {initials || <User className="h-7 w-7" aria-hidden="true" />}
              </div>
              <div className="min-w-0">
                <p className="eyebrow">Member profile</p>
                <h1 className="mt-1.5 text-balance font-display text-[2.4rem] leading-[0.92] tracking-[0.02em] text-white sm:text-5xl">
                  {user.name}
                </h1>
                <p className="mt-1 truncate text-sm text-zinc-500">{user.email}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="rounded-full border border-brand/25 bg-brand/[0.08] px-2.5 py-1 font-semibold capitalize text-brand-200">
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
        </Reveal>
      </div>

      {continueApi.data?.items?.length ? (
        <ContinueWatching items={continueApi.data.items} onRemove={removeContinue} />
      ) : null}

      <div className="container-page mt-6 sm:mt-8">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-6">
          <div className="min-w-0 space-y-5">
            <Reveal as="section" className="card p-4 sm:p-5" aria-label="Account details" y={16}>
              <div className="flex items-center gap-2.5">
                <span className="icon-tile h-9 w-9 rounded-xl">
                  <User className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="text-base font-bold text-white">Account details</h2>
              </div>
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
                {nameError ? <p className="text-xs text-ember-300" role="alert">{nameError}</p> : null}
                {nameMessage ? (
                  <p className="alert-success" role="status">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {nameMessage}
                  </p>
                ) : null}
                <button type="submit" className="btn-primary w-full sm:w-auto" disabled={nameBusy}>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  {nameBusy ? 'Saving...' : 'Save profile'}
                </button>
              </form>
            </Reveal>

            <Reveal as="section" className="card p-4 sm:p-5" aria-label="Change password" delay={70} y={16}>
              <div className="flex items-center gap-2.5">
                <span className="icon-tile h-9 w-9 rounded-xl">
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="text-base font-bold text-white">Change password</h2>
              </div>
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
                {passwordError ? <p className="text-xs text-ember-300" role="alert">{passwordError}</p> : null}
                {passwordMessage ? (
                  <p className="alert-success" role="status">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {passwordMessage}
                  </p>
                ) : null}
                <button type="submit" className="btn-primary w-full sm:w-auto" disabled={passwordBusy}>
                  {passwordBusy ? 'Updating...' : 'Update password'}
                </button>
              </form>
              <button
                type="button"
                className="btn-ghost mt-4 min-h-10 px-0 text-xs text-zinc-400 hover:bg-transparent hover:text-ember-300"
                onClick={handleLogoutAll}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out of all sessions
              </button>
            </Reveal>
          </div>

          <div className="min-w-0">
            <Reveal as="section" className="card p-4 sm:p-5" aria-label="Watch history" delay={90} y={16}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="icon-tile h-9 w-9 rounded-xl">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h2 className="text-base font-bold text-white">Watch history</h2>
                </div>
                <button
                  type="button"
                  className="btn-ghost min-h-10 px-3 py-1.5 text-xs"
                  onClick={() => { historyApi.reload(); continueApi.reload(); }}
                >
                  Refresh
                </button>
              </div>

              {activityError ? (
                <p className="alert-error mt-3 text-xs" role="alert">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
                        <li
                          key={key}
                          className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/[0.06] bg-ink-900/60 p-2.5 transition-colors hover:border-brand/25 hover:bg-ink-850"
                        >
                          <Artwork
                            path={item.posterPath}
                            size="w92"
                            sizes="44px"
                            title={item.title}
                            className="h-[68px] w-[46px] shrink-0 rounded-lg object-cover ring-1 ring-white/[0.06]"
                          />
                          <div className="min-w-0 flex-1">
                            <Link
                              to={`/title/${item.mediaType}/${item.tmdbId}`}
                              className="line-clamp-1 text-sm font-semibold text-white transition-colors hover:text-brand-300"
                            >
                              {item.title}
                            </Link>
                            <p className="mt-0.5 text-[11px] text-zinc-500">
                              {[episodeLabel(item) || (item.mediaType === 'tv' ? 'TV Series' : 'Movie'), formatDateTime(item.watchedAt)].filter(Boolean).join(' · ')}
                            </p>
                            {item.completed ? (
                              <span className="mt-1 inline-block rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                                Completed
                              </span>
                            ) : null}
                          </div>
                          <div className="flex w-full items-center justify-end gap-1 border-t border-white/[0.06] pt-1.5 sm:w-auto sm:border-0 sm:pt-0">
                            <Link
                              to={target}
                              className="btn-ghost min-h-10 px-3 text-xs font-semibold text-brand-300 sm:min-h-10 sm:px-3"
                              aria-label={`Play ${item.title}`}
                            >
                              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                              <span className="sm:hidden">Play</span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => removeHistory(item)}
                              className="btn-ghost min-h-10 px-3 text-xs font-semibold text-zinc-500 hover:text-ember-300 sm:min-h-10 sm:px-3"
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
            </Reveal>
          </div>
        </div>
      </div>
    </div>
  );
}
