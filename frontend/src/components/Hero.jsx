import { memo, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Info, Pause, Play, Star } from 'lucide-react';
import { titlePath, watchPath } from '../lib/api.js';
import { preloadRoute } from '../lib/preload.js';
import Artwork from './Artwork.jsx';

function Hero({ items = [] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (index >= items.length) setIndex(0);
  }, [items.length, index]);

  const count = items.length;

  useEffect(() => {
    if (count <= 1 || paused || hovered || focused) return undefined;
    const prefersReduced = typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [count, paused, hovered, focused]);

  if (!items.length) return null;
  const item = items[index] || items[0];
  const typeLabel = item.mediaType === 'tv' ? 'TV Series' : 'Movie';
  const goTo = (nextIndex) => setIndex(((nextIndex % count) + count) % count);

  return (
    <section
      className="relative isolate flex min-h-[500px] items-end overflow-hidden sm:min-h-[600px] lg:min-h-[690px]"
      aria-label="Featured title"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <div key={`${item.mediaType}-${item.id}-bg`} className="absolute inset-0 -z-10 animate-fade-in">
        <Artwork
          path={item.backdropPath}
          size="w1280"
          sizes="100vw"
          title={item.title}
          className="h-full w-full animate-kenburns object-cover"
          loading="eager"
          fetchPriority="high"
        />
      </div>
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink-950 via-ink-950/78 to-ink-950/15" aria-hidden="true" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink-950 via-ink-950/55 to-transparent" aria-hidden="true" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-32 bg-gradient-to-t from-ink-950 to-transparent" aria-hidden="true" />

      <div className="container-page relative z-10 pb-12 pt-24 sm:pb-16 sm:pt-28 lg:pb-20">
        <div key={`${item.mediaType}-${item.id}`} className="page-enter max-w-4xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand/35 bg-brand/10 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-brand-200 backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-400 shadow-[0_0_10px_rgba(242,184,75,0.9)]" aria-hidden="true" />
            Trending Now
          </span>

          <h2 className="mt-4 text-balance font-display text-[3.4rem] leading-[0.9] tracking-[0.02em] text-white drop-shadow-[0_8px_30px_rgba(0,0,0,0.65)] sm:text-[5rem] lg:text-[6.25rem]">
            {item.title}
          </h2>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-zinc-300">
            {Number.isFinite(item.rating) && item.rating > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-black/35 px-2.5 py-1 font-bold text-white backdrop-blur-sm">
                <Star className="h-3.5 w-3.5 fill-brand-400 text-brand-400" aria-hidden="true" />
                {item.rating.toFixed(1)}
              </span>
            ) : null}
            {item.year ? <span className="font-medium text-zinc-300">{item.year}</span> : null}
            <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-200 backdrop-blur-sm">
              {typeLabel}
            </span>
          </div>

          {item.overview ? (
            <p className="mt-4 line-clamp-2 max-w-2xl text-sm leading-6 text-zinc-300 sm:line-clamp-3 sm:text-base sm:leading-7">
              {item.overview}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center gap-2.5 sm:mt-8 sm:gap-3">
            <Link
              to={watchPath(item)}
              onMouseEnter={() => preloadRoute('/watch')}
              onFocus={() => preloadRoute('/watch')}
              className="btn-primary px-5 py-3 text-sm shadow-glow sm:px-6 sm:py-3.5 sm:text-base"
            >
              <Play className="h-4 w-4 fill-current sm:h-5 sm:w-5" aria-hidden="true" />
              Watch Now
            </Link>
            <Link
              to={titlePath(item)}
              onMouseEnter={() => preloadRoute('/title')}
              onFocus={() => preloadRoute('/title')}
              className="btn-secondary px-5 py-3 text-sm backdrop-blur-md sm:px-6 sm:py-3.5 sm:text-base"
            >
              <Info className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              More Info
            </Link>
          </div>

          {count > 1 ? (
            <div className="mt-6 flex items-center gap-2 sm:mt-8">
              <button
                type="button"
                onClick={() => goTo(index - 1)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-black/30 text-zinc-300 backdrop-blur-md transition hover:border-brand/40 hover:text-white sm:h-9 sm:w-9"
                aria-label="Previous featured title"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="flex items-center" role="tablist" aria-label="Featured titles">
                {items.map((entry, entryIndex) => (
                  <button
                    key={`${entry.mediaType}-${entry.id}`}
                    type="button"
                    role="tab"
                    aria-selected={entryIndex === index}
                    aria-label={`Show ${entry.title}`}
                    onClick={() => setIndex(entryIndex)}
                    className="group flex h-11 items-center px-1.5 sm:h-10"
                  >
                    <span
                      className={`block h-1.5 rounded-full transition-all duration-300 ${
                        entryIndex === index ? 'w-8 bg-brand-400' : 'w-3 bg-white/25 group-hover:bg-white/50'
                      }`}
                    />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => goTo(index + 1)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-black/30 text-zinc-300 backdrop-blur-md transition hover:border-brand/40 hover:text-white sm:h-9 sm:w-9"
                aria-label="Next featured title"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setPaused((value) => !value)}
                className="ml-1 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-black/30 text-zinc-400 backdrop-blur-md transition hover:border-brand/40 hover:text-white sm:h-9 sm:w-9"
                aria-label={paused ? 'Play featured slideshow' : 'Pause featured slideshow'}
                aria-pressed={paused}
              >
                {paused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export default memo(Hero);
