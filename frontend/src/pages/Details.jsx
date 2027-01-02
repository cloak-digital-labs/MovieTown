import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  ChevronDown,
  Clock,
  Play,
  RefreshCw,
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
import Reveal from '../components/Reveal.jsx';
import StatePanel from '../components/StatePanel.jsx';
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
    <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-900/60 transition-colors hover:border-white/[0.14]">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 p-3.5 text-left transition-colors hover:bg-white/[0.03] sm:p-4"
      >
        <div className="flex min-w-0 items-center gap-3.5">
          <Artwork
            path={season.posterPath}
            size="w185"
            sizes="64px"
            title={season.name}
            className="hidden h-24 w-16 shrink-0 rounded-xl object-cover ring-1 ring-white/[0.06] sm:block"
          />
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand/20 bg-brand/10 font-display text-xl leading-none text-brand-300 sm:hidden">
            {season.seasonNumber}
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-white sm:text-base">
              {season.name || `Season ${season.seasonNumber}`}
            </h3>
            <p className="mt-1 text-xs text-zinc-500">
              {season.episodeCount ? `${season.episodeCount} episodes` : 'Episode count unavailable'}
              {season.airDate ? ` · ${formatDate(season.airDate)}` : ''}
            </p>
            {season.overview ? <p className="mt-1 line-clamp-1 text-xs text-zinc-500">{season.overview}</p> : null}
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 ${
            open ? 'rotate-180 text-brand-300' : ''
          }`}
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
          <div className="border-t border-white/[0.06] p-2.5 sm:p-3">
            {loading ? (
              <Spinner label="Loading episodes..." />
            ) : error ? (
              <p className="px-2 py-4 text-xs text-ember-300">{error}</p>
            ) : !episodes?.length ? (
              <p className="px-2 py-4 text-xs text-zinc-500">No episodes found for this season.</p>
            ) : (
              <ul className="space-y-1">
                {episodes.map((episode) => (
                  <li
                    key={episode.episodeNumber}
                    className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-white/[0.04]"
                  >
                    <span className="w-8 shrink-0 text-center text-xs font-bold text-zinc-500">
                      E{episode.episodeNumber}
                    </span>
                    {episode.stillPath ? (
                      <Artwork
                        path={episode.stillPath}
                        size="w300"
                        sizes="160px"
                        title={episode.name}
                        className="hidden h-12 w-20 shrink-0 rounded-lg object-cover ring-1 ring-white/[0.06] md:block"
                      />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-zinc-100">{episode.name}</p>
                      <p className="text-[11px] text-zinc-500">
                        {[formatDate(episode.airDate), episode.runtime ? `${episode.runtime}m` : null].filter(Boolean).join(' · ') || 'Air date unavailable'}
                      </p>
                      {episode.overview ? (
                        <p className="mt-1 line-clamp-2 hidden text-xs leading-5 text-zinc-500 sm:block">{episode.overview}</p>
                      ) : null}
                    </div>
                    <Link
                      to={`/watch/tv/${tmdbId}?season=${season.seasonNumber}&episode=${episode.episodeNumber}`}
                      onMouseEnter={() => preloadRoute('/watch')}
                      onFocus={() => preloadRoute('/watch')}
                      className="btn-secondary min-h-9 shrink-0 px-3 py-1.5 text-xs text-brand-200"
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
      <div className="container-page flex min-h-[55vh] items-center justify-center py-16">
        <StatePanel titleAs="h1" title="Invalid title path" description="This address does not point to a valid movie or TV series.">
          <Link to="/" className="btn-primary">Back to home</Link>
        </StatePanel>
      </div>
    );
  }

  if (loading && !item) {
    return (
      <div className="pb-16">
        <div className="skeleton-shimmer h-[320px] w-full bg-ink-900 sm:h-[420px] lg:h-[520px]" />
        <div className="container-page relative -mt-32 sm:-mt-44 lg:-mt-52">
          <div className="skeleton-shimmer h-10 w-36 rounded-full bg-ink-800" />
          <div className="mt-5 grid grid-cols-[96px_minmax(0,1fr)] gap-4 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-7 md:grid-cols-[230px_minmax(0,1fr)] md:gap-10">
            <div className="skeleton-shimmer aspect-[2/3] w-full rounded-2xl bg-ink-800" />
            <div>
              <div className="skeleton-shimmer h-6 w-24 rounded-full bg-ink-800" />
              <div className="skeleton-shimmer mt-3 h-12 w-2/3 rounded-xl bg-ink-800 sm:h-16" />
              <div className="skeleton-shimmer mt-4 h-4 w-1/2 rounded-full bg-ink-800" />
              <div className="skeleton-shimmer mt-5 h-11 w-40 rounded-full bg-ink-800" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error && !item) {
    return (
      <div className="container-page flex min-h-[55vh] items-center justify-center py-16">
        <StatePanel
          tone="error"
          titleAs="h1"
          title={error.status === 404 ? 'Title not found' : 'Unable to load this title'}
          description={
            error.status === 404
              ? 'We could not find that title. It may have been removed or the link may be incorrect.'
              : error.message
          }
        >
          {error.status !== 404 ? (
            <button type="button" className="btn-primary" onClick={reload}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
          ) : null}
          <Link to="/" className="btn-secondary">Back to home</Link>
        </StatePanel>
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
  const releasedDate = isTv ? (item.firstAirDate || item.releaseDate) : item.releaseDate;
  const rating = Number.isFinite(item.rating) && item.rating > 0 ? item.rating : null;

  return (
    <div className="pb-12">
      <div className="relative h-[320px] w-full overflow-hidden sm:h-[420px] lg:h-[520px]">
        <Artwork
          path={item.backdropPath}
          size="w1280"
          sizes="100vw"
          title={item.title}
          className="h-full w-full object-cover object-top"
          loading="eager"
          fetchPriority="high"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/72 to-ink-950/15" aria-hidden="true" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/35 to-transparent" aria-hidden="true" />
      </div>

      <div className="container-page relative -mt-32 sm:-mt-44 lg:-mt-52">
        <Link
          to={isTv ? '/tv' : '/movies'}
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/10 bg-black/30 px-3.5 py-1.5 text-xs font-semibold text-zinc-300 backdrop-blur-md transition-colors hover:border-brand/40 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to {isTv ? 'TV series' : 'movies'}
        </Link>

        <div className="mt-5 grid grid-cols-[96px_minmax(0,1fr)] gap-4 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-7 md:grid-cols-[230px_minmax(0,1fr)] md:gap-10">
          <Artwork
            path={item.posterPath}
            size="w500"
            sizes="(min-width: 768px) 230px, (min-width: 640px) 150px, 96px"
            title={item.title}
            className="aspect-[2/3] w-full self-start rounded-2xl object-cover shadow-lift ring-1 ring-white/15 sm:rounded-3xl"
            loading="eager"
          />

          <div className="min-w-0">
            <span className="inline-flex rounded-full border border-white/12 bg-black/35 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-300 backdrop-blur-sm">
              {isTv ? 'TV Series' : 'Movie'}
            </span>
            <h1 className="mt-2.5 text-balance font-display text-[2.6rem] leading-[0.9] tracking-[0.02em] text-white drop-shadow-lg sm:text-6xl lg:text-7xl">
              {item.title}
            </h1>
            {item.tagline ? <p className="mt-2 text-sm italic text-zinc-400">{item.tagline}</p> : null}

            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-zinc-300">
              {rating ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand/10 px-2.5 py-1 font-bold text-white">
                  <Star className="h-3.5 w-3.5 fill-brand-400 text-brand-400" aria-hidden="true" />
                  {rating.toFixed(1)}
                  {item.voteCount ? (
                    <span className="text-xs font-normal text-zinc-400">({item.voteCount.toLocaleString()})</span>
                  ) : null}
                </span>
              ) : null}
              {meta.map((value, index) => (
                <span key={`${value}-${index}`} className="inline-flex items-center gap-1.5 text-zinc-400">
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

        <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6">
          <Reveal as="section" className="card p-5 sm:p-6" aria-label="Overview">
            <div className="flex items-center gap-2.5">
              <span className="h-5 w-1 rounded-full bg-gradient-to-b from-brand-300 to-brand-600" aria-hidden="true" />
              <h2 className="section-title text-[1.7rem] sm:text-[1.9rem]">Storyline</h2>
            </div>
            {item.overview ? (
              <p className="mt-3 max-w-3xl text-sm leading-7 text-zinc-300 sm:text-base">{item.overview}</p>
            ) : (
              <p className="mt-3 text-sm text-zinc-500">No overview is available for this title.</p>
            )}
            {item.directors?.length ? (
              <p className="mt-4 text-sm text-zinc-400">
                <span className="font-semibold text-zinc-300">{isTv ? 'Created by' : 'Directed by'}:</span>{' '}
                {item.directors.join(', ')}
              </p>
            ) : null}
          </Reveal>

          <Reveal as="aside" className="card p-5 sm:p-6" delay={80} aria-label="Title details">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-400">Details</h2>
            <dl className="mt-4 space-y-3 text-sm">
              {releasedDate ? (
                <div className="flex items-start justify-between gap-4 border-b border-white/[0.05] pb-3">
                  <dt className="text-zinc-500">{isTv ? 'First aired' : 'Released'}</dt>
                  <dd className="text-right font-medium text-zinc-200">{formatDate(releasedDate)}</dd>
                </div>
              ) : null}
              {isTv && item.lastAirDate ? (
                <div className="flex items-start justify-between gap-4 border-b border-white/[0.05] pb-3">
                  <dt className="text-zinc-500">Last aired</dt>
                  <dd className="text-right font-medium text-zinc-200">{formatDate(item.lastAirDate)}</dd>
                </div>
              ) : null}
              {item.status ? (
                <div className="flex items-start justify-between gap-4 border-b border-white/[0.05] pb-3">
                  <dt className="text-zinc-500">Status</dt>
                  <dd className="text-right font-medium text-zinc-200">{item.status}</dd>
                </div>
              ) : null}
              {languageLabel(item.originalLanguage) ? (
                <div className="flex items-start justify-between gap-4 border-b border-white/[0.05] pb-3">
                  <dt className="text-zinc-500">Language</dt>
                  <dd className="text-right font-medium text-zinc-200">{languageLabel(item.originalLanguage)}</dd>
                </div>
              ) : null}
              {isTv ? (
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-zinc-500">Episodes</dt>
                  <dd className="inline-flex items-center gap-1.5 text-right font-medium text-zinc-200">
                    <Clock className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                    {item.numberOfEpisodes ? `${item.numberOfEpisodes} across ${item.numberOfSeasons || 0} seasons` : `${item.numberOfSeasons || 0} seasons`}
                  </dd>
                </div>
              ) : formatRuntime(item.runtime) ? (
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-zinc-500">Runtime</dt>
                  <dd className="text-right font-medium text-zinc-200">{formatRuntime(item.runtime)}</dd>
                </div>
              ) : null}
            </dl>
          </Reveal>
        </div>

        {item.cast?.length ? (
          <Reveal as="section" className="mt-10" aria-label="Cast">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="icon-tile h-9 w-9 rounded-xl">
                <Users className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="section-title">Top Cast</h2>
            </div>
            <div className="scrollbar-hide -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
              {item.cast.map((person) => (
                <div key={person.id} className="group w-28 shrink-0 sm:w-32">
                  <div className="overflow-hidden rounded-2xl ring-1 ring-white/[0.06] transition-all duration-300 group-hover:-translate-y-1 group-hover:ring-brand/40 motion-reduce:transform-none">
                    <Artwork
                      path={person.profilePath}
                      size="w185"
                      sizes="(min-width: 640px) 128px, 112px"
                      title={person.name}
                      className="aspect-[3/4] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <p className="mt-2.5 line-clamp-1 text-sm font-semibold text-zinc-100">{person.name}</p>
                  {person.character ? <p className="mt-0.5 line-clamp-2 text-xs text-zinc-500">{person.character}</p> : null}
                </div>
              ))}
            </div>
          </Reveal>
        ) : null}

        {isTv && item.seasons?.length ? (
          <Reveal as="section" className="mt-10" aria-label="Seasons and episodes">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="h-5 w-1 rounded-full bg-gradient-to-b from-brand-300 to-brand-600" aria-hidden="true" />
              <h2 className="section-title">Seasons &amp; Episodes</h2>
            </div>
            <div className="space-y-2.5">
              {item.seasons.map((entry) => (
                <SeasonRow key={entry.seasonNumber} tmdbId={item.id} season={entry} />
              ))}
            </div>
          </Reveal>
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
