import { lazy, Suspense, useCallback, useRef } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { api, titlePath } from '../lib/api.js';
import { useApi } from '../lib/hooks.js';
import { useAuth, useAdsEnabled } from '../lib/auth.jsx';
import { useSEO } from '../lib/seo.js';
import { formatRuntime, languageLabel } from '../lib/format.js';
import Artwork from '../components/Artwork.jsx';
import { BannerAd } from '../components/Ads.jsx';
import { Spinner } from '../components/Skeleton.jsx';

// Playback UI and episode picker are only needed on watch pages; keep them out of the
// initial route chunk and load them in parallel when this page opens.
const Player = lazy(() => import('../features/player/Player.jsx'));
import EpisodeSelector from '../features/player/EpisodeSelector.jsx';

function positiveInt(value, fallback) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : fallback;
}

export default function Watch() {
  const { mediaType, id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const adsEnabled = useAdsEnabled();
  const validMediaType = mediaType === 'movie' || mediaType === 'tv';
  const numericId = positiveInt(id, 0);
  const validId = Boolean(numericId);

  const detailsApi = useApi(
    validMediaType && validId ? `/catalog/${mediaType}/${numericId}` : '',
    { enabled: validMediaType && validId, cacheMs: 120000 },
  );
  const providersApi = useApi('/providers', { cacheMs: 60000 });
  const item = detailsApi.data?.item || null;
  const isTv = mediaType === 'tv';

  const canonicalPath = validMediaType && validId ? `/title/${mediaType}/${numericId}` : '/';
  useSEO({
    title: item ? `Watch ${item.title}${isTv && selectedSeason && selectedEpisode ? ` S${selectedSeason} E${selectedEpisode}` : ''}` : 'Watch',
    description: item?.overview
      ? `Watch ${item.title} on MovieTown. ${item.overview}`
      : 'Watch movies and TV series on MovieTown.',
    image: item ? undefined : undefined,
    canonical: canonicalPath,
    robots: 'noindex,follow',
  });

  const seasons = item?.seasons || [];
  const seriesSeasons = seasons.filter((season) => season.episodeCount > 0);
  const firstSeason = seriesSeasons.find((season) => season.seasonNumber > 0) || seriesSeasons[0] || seasons[0];
  // Always guarantee numeric season/episode; null means "use provider default"
  const rawSeason = searchParams.get('season');
  const rawEpisode = searchParams.get('episode');
  const selectedSeason = isTv ? (rawSeason !== null ? positiveInt(rawSeason, firstSeason?.seasonNumber || 1) : null) : null;
  const selectedEpisode = isTv ? (rawEpisode !== null ? positiveInt(rawEpisode, 1) : null) : null;

  const lastRecordedRef = useRef('');
  const handleStart = useCallback(() => {
    if (!user || !item) return;
    const recordKey = `${mediaType}-${item.id}-${isTv ? `${selectedSeason}-${selectedEpisode}` : 'movie'}`;
    if (lastRecordedRef.current === recordKey) return;
    lastRecordedRef.current = recordKey;
    const body = {
      tmdbId: item.id,
      mediaType,
      title: item.title,
      posterPath: item.posterPath ?? null,
    };
    if (isTv) {
      body.seasonNumber = selectedSeason;
      body.episodeNumber = selectedEpisode;
    }
    api.post('/user/history', body).catch(() => {
      // History tracking must never block playback.
    });
  }, [user, item, mediaType, isTv, selectedSeason, selectedEpisode]);

  const selectEpisode = (seasonNumber, episodeNumber) => {
    setSearchParams({ season: String(seasonNumber), episode: String(episodeNumber) });
  };

  if (!validMediaType || !validId) {
    return (
      <div className="container-page pb-16 pt-6 text-center sm:pt-8">
        <h1 className="text-2xl font-bold text-white">Invalid playback request</h1>
        <Link to="/" className="btn-primary mt-6">Back to home</Link>
      </div>
    );
  }

  if (detailsApi.loading && !item) {
    return (
      <div className="container-page pb-16 pt-6 sm:pt-8">
        <div className="skeleton-shimmer h-5 w-32 rounded bg-ink-800" />
        <div className="skeleton-shimmer mt-4 h-9 w-2/3 max-w-lg rounded bg-ink-800" />
        <div className="skeleton-shimmer mt-6 aspect-video w-full rounded-2xl bg-ink-800" />
      </div>
    );
  }

  if (detailsApi.error && !item) {
    return (
      <div className="container-page flex min-h-[55vh] items-center justify-center py-16 text-center">
        <div className="max-w-md">
          <AlertTriangle className="mx-auto mb-4 h-10 w-10 text-brand-500" aria-hidden="true" />
          <h1 className="text-2xl font-bold text-white">Unable to load this title</h1>
          <p className="mt-2 text-sm text-zinc-400">{detailsApi.error.message}</p>
          <div className="mt-6 flex justify-center gap-3">
            <button type="button" className="btn-primary" onClick={detailsApi.reload}>Try again</button>
            <Link to="/" className="btn-secondary">Back to home</Link>
          </div>
        </div>
      </div>
    );
  }

  if (!item) return <Spinner label="Loading title..." />;

  return (
    <div className="container-page pb-12 pt-6 sm:pt-8">
      <Link to={titlePath(item)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-400 transition-colors hover:text-brand-500">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to details
      </Link>

      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-balance text-2xl font-black tracking-tight text-white sm:text-3xl">{item.title}</h1>
          <p className="mt-1 text-xs text-zinc-500">
            {[
              isTv ? 'TV Series' : 'Movie',
              item.year,
              isTv && selectedSeason && selectedEpisode ? `Season ${selectedSeason}, Episode ${selectedEpisode}` : formatRuntime(item.runtime),
              languageLabel(item.originalLanguage),
            ].filter(Boolean).join(' · ')}
          </p>
        </div>
        <span className="text-[11px] text-zinc-600">Verified providers only</span>
      </div>

      <div className={`mt-5 grid gap-5 sm:mt-6 sm:gap-6 ${isTv ? 'lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start' : 'mx-auto max-w-5xl'}`}>
        <div className="min-w-0">
          <Suspense
            fallback={(
              <div className="card flex aspect-video w-full items-center justify-center">
                <Spinner label="Loading player..." />
              </div>
            )}
          >
            <Player
              key={`${mediaType}-${item.id}-${isTv ? `${selectedSeason}-${selectedEpisode}` : 'movie'}`}
              mediaType={mediaType}
              tmdbId={item.id}
              title={item.title}
              season={isTv ? selectedSeason : null}
              episode={isTv ? selectedEpisode : null}
              videoKey={item.trailerKey || null}
              backdropPath={item.backdropPath}
              providers={providersApi.data?.providers || []}
              providersLoading={providersApi.loading}
              providersError={providersApi.error?.message || ''}
              onStart={handleStart}
            />
          </Suspense>

          {adsEnabled ? (
            <div className="flex justify-center -mx-4 sm:mx-0">
              <BannerAd placementId="banner-300x250" className="mt-5" />
            </div>
          ) : null}

          <div className="card mt-5 grid gap-5 p-4 sm:grid-cols-[110px_1fr] sm:p-5">
            <Artwork
              path={item.posterPath}
              size="w185"
              sizes="96px"
              title={item.title}
              className="aspect-[2/3] w-24 rounded-xl object-cover sm:w-full"
            />
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-white">{item.title}</h2>
              {item.overview ? <p className="mt-2 text-sm leading-6 text-zinc-400">{item.overview}</p> : null}
              <p className="mt-3 text-[11px] leading-5 text-zinc-600">
                MovieTown does not host or stream video files. The selected third-party player receives only the TMDB title ID (plus season and episode for TV). If a server fails, manually choose another verified server or use the trailer option when available.
              </p>
            </div>
          </div>
        </div>

        {isTv ? (
          <div className="min-w-0 lg:sticky lg:top-20">
            <Suspense
              fallback={(
                <div className="card p-4">
                  <Spinner label="Loading episodes..." />
                </div>
              )}
            >
              <EpisodeSelector
                tmdbId={item.id}
                seasons={seasons}
                selectedSeason={selectedSeason}
                selectedEpisode={selectedEpisode}
                onSelect={selectEpisode}
              />
            </Suspense>
          </div>
        ) : null}
      </div>
    </div>
  );
}
