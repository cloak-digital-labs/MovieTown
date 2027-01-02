import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Play, Star } from 'lucide-react';
import { titlePath } from '../lib/api.js';
import { preloadRoute } from '../lib/preload.js';
import Artwork from './Artwork.jsx';

function MovieCard({ item, className = '', style }) {
  if (!item) return null;
  const typeLabel = item.mediaType === 'tv' ? 'TV' : 'Movie';
  const subtitle = [item.year, item.mediaType === 'tv' ? 'TV Series' : 'Movie'].filter(Boolean).join(' · ');
  const rating = Number.isFinite(item.rating) && item.rating > 0 ? item.rating.toFixed(1) : null;

  return (
    <Link
      to={titlePath(item)}
      onMouseEnter={() => preloadRoute('/title')}
      onFocus={() => preloadRoute('/title')}
      className={`group block min-w-0 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-4 focus-visible:ring-offset-ink-950 ${className}`}
      style={style}
      aria-label={`${item.title}${item.year ? ` (${item.year})` : ''}`}
    >
      <div
        className="relative aspect-[2/3] overflow-hidden rounded-2xl bg-ink-800 shadow-card ring-1 ring-white/[0.07] transition-all duration-300 ease-out group-hover:-translate-y-1 group-hover:shadow-lift group-hover:ring-brand/40 motion-reduce:transform-none"
        style={{ contain: 'layout paint' }}
      >
        <Artwork
          path={item.posterPath}
          size="w342"
          title={item.title}
          alt={`${item.title} poster`}
          className="h-full w-full object-cover transition-transform duration-700 ease-out motion-safe:group-hover:scale-[1.07]"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-black/25 opacity-80 transition-opacity duration-300 group-hover:opacity-100"
          aria-hidden="true"
        />

        <span className="absolute left-2 top-2 rounded-full border border-white/10 bg-black/55 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-200 backdrop-blur-md">
          {typeLabel}
        </span>

        {rating ? (
          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full border border-brand/30 bg-black/60 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur-md">
            <Star className="h-3 w-3 fill-brand-400 text-brand-400" aria-hidden="true" />
            {rating}
          </span>
        ) : null}

        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="flex h-12 w-12 scale-75 items-center justify-center rounded-full bg-gradient-to-br from-brand-200 via-brand-500 to-brand-600 text-ink-950 opacity-0 shadow-glow transition-all duration-300 group-hover:scale-100 group-hover:opacity-100 motion-reduce:transform-none">
            <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
          </span>
        </span>

        <span className="pointer-events-none absolute inset-x-0 bottom-0 flex translate-y-2 items-center gap-1.5 px-3 pb-3 text-[11px] font-semibold text-white/90 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 motion-reduce:transform-none">
          <span className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 backdrop-blur-md">View details</span>
        </span>
      </div>

      <div className="mt-2.5 px-0.5">
        <h3 className="line-clamp-1 text-sm font-semibold tracking-tight text-zinc-100 transition-colors duration-200 group-hover:text-brand-200">
          {item.title}
        </h3>
        <p className="mt-0.5 line-clamp-1 text-[11px] font-medium text-zinc-500 sm:text-xs">{subtitle}</p>
      </div>
    </Link>
  );
}

export default memo(MovieCard);
