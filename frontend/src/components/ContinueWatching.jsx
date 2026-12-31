import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Play, X } from 'lucide-react';
import { episodeLabel, progressPercent } from '../lib/format.js';
import { preloadRoute } from '../lib/preload.js';
import Artwork from './Artwork.jsx';

function ContinueWatching({ items = [], onRemove }) {
  if (!items.length) return null;
  return (
    <section className="container-page py-4 sm:py-5" aria-label="Continue watching">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="section-title">Continue Watching</h2>
          <p className="mt-0.5 text-xs text-zinc-500">Pick up where you left off.</p>
        </div>
        <Link to="/profile" className="shrink-0 py-1 text-xs font-semibold text-brand-400 transition-colors hover:text-brand-500">View history</Link>
      </div>
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 scrollbar-hide sm:mx-0 sm:gap-4 sm:px-0">
        {items.map((item) => {
          const episode = episodeLabel(item);
          const percent = progressPercent(item.progressSeconds, item.durationSeconds);
          const target = item.mediaType === 'tv'
            ? `/watch/tv/${item.tmdbId}?season=${item.seasonNumber || 1}&episode=${item.episodeNumber || 1}`
            : `/watch/movie/${item.tmdbId}`;
          return (
            <div key={`${item.mediaType}-${item.tmdbId}-${item.seasonNumber || 0}-${item.episodeNumber || 0}`} className="relative w-[264px] shrink-0 sm:w-[284px]">
              <Link
                to={target}
                onMouseEnter={() => preloadRoute('/watch')}
                onFocus={() => preloadRoute('/watch')}
                className="group flex gap-3 rounded-xl border border-white/[0.07] bg-ink-850 p-3 pr-10 transition duration-300 hover:-translate-y-0.5 hover:border-brand/40 hover:bg-ink-800 motion-reduce:transform-none"
              >
                <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-lg bg-ink-800">
                  <Artwork path={item.posterPath} size="w185" sizes="64px" title={item.title} className="h-full w-full object-cover" />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <Play className="h-5 w-5 fill-white text-white" aria-hidden="true" />
                  </span>
                </div>
                <div className="min-w-0 flex-1 py-0.5">
                  <h3 className="line-clamp-2 text-sm font-semibold text-white">{item.title}</h3>
                  <p className="mt-1 text-xs text-zinc-500">{episode || (item.mediaType === 'tv' ? 'TV Series' : 'Movie')}</p>
                  {percent !== null ? (
                    <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${percent}%` }} />
                    </div>
                  ) : null}
                  {percent !== null ? <p className="mt-1 text-[11px] text-zinc-500">{percent}% watched</p> : null}
                </div>
              </Link>
              {onRemove ? (
                <button
                  type="button"
                  onClick={() => onRemove(item)}
                  className="absolute right-1 top-1 rounded-full p-2.5 text-zinc-500 transition hover:bg-white/10 hover:text-white"
                  aria-label={`Remove ${item.title} from continue watching`}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default memo(ContinueWatching);
