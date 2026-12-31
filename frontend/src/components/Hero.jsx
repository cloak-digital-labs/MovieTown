import { memo, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Info, Play, Star } from 'lucide-react';
import { titlePath, watchPath } from '../lib/api.js';
import { preloadRoute } from '../lib/preload.js';
import Artwork from './Artwork.jsx';

function Hero({ items = [] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (index >= items.length) setIndex(0);
  }, [items.length, index]);

  if (!items.length) return null;
  const item = items[index] || items[0];
  const typeLabel = item.mediaType === 'tv' ? 'TV Series' : 'Movie';

  return (
    <section className="relative flex min-h-[420px] items-end overflow-hidden sm:min-h-[560px] lg:min-h-[640px]" aria-label="Featured title">
      <Artwork
        key={`${item.mediaType}-${item.id}-backdrop`}
        path={item.backdropPath}
        size="w1280"
        sizes="100vw"
        title={item.title}
        className="absolute inset-0 h-full w-full object-cover"
        loading="eager"
        fetchPriority="high"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/75 to-ink-950/10" />
      <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/45 to-transparent" />

      <div className="container-page relative z-10 pb-8 pt-12 sm:pb-14 sm:pt-20 lg:pb-16">
        <div key={`${item.mediaType}-${item.id}`} className="page-enter">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/40 bg-brand/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-400 backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
            Trending Now
          </span>

          <h1 className="mt-3 max-w-4xl text-balance text-3xl font-black leading-[1.08] tracking-tight text-white drop-shadow-lg sm:mt-4 sm:text-5xl lg:text-6xl xl:text-7xl">
            {item.title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-zinc-300">
            {Number.isFinite(item.rating) && item.rating > 0 ? (
              <span className="inline-flex items-center gap-1 font-semibold text-white">
                <Star className="h-4 w-4 fill-brand-500 text-brand-500" aria-hidden="true" />
                {item.rating.toFixed(1)}
              </span>
            ) : null}
            {item.year ? <span>{item.year}</span> : null}
            <span className="rounded border border-white/20 bg-black/20 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-300">
              {typeLabel}
            </span>
          </div>

          {item.overview ? (
            <p className="mt-3 line-clamp-2 max-w-2xl text-sm leading-6 text-zinc-300 sm:mt-4 sm:line-clamp-3 sm:text-base sm:leading-7">
              {item.overview}
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center gap-2.5 sm:mt-7 sm:gap-3">
            <Link
              to={watchPath(item)}
              onMouseEnter={() => preloadRoute('/watch')}
              onFocus={() => preloadRoute('/watch')}
              className="btn-primary px-4 py-2.5 text-sm shadow-glow sm:px-6 sm:py-3 sm:text-base"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Watch Now
            </Link>
            <Link
              to={titlePath(item)}
              onMouseEnter={() => preloadRoute('/title')}
              onFocus={() => preloadRoute('/title')}
              className="btn-secondary px-4 py-2.5 text-sm sm:px-5 sm:py-3 sm:text-base"
            >
              <Info className="h-4 w-4" aria-hidden="true" />
              More Info
            </Link>
          </div>

          {items.length > 1 ? (
            <div className="mt-5 flex items-center gap-1 sm:mt-7" role="tablist" aria-label="Featured titles">
              {items.map((entry, entryIndex) => (
                <button
                  key={`${entry.mediaType}-${entry.id}`}
                  type="button"
                  role="tab"
                  aria-selected={entryIndex === index}
                  aria-label={`Show ${entry.title}`}
                  onClick={() => setIndex(entryIndex)}
                  className="group flex h-9 items-center px-1"
                >
                  <span
                    className={`block h-1.5 rounded-full transition-all duration-300 ${
                      entryIndex === index ? 'w-8 bg-brand-500' : 'w-4 bg-white/25 group-hover:bg-white/50'
                    }`}
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export default memo(Hero);
