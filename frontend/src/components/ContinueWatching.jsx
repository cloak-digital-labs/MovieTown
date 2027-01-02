import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Play, X } from 'lucide-react';
import { episodeLabel, progressPercent } from '../lib/format.js';
import { preloadRoute } from '../lib/preload.js';
import Artwork from './Artwork.jsx';
import Reveal from './Reveal.jsx';

function ContinueWatching({ items = [], onRemove }) {
  if (!items.length) return null;
  return (
    <Reveal as="section" className="container-page py-5 sm:py-6" aria-label="Continue watching">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <span
              className="h-5 w-1 shrink-0 rounded-full bg-gradient-to-b from-brand-300 to-brand-600 sm:h-6"
              aria-hidden="true"
            />
            <h2 className="section-title">Continue Watching</h2>
          </div>
          <p className="mt-1 pl-3.5 text-xs text-zinc-500 sm:text-[13px]">Pick up where you left off.</p>
        </div>
        <Link
          to="/profile"
          className="inline-flex min-h-9 shrink-0 items-center rounded-full border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-brand-200 transition-colors hover:border-brand/40 hover:bg-brand/10 hover:text-white"
        >
          View history
        </Link>
      </div>

      <div className="scrollbar-hide -mx-4 flex gap-3 overflow-x-auto overscroll-x-contain px-4 pb-3 pt-1 sm:mx-0 sm:gap-4 sm:px-0">
        {items.map((item) => {
          const episode = episodeLabel(item);
          const percent = progressPercent(item.progressSeconds, item.durationSeconds);
          const target = item.mediaType === 'tv'
            ? `/watch/tv/${item.tmdbId}?season=${item.seasonNumber || 1}&episode=${item.episodeNumber || 1}`
            : `/watch/movie/${item.tmdbId}`;
          return (
            <div
              key={`${item.mediaType}-${item.tmdbId}-${item.seasonNumber || 0}-${item.episodeNumber || 0}`}
              className="relative w-[272px] shrink-0 sm:w-[300px]"
            >
              <Link
                to={target}
                onMouseEnter={() => preloadRoute('/watch')}
                onFocus={() => preloadRoute('/watch')}
                className="group relative flex gap-3 overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-900/70 p-3 pr-9 shadow-card backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-brand/40 hover:bg-ink-850 motion-reduce:transform-none"
              >
                <div className="relative h-[92px] w-[62px] shrink-0 overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/[0.06]">
                  <Artwork path={item.posterPath} size="w185" sizes="64px" title={item.title} className="h-full w-full object-cover" />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-ink-950">
                      <Play className="ml-0.5 h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    </span>
                  </span>
                </div>
                <div className="flex min-w-0 flex-1 flex-col py-0.5">
                  <div className="min-w-0">
                    <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-white transition-colors group-hover:text-brand-200">
                      {item.title}
                    </h3>
                    <p className="mt-1 line-clamp-1 text-[11px] font-medium text-zinc-500">
                      {episode || (item.mediaType === 'tv' ? 'TV Series' : 'Movie')}
                    </p>
                  </div>
                  {percent !== null ? (
                    <div className="mt-auto pt-3">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-brand-300 to-brand-500"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        {percent}% watched
                      </p>
                    </div>
                  ) : null}
                </div>
              </Link>
              {onRemove ? (
                <button
                  type="button"
                  onClick={() => onRemove(item)}
                  className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.06] bg-ink-950/60 text-zinc-400 backdrop-blur transition hover:border-ember-500/40 hover:bg-ember-500/15 hover:text-ember-300"
                  aria-label={`Remove ${item.title} from continue watching`}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </Reveal>
  );
}

export default memo(ContinueWatching);
