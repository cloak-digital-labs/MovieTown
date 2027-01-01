import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  ChevronDown,
  Clock,
  Play,
  Star,
  Users,
} from 'lucide-react';
import { api, imageUrl, titlePath, watchPath } from '../lib/api.js';
import { useApi } from '../lib/hooks.js';
import { SITE_URL, useSEO } from '../lib/seo.js';
import { preloadRoute } from '../lib/preload.js';
import { formatDate, formatRuntime, languageLabel } from '../lib/format.js';
import Artwork from '../components/Artwork.jsx';
import Row from '../components/Row.jsx';
import WatchlistButton from '../components/WatchlistButton.jsx';
import { Spinner } from '../components/Skeleton.jsx';

function firstWatchableSeason(item) {
  const seasons = item?.seasons || [];
  return seasons.find((season) => season.seasonNumber > 0 && season.episodeCount > 0)
    || seasons.find((season) => season.episodeCount > 0)
    || { seasonNumber: 1, name: 'Season 1' };
}

function SeasonRow({ tmdbId, season }) {
  const [open, setOpen] = useState(false);
  const [episodes, setEpisodes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next && episodes === null) {
      setLoading(true);
      setError('');
      try {
        const data = await api.get(`/catalog/tv/${tmdbId}/season/${season.seasonNumber}`, { cacheMs: 300000 });
        setEpisodes(data?.season?.episodes || []);
      } catch (requestError) {
        setError(requestError.message || 'Unable to load episodes.');
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.07] bg-ink-900/60 transition-colors hover:border-white/[0.12]">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 p-3.5 text-left transition-colors hover:bg-white/[0.03] sm:p-4"
      >
        <div className="flex min-w-0 items-center gap-3">
          <Artwork
            path={season.posterPath}
            size="w185"
            sizes="56px"
            title={season.name}
            className="hidden h-20 w-14 shrink-0 rounded-lg object-cover sm:block"
          />
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-white">{season.name || `Season ${season.seasonNumber}`}</h3>
            <p className="mt-1 text-xs text-zinc-500">
              {season.episodeCount ? `${season.episodeCount} episodes` : 'Episode count unavailable'}
              {season.airDate ? ` · ${formatDate(season.airDate)}` : ''}
            </p>
            {season.overview ? <p className="mt-1 line-clamp-1 text-xs text-zinc-500">{season.overview}</p> : null}
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      <div
        aria-hidden={!open}
        inert={!open}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
          open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="border-t border-white/[0.06] p-3">
            {loading ? (
              <Spinner label="Loading episodes..." />
            ) : error ? (
              <p className="px-2 py-4 text-xs text-brand-400">{error}</p>
            ) : !episodes?.length ? (
              <p className="px-2 py-4 text-xs text-zinc-500">No episodes found for this season.</p>
            ) : (
              <ul className="space-y-1">
                {episodes.map((episode) => (
                  <li key={episode.episodeNumber} className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-white/[0.04]">
                    <span className="w-8 shrink-0 text-center text-xs font-bold text-zinc-500">E{episode.episodeNumber}</span>
                    {episode.stillPath ? (
                      <Artwork
                        path={episode.stillPath}
                        size="w300"
                        sizes="160px"
                        title={episode.name}
                        className="hidden h-12 w-20 shrink-0 rounded-md object-cover md:block"
                      />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-zinc-100">{episode.name}</p>
                      <p className="text-[11px] text-zinc-500">
                        {[formatDate(episode.airDate), episode.runtime ? `${episode.runtime}m` : null].filter(Boolean).join(' · ') || 'Air date unavailable'}
                      </p>
                      {episode.overview ? <p className="mt-1 line-clamp-2 hidden text-xs text-zinc-500 sm:block">{episode.overview}</p> : null}
                    </div>
                    <Link
                      to={`/watch/tv/${tmdbId}?season=${season.seasonNumber}&episode=${episode.episodeNumber}`}
                      onMouseEnter={() => preloadRoute('/watch')}
                      onFocus={() => preloadRoute('/watch')}
                      className="btn-ghost min-h-9 shrink-0 px-2.5 py-1.5 text-xs text-brand-400"
                      aria-label={`Watch episode ${episode.episodeNumber}: ${episode.name}`}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      Watch
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Details() {
  const { mediaType, id } = useParams();
  const validMediaType = mediaType === 'movie' || mediaType === 'tv';
  const { data, loading, error, reload } = useApi(
    validMediaType ? `/catalog/${mediaType}/${id}` : '',
    { enabled: validMediaType, cacheMs: 120000 },
  );
  const item = data?.item || null;

  const canonicalPath = validMediaType ? `/title/${mediaType}/${id}` : '/';
  const seoDescription = item?.overview
    ? `${item.title}${item.year ? ` (${item.year})` : ''}. ${item.overview}`
    : item
      ? `${item.title}${item.year ? ` (${item.year})` : ''} ${item.mediaType === 'tv' ? 'TV series' : 'movie'} details, cast, and where to watch on MovieTown.`
      : 'Movie and TV details on MovieTown.';
  const detailJsonLd = item ? {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': item.mediaType === 'tv' ? 'TVSeries' : 'Movie',
        name: item.title,
        description: item.overview || undefined,
        image: imageUrl(item.posterPath || item.backdropPath, 'w500') || undefined,
        datePublished: item.releaseDate || item.firstAirDate || undefined,
        ...(Number.isFinite(item.rating) && item.rating > 0 && item.voteCount
          ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: Number(item.rating.toFixed(1)), ratingCount: item.voteCount, bestRating: 10, worstRating: 0 } }
          : {}),
        ...(item.genres?.length ? { genre: item.genres.map((g) => g.name) } : {}),
        url: `${SITE_URL}${canonicalPath}`,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: item.mediaType === 'tv' ? 'TV Series' : 'Movies', item: `${SITE_URL}/${item.mediaType === 'tv' ? 'tv' : 'movies'}` },
          { '@type': 'ListItem', position: 3, name: item.title, item: `${SITE_URL}${canonicalPath}` },
        ],
      },
    ],
  } : null;

  useSEO({
    title: item ? `${item.title}${item.year ? ` (${item.year})` : ''}` : (error?.status === 404 ? 'Title Not Found' : 'Title Details'),
    description: seoDescription,
    image: item ? imageUrl(item.posterPath || item.backdropPath, 'w780') || undefined : undefined,
    type: item?.mediaType === 'tv' ? 'video.tv_show' : 'video.movie',
    canonical: canonicalPath,
    jsonLd: detailJsonLd,
    robots: !validMediaType || error?.status === 404 ? 'noindex,follow' : undefined,
  });

  if (!validMediaType) {
    return (
      <div className="container-page pb-16 pt-6 text-center sm:pt-8">
        <h1 className="text-2xl font-bold text-white">Invalid title path</h1>
        <Link to="/" className="btn-primary mt-6">Back to home</Link>
      </div>
    );
  }

  if (loading && !item) {
    return (
      <div className="container-page pb-16 pt-6 sm:pt-8">
        <div className="skeleton-shimmer h-48 w-full rounded-2xl bg-ink-800 sm:h-64" />
        <div className="mt-6 grid gap-6 md:grid-cols-[220px_1fr]">
          <div className="skeleton-shimmer aspect-[2/3] w-24 rounded-xl bg-ink-800 sm:w-28 md:w-full" />
          <div>
            <div className="skeleton-shimmer h-10 w-2/3 rounded bg-ink-800" />
            <div className="skeleton-shimmer mt-4 h-4 w-1/2 rounded bg-ink-800" />
            <div className="skeleton-shimmer mt-4 h-4 w-full rounded bg-ink-800" />
            <div className="skeleton-shimmer mt-2 h-4 w-4/5 rounded bg-ink-800" />
          </div>
        </div>
      </div>
    );
  }

  if (error && !item) {
    return (
      <div className="container-page flex min-h-[55vh] items-center justify-center py-16 text-center">
        <div className="max-w-md">
          <AlertTriangle className="mx-auto mb-4 h-10 w-10 text-brand-500" aria-hidden="true" />
          <h1 className="text-2xl font-bold text-white">
            {error.status === 404 ? 'Title not found' : 'Unable to load this title'}
          </h1>
          <p className="mt-2 text-sm text-zinc-400">{error.message}</p>
          <div className="mt-6 flex justify-center gap-3">
            {error.status !== 404 ? <button type="button" className="btn-primary" onClick={reload}>Try again</button> : null}
            <Link to="/" className="btn-secondary">Back to home</Link>
          </div>
        </div>
      </div>
    );
  }

  if (!item) return null;

  const isTv = item.mediaType === 'tv';
  const season = firstWatchableSeason(item);
  const watchTarget = isTv
    ? `/watch/tv/${item.id}?season=${season.seasonNumber}&episode=1`
    : `/watch/movie/${item.id}`;
  const meta = [
    item.year,
    item.certification,
    isTv ? (item.numberOfSeasons ? `${item.numberOfSeasons} season${item.numberOfSeasons > 1 ? 's' : ''}` : null) : formatRuntime(item.runtime),
    languageLabel(item.originalLanguage),
  ].filter(Boolean);

  return (
    <div className="pb-10">
      <div className="relative h-[300px] w-full overflow-hidden sm:h-[380px] md:h-[460px]">
        <Artwork
          path={item.backdropPath}
          size="w1280"
          sizes="100vw"
          title={item.title}
          className="h-full w-full object-cover"
          loading="eager"
          fetchPriority="high"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/65 to-ink-950/10" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/30 to-transparent" />
      </div>

      <div className="container-page relative -mt-28 sm:-mt-36 md:-mt-44">
        <Link
          to={isTv ? '/tv' : '/movies'}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to {isTv ? 'TV series' : 'movies'}
        </Link>

        <div className="mt-4 grid grid-cols-[84px_minmax(0,1fr)] gap-3.5 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-6 md:grid-cols-[220px_minmax(0,1fr)] md:gap-9">
          <Artwork
            path={item.posterPath}
            size="w500"
            sizes="(min-width: 768px) 220px, (min-width: 640px) 140px, 84px"
            title={item.title}
            className="aspect-[2/3] w-full self-start rounded-xl object-cover shadow-card ring-1 ring-white/10 sm:rounded-2xl"
            loading="eager"
          />

          <div className="min-w-0">
            <span className="inline-flex rounded-md border border-white/15 bg-black/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-300">
              {isTv ? 'TV Series' : 'Movie'}
            </span>
            <h1 className="mt-2 text-balance text-[22px] font-black leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
              {item.title}
            </h1>
            {item.tagline ? <p className="mt-1.5 text-sm italic text-zinc-400">{item.tagline}</p> : null}

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-zinc-300">
              {Number.isFinite(item.rating) && item.rating > 0 ? (
                <span className="inline-flex items-center gap-1 font-semibold text-white">
                  <Star className="h-4 w-4 fill-brand-500 text-brand-500" aria-hidden="true" />
                  {item.rating.toFixed(1)}
                  {item.voteCount ? <span className="text-xs font-normal text-zinc-500">({item.voteCount.toLocaleString()})</span> : null}
                </span>
              ) : null}
              {meta.map((value, index) => (
                <span key={`${value}-${index}`} className="inline-flex items-center gap-1 text-zinc-400">
                  {index === 0 && item.year ? <Calendar className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                  {value}
                </span>
              ))}
              {item.status ? <span className="text-zinc-500">{item.status}</span> : null}
            </div>

            {item.genres?.length ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {item.genres.map((genre) => (
                  <Link key={genre.id} to={`/${isTv ? 'tv' : 'movies'}?genre=${genre.id}`} className="chip">
                    {genre.name}
                  </Link>
                ))}
              </div>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center gap-2.5 sm:mt-6 sm:gap-3">
              <Link
                to={watchTarget}
                onMouseEnter={() => preloadRoute('/watch')}
                onFocus={() => preloadRoute('/watch')}
                className="btn-primary px-5 py-2.5 text-sm shadow-glow sm:px-6 sm:py-3 sm:text-base"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                Watch Now
              </Link>
              <WatchlistButton item={item} />
            </div>
          </div>
        </div>

        <div className="mt-7 max-w-4xl md:pl-[256px]">
          {item.overview ? (
            <>
              <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300">Overview</h2>
              <p className="mt-2 text-sm leading-7 text-zinc-300 sm:text-base">{item.overview}</p>
            </>
          ) : (
            <p className="text-sm text-zinc-500">No overview is available for this title.</p>
          )}
          {item.directors?.length ? (
            <p className="mt-4 text-sm text-zinc-400">
              <span className="font-semibold text-zinc-300">{isTv ? 'Created by' : 'Directed by'}:</span> {item.directors.join(', ')}
            </p>
          ) : null}
          {item.releaseDate ? (
            <p className="mt-1.5 text-xs text-zinc-500">
              {isTv ? 'First aired' : 'Released'}: {formatDate(isTv ? item.firstAirDate || item.releaseDate : item.releaseDate)}
              {isTv && item.lastAirDate ? ` · Last aired: ${formatDate(item.lastAirDate)}` : ''}
            </p>
          ) : null}
          {isTv && item.numberOfEpisodes ? (
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-zinc-500">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {item.numberOfEpisodes} episodes across {item.numberOfSeasons || 0} seasons
            </p>
          ) : null}
        </div>

        {item.cast?.length ? (
          <section className="mt-10" aria-label="Cast">
            <div className="mb-4 flex items-center gap-2">
              <Users className="h-5 w-5 text-brand-500" aria-hidden="true" />
              <h2 className="section-title">Top Cast</h2>
            </div>
            <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2 scrollbar-hide sm:mx-0 sm:px-0">
              {item.cast.map((person) => (
                <div key={person.id} className="w-28 shrink-0 sm:w-32">
                  <Artwork
                    path={person.profilePath}
                    size="w185"
                    sizes="(min-width: 640px) 128px, 112px"
                    title={person.name}
                    className="aspect-[3/4] w-full rounded-xl object-cover ring-1 ring-white/[0.06]"
                  />
                  <p className="mt-2 line-clamp-1 text-sm font-semibold text-zinc-100">{person.name}</p>
                  {person.character ? <p className="line-clamp-2 text-xs text-zinc-500">{person.character}</p> : null}
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {isTv && item.seasons?.length ? (
          <section className="mt-10" aria-label="Seasons and episodes">
            <h2 className="section-title">Seasons &amp; Episodes</h2>
            <div className="mt-4 space-y-2">
              {item.seasons.map((entry) => (
                <SeasonRow key={entry.seasonNumber} tmdbId={item.id} season={entry} />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      {item.recommendations?.length ? (
        <Row title="Recommendations" items={item.recommendations} />
      ) : null}
      {item.similar?.length ? (
        <Row title="Similar Titles" items={item.similar} />
      ) : null}
    </div>
  );
}
