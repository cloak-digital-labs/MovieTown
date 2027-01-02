import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Info, Loader2, Play, RefreshCw } from 'lucide-react';
import Artwork from '../../components/Artwork.jsx';
import { isProviderAvailable, prioritizeDefaultProvider, resolveProvider } from './playerService.js';
import ServerSelector from './ServerSelector.jsx';

export default function Player({
  mediaType,
  tmdbId,
  title,
  season = null,
  episode = null,
  videoKey = null,
  backdropPath = null,
  providers = [],
  providersLoading = false,
  providersError = '',
  onStart,
}) {
  const available = useMemo(
    () => prioritizeDefaultProvider(
      providers.filter((provider) => isProviderAvailable(provider, { mediaType, season, episode, videoKey })),
    ),
    [providers, mediaType, season, episode, videoKey],
  );

  const [selectedId, setSelectedId] = useState(null);
  const [started, setStarted] = useState(false);
  const [resolved, setResolved] = useState(null);
  const [loading, setLoading] = useState(false);
  const [frameLoading, setFrameLoading] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef(0);
  const autoLoadedKey = useRef('');
  const playbackKey = `${mediaType}:${tmdbId}:${season ?? ''}:${episode ?? ''}`;

  useEffect(() => {
    if (!available.length) {
      setSelectedId(null);
      return;
    }
    if (!available.some((provider) => provider.id === selectedId)) {
      setSelectedId(available[0].id);
    }
  }, [available, selectedId]);

  // Reset playback state when the title/episode changes.
  useEffect(() => {
    requestId.current += 1;
    autoLoadedKey.current = '';
    setStarted(false);
    setResolved(null);
    setLoading(false);
    setFrameLoading(false);
    setError('');
  }, [mediaType, tmdbId, season, episode, playbackKey]);

  // Hide the loading veil even if a cross-origin iframe never fires load.
  useEffect(() => {
    if (!resolved) return undefined;
    const timer = setTimeout(() => setFrameLoading(false), 6000);
    return () => clearTimeout(timer);
  }, [resolved]);

  const selected = available.find((provider) => provider.id === selectedId) || available[0] || null;

  const loadProvider = useCallback(async (provider) => {
    if (!provider) return;
    const currentRequest = requestId.current + 1;
    requestId.current = currentRequest;
    setStarted(true);
    setLoading(true);
    setFrameLoading(false);
    setError('');
    setResolved(null);
    try {
      const data = await resolveProvider({
        providerId: provider.id,
        mediaType,
        tmdbId,
        season,
        episode,
        videoKey,
      });
      if (currentRequest !== requestId.current) return;
      if (!data?.playback?.url || !data.playback.url.startsWith('https://')) {
        throw new Error('The provider returned an invalid playback URL.');
      }
      setResolved(data);
      setFrameLoading(true);
      onStart?.({ provider: data.provider });
    } catch (requestError) {
      if (currentRequest !== requestId.current) return;
      setError(requestError.message || 'This provider is currently unavailable.');
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [mediaType, tmdbId, season, episode, videoKey, onStart]);

  // Load the preferred default provider (VidY when available, otherwise the
  // first available provider) once whenever a title or episode opens.
  useEffect(() => {
    if (!available.length || autoLoadedKey.current === playbackKey) return;
    autoLoadedKey.current = playbackKey;
    loadProvider(available[0]);
  }, [available, loadProvider, playbackKey]);

  const handleSelect = (providerId) => {
    if (providerId === selectedId && started && !error) return;
    setSelectedId(providerId);
    const next = available.find((provider) => provider.id === providerId);
    if (started) loadProvider(next);
    else {
      setResolved(null);
      setError('');
    }
  };

  if (providersLoading && providers.length === 0) {
    return (
      <div className="card flex aspect-video w-full flex-col items-center justify-center gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-brand-400" aria-hidden="true" />
        <span className="text-xs text-zinc-400" role="status">Loading playback providers...</span>
      </div>
    );
  }

  if ((providersError || !selected) && available.length === 0) {
    return (
      <div className="card flex aspect-video w-full flex-col items-center justify-center px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-ember-500/30 bg-ember-500/10 text-ember-400">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-white">Playback unavailable</h2>
        <p className="mt-2 max-w-md text-sm leading-6 text-zinc-400">
          {providersError || 'No verified playback provider is enabled for this title right now.'}
        </p>
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="icon-tile h-9 w-9 rounded-xl">
            <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-white sm:text-base">Watch</h2>
            <p className="mt-0.5 truncate text-[11px] text-zinc-500 sm:text-xs">
              {title}
              {mediaType === 'tv' && season && episode ? ` · Season ${season}, Episode ${episode}` : ''}
            </p>
          </div>
        </div>
        <span className="hidden shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400 sm:inline-flex">
          Player
        </span>
      </div>

      <div className="relative aspect-video w-full overflow-hidden bg-black">
        {!started ? (
          <>
            <Artwork
              path={backdropPath}
              size="w1280"
              title={title}
              className="absolute inset-0 h-full w-full object-cover opacity-40"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/35" aria-hidden="true" />
            <div className="relative z-10 flex h-full flex-col items-center justify-center px-4 text-center sm:px-6">
              <button
                type="button"
                onClick={() => loadProvider(selected)}
                className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-brand-200/50 bg-gradient-to-br from-brand-200 via-brand-500 to-brand-600 text-ink-950 shadow-glow transition-transform hover:brightness-110 active:scale-95 motion-safe:hover:scale-105 sm:h-[4.5rem] sm:w-[4.5rem]"
                aria-label={`Play on ${selected.name}`}
              >
                <span
                  className="pointer-events-none absolute inset-0 -z-10 rounded-full bg-brand/40 motion-safe:animate-pulse-ring"
                  aria-hidden="true"
                />
                <Play className="ml-0.5 h-6 w-6 fill-current sm:ml-1 sm:h-8 sm:w-8" aria-hidden="true" />
              </button>
              <p className="mt-3 text-sm font-semibold text-white sm:mt-5 sm:text-base">Play on {selected.name}</p>
              <p className="mt-1 line-clamp-2 max-w-md text-[11px] leading-4 text-zinc-400 sm:text-xs sm:leading-5">
                {selected.description}
              </p>
              <p className="mt-2 rounded-full border border-white/10 bg-black/30 px-3 py-1 text-[10px] leading-4 text-zinc-500 backdrop-blur-sm sm:text-[11px]">
                The iframe only loads after you press play.
              </p>
            </div>
          </>
        ) : null}

        {started && loading ? (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-ink-950/90 text-sm text-zinc-300">
            <Loader2 className="h-7 w-7 animate-spin text-brand-400" aria-hidden="true" />
            Preparing {selected?.name}...
          </div>
        ) : null}

        {started && !loading && error ? (
          <div className="absolute inset-0 z-20 flex flex-col overflow-y-auto bg-ink-950/95 px-4 py-2 text-center sm:px-6" role="alert">
            <div className="my-auto">
              <div className="mx-auto mb-2 hidden h-12 w-12 items-center justify-center rounded-2xl border border-ember-500/30 bg-ember-500/10 text-ember-400 sm:mb-4 sm:flex">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="flex items-center justify-center gap-1.5 text-sm font-bold text-white sm:text-base">
                <AlertTriangle className="h-4 w-4 shrink-0 text-ember-400 sm:hidden" aria-hidden="true" />
                This server is unavailable
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-5 text-zinc-400 sm:mt-2 sm:text-sm">{error}</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2 sm:mt-5">
                <button type="button" className="btn-primary px-3.5 py-2 text-xs sm:px-4 sm:py-2.5 sm:text-sm" onClick={() => loadProvider(selected)}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Retry
                </button>
              </div>
              <p className="mt-2 text-[11px] text-zinc-500 sm:mt-3 sm:text-xs">Or choose a different server below.</p>
            </div>
          </div>
        ) : null}

        {started && !error && resolved ? (
          <>
            <iframe
              key={resolved.playback.url}
              src={resolved.playback.url}
              title={`${title} — ${resolved.provider.name} player`}
              className="absolute inset-0 h-full w-full border-0 bg-black"
              sandbox={resolved.playback.iframe.sandbox || undefined}
              allow={resolved.playback.iframe.allow}
              referrerPolicy={resolved.playback.iframe.referrerPolicy}
              allowFullScreen
              loading="eager"
              onLoad={() => setFrameLoading(false)}
              onError={() => setError('The player could not be loaded. Try another server.')}
            />
            {frameLoading ? (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/70">
                <Loader2 className="h-7 w-7 animate-spin text-brand-400" aria-hidden="true" />
              </div>
            ) : null}
          </>
        ) : null}
      </div>

      <div className="border-t border-white/[0.06] p-4 sm:p-5">
        <ServerSelector
          providers={available}
          selectedId={selected?.id}
          onSelect={handleSelect}
          disabled={loading}
        />
      </div>

      <div className="flex items-start gap-2 border-t border-white/[0.06] px-4 py-3 text-[11px] leading-5 text-zinc-500 sm:px-5">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <p>
          Playback is provided by independent third-party services. MovieTown does not host, download, or proxy video streams, and never redirects between providers automatically.
        </p>
      </div>
    </div>
  );
}
