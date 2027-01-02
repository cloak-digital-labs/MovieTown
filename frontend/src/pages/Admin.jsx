import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Film,
  Loader2,
  RefreshCw,
  Shield,
  Users,
  XCircle,
} from 'lucide-react';
import { api, clearApiCache } from '../lib/api.js';
import { useApi } from '../lib/hooks.js';
import { useSEO } from '../lib/seo.js';
import { formatDateTime } from '../lib/format.js';
import { Spinner } from '../components/Skeleton.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Reveal from '../components/Reveal.jsx';

function StatCard({ icon: Icon, label, value }) {
  return (
    <div className="card relative flex items-center gap-4 overflow-hidden p-5">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-brand/20 bg-brand/10 text-brand-300">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">{label}</p>
        <p className="mt-1 font-display text-[2.1rem] leading-none tracking-wide text-white">{value ?? '—'}</p>
      </div>
    </div>
  );
}

function RoleBadge({ role }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
        role === 'admin'
          ? 'border-brand/25 bg-brand/10 text-brand-200'
          : 'border-white/10 bg-white/[0.06] text-zinc-400'
      }`}
    >
      {role}
    </span>
  );
}

export default function Admin() {
  useSEO({
    title: 'Admin Dashboard',
    description: 'MovieTown administration overview.',
    robots: 'noindex,follow',
    canonical: '/admin',
  });
  const statsApi = useApi('/admin/stats');
  const providersApi = useApi('/admin/providers');
  const usersApi = useApi('/admin/users?limit=50');
  const error = statsApi.error || providersApi.error || usersApi.error;
  const [savingProviderId, setSavingProviderId] = useState(null);
  const [providerError, setProviderError] = useState('');
  const [savingBypassUserId, setSavingBypassUserId] = useState(null);
  const [bypassError, setBypassError] = useState('');

  const toggleProvider = async (provider) => {
    setProviderError('');
    setSavingProviderId(provider.id);
    try {
      await api.patch(`/admin/providers/${encodeURIComponent(provider.id)}`, { enabled: !provider.enabled });
      clearApiCache();
      providersApi.reload();
    } catch (requestError) {
      setProviderError(requestError.message || 'Unable to update provider status.');
    } finally {
      setSavingProviderId(null);
    }
  };

  const toggleAdBypass = async (entry) => {
    setBypassError('');
    setSavingBypassUserId(entry.id);
    try {
      await api.patch(`/admin/users/${encodeURIComponent(entry.id)}/ad-bypass`, { adBypass: !entry.adBypass });
      clearApiCache();
      usersApi.reload();
    } catch (requestError) {
      setBypassError(requestError.message || 'Unable to update ad bypass setting.');
    } finally {
      setSavingBypassUserId(null);
    }
  };

  return (
    <div className="container-page pb-12 pt-7 sm:pt-9">
      <PageHeader
        eyebrow="Administration"
        icon={Shield}
        title="Admin Dashboard"
        description="Diagnostics, users, ad visibility and provider activation status."
        actions={(
          <button
            type="button"
            className="btn-secondary text-xs"
            onClick={() => { statsApi.reload(); providersApi.reload(); usersApi.reload(); }}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh data
          </button>
        )}
      />

      {error ? (
        <div className="alert-error mt-6" role="alert">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error.message}</span>
        </div>
      ) : null}

      <div className="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-3 sm:gap-4">
        <StatCard icon={Users} label="Registered users" value={statsApi.data?.totals?.users} />
        <StatCard icon={Film} label="Watchlist items" value={statsApi.data?.totals?.watchlistItems} />
        <StatCard icon={Clock} label="History entries" value={statsApi.data?.totals?.historyItems} />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 sm:mt-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-6">
        <div className="min-w-0 space-y-6">
          <Reveal as="section" className="card min-w-0 overflow-hidden" aria-label="Users" y={16}>
            <div className="border-b border-white/[0.06] p-4 sm:p-5">
              <h2 className="text-base font-bold text-white">Users</h2>
              <p className="mt-1 text-xs text-zinc-500">Passwords and session tokens are never exposed.</p>
            </div>
            {usersApi.loading && !usersApi.data ? (
              <Spinner label="Loading users..." />
            ) : !usersApi.data?.users?.length ? (
              <p className="p-6 text-sm text-zinc-500">No users found.</p>
            ) : (
              <>
                <div className="divide-y divide-white/[0.05] md:hidden">
                  {usersApi.data.users.map((entry) => (
                    <div key={entry.id} className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-zinc-100">{entry.name}</p>
                          <p className="truncate text-xs text-zinc-500">{entry.email}</p>
                        </div>
                        <span className="shrink-0">
                          <RoleBadge role={entry.role} />
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] text-zinc-500">Joined {formatDateTime(entry.createdAt)}</p>
                    </div>
                  ))}
                </div>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-white/[0.06] text-[11px] uppercase tracking-[0.14em] text-zinc-500">
                      <tr>
                        <th className="px-5 py-3 font-semibold">User</th>
                        <th className="px-5 py-3 font-semibold">Role</th>
                        <th className="px-5 py-3 font-semibold">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {usersApi.data.users.map((entry) => (
                        <tr key={entry.id} className="transition-colors hover:bg-white/[0.025]">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-zinc-100">{entry.name}</p>
                            <p className="text-xs text-zinc-500">{entry.email}</p>
                          </td>
                          <td className="px-5 py-3.5">
                            <RoleBadge role={entry.role} />
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5 text-xs text-zinc-500">{formatDateTime(entry.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Reveal>

          <Reveal as="section" className="card min-w-0 overflow-hidden" aria-label="Ad Settings" delay={60} y={16}>
            <div className="border-b border-white/[0.06] p-4 sm:p-5">
              <h2 className="text-base font-bold text-white">Ad Settings</h2>
              <p className="mt-1 text-xs text-zinc-500">Control ad visibility per user. Admin accounts never see ads.</p>
            </div>
            {bypassError ? (
              <div className="alert-error mx-4 mt-4 text-xs sm:mx-5" role="alert">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{bypassError}</span>
              </div>
            ) : null}
            {usersApi.loading && !usersApi.data ? (
              <Spinner label="Loading users..." />
            ) : !usersApi.data?.users?.length ? (
              <p className="p-6 text-sm text-zinc-500">No users found.</p>
            ) : (
              <>
                <div className="divide-y divide-white/[0.05] md:hidden">
                  {usersApi.data.users.map((entry) => {
                    const saving = savingBypassUserId === entry.id;
                    return (
                      <div key={entry.id} className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-zinc-100">{entry.name}</p>
                            <p className="truncate text-xs text-zinc-500">{entry.email}</p>
                            <p className="mt-1 text-[11px] capitalize text-zinc-500">
                              {entry.role}{entry.role === 'admin' ? ' · ads always off' : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            className={`min-h-10 shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                              entry.adBypass
                                ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
                                : 'border-white/10 bg-white/[0.06] text-zinc-400'
                            } ${saving ? 'opacity-60' : ''}`}
                            disabled={saving}
                            onClick={() => toggleAdBypass(entry)}
                            aria-label={`${entry.adBypass ? 'Disable' : 'Enable'} ad bypass for ${entry.name}`}
                            aria-pressed={entry.adBypass}
                          >
                            {saving ? 'Saving...' : (entry.adBypass ? 'Bypass On' : 'Bypass Off')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-white/[0.06] text-[11px] uppercase tracking-[0.14em] text-zinc-500">
                      <tr>
                        <th className="px-5 py-3 font-semibold">User</th>
                        <th className="px-5 py-3 font-semibold">Role</th>
                        <th className="px-5 py-3 font-semibold">Bypass Ads</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {usersApi.data.users.map((entry) => {
                        const saving = savingBypassUserId === entry.id;
                        return (
                          <tr key={entry.id} className="transition-colors hover:bg-white/[0.025]">
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-zinc-100">{entry.name}</p>
                              <p className="text-xs text-zinc-500">{entry.email}</p>
                            </td>
                            <td className="px-5 py-3.5">
                              <RoleBadge role={entry.role} />
                            </td>
                            <td className="px-5 py-3.5">
                              <button
                                type="button"
                                className={`inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                                  entry.adBypass
                                    ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/20'
                                    : 'border-white/10 bg-white/[0.06] text-zinc-400 hover:bg-white/[0.1]'
                                } ${saving ? 'opacity-60' : ''}`}
                                disabled={saving}
                                onClick={() => toggleAdBypass(entry)}
                                aria-label={`${entry.adBypass ? 'Disable' : 'Enable'} ad bypass for ${entry.name}`}
                                aria-pressed={entry.adBypass}
                              >
                                {saving ? <Loader2 className="mr-1.5 h-3 w-3 animate-spin" aria-hidden="true" /> : null}
                                {entry.adBypass ? 'Bypass On' : 'Bypass Off'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Reveal>
        </div>

        <div className="min-w-0 space-y-6">
          <Reveal as="section" className="card min-w-0 p-4 sm:p-5" aria-label="Player providers" delay={80} y={16}>
            <h2 className="text-base font-bold text-white">Player providers</h2>
            <p className="mt-1 text-xs text-zinc-500">Only enabled and verified providers are shown to users.</p>
            {providerError ? (
              <div className="alert-error mt-3 text-xs" role="alert">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{providerError}</span>
              </div>
            ) : null}
            {providersApi.loading && !providersApi.data ? (
              <Spinner label="Loading providers..." />
            ) : (
              <ul className="mt-4 space-y-2.5">
                {(providersApi.data?.providers || []).map((provider) => {
                  const saving = savingProviderId === provider.id;
                  return (
                    <li
                      key={provider.id}
                      className="rounded-2xl border border-white/[0.06] bg-ink-900/60 p-3.5 transition-colors hover:border-white/[0.12]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="min-w-0 break-words text-sm font-semibold text-zinc-100">{provider.name}</span>
                        <div className="ml-auto flex shrink-0 items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              provider.enabled
                                ? 'bg-emerald-500/10 text-emerald-400'
                                : 'bg-white/[0.06] text-zinc-500'
                            }`}
                          >
                            {provider.enabled
                              ? <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              : <XCircle className="h-3 w-3" aria-hidden="true" />}
                            {provider.enabled ? 'Enabled' : 'Disabled'}
                          </span>
                          <button
                            type="button"
                            className="btn-secondary min-h-9 px-3 py-1.5 text-[11px]"
                            disabled={saving}
                            onClick={() => toggleProvider(provider)}
                            aria-label={`${provider.enabled ? 'Disable' : 'Enable'} ${provider.name}`}
                          >
                            {saving ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : null}
                            {provider.enabled ? 'Disable' : 'Enable'}
                          </button>
                        </div>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-zinc-500">{provider.description}</p>
                      <p className="mt-1 text-[10px] uppercase tracking-wider text-zinc-600">
                        {provider.verified ? 'Verified integration' : 'Unverified'} · {provider.mediaTypes.join(', ')}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-4 text-[11px] leading-5 text-zinc-600">
              Admins can only toggle providers active or inactive. Providers and URLs are fixed server-side; no adding or editing is available.
            </p>
          </Reveal>

          <Reveal as="section" className="card min-w-0 p-4 sm:p-5" aria-label="Role assignment policy" delay={120} y={16}>
            <h2 className="text-base font-bold text-white">Role assignment</h2>
            <p className="mt-2 text-xs leading-5 text-zinc-500">
              Public registration always creates a normal user. Administrator privileges are assigned only through the controlled server-side CLI:
            </p>
            <pre className="mt-3 whitespace-pre-wrap break-words rounded-xl border border-white/[0.06] bg-ink-950 p-3 text-[11px] text-brand-200"><code>npm run admin:promote -- user@example.com --remote</code></pre>
            <Link to="/profile" className="btn-secondary mt-4 text-xs">Back to profile</Link>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
