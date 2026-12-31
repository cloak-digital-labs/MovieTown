import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Play, Star } from 'lucide-react';
import { titlePath } from '../lib/api.js';
import { preloadRoute } from '../lib/preload.js';
import Artwork from './Artwork.jsx';

function MovieCard({ item, className = '' }) {
  if (!item) return null;
  const typeLabel = item.mediaType === 'tv' ? 'TV' : 'Movie';
  const subtitle = item.year || (item.mediaType === 'tv' ? 'TV Series' : 'Movie');
  return (
    <Link
      to={titlePath(item)}
      onMouseEnter={() => preloadRoute('/title')}
      onFocus={() => preloadRoute('/title')}
      className={`group block rounded-xl outline-none ${className}`}
      aria-label={`${item.title}${item.year ? ` (${item.year})` : ''}`}
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-ink-800 shadow-card ring-1 ring-white/[0.06] transition duration-300 group-hover:-translate-y-0.5 group-hover:shadow-glow group-hover:ring-brand/40 group-focus-visible:ring-2 group-focus-visible:ring-brand-400 motion-reduce:transform-none" style={{ contain: 'layout paint' }}>
        <Artwork
          path={item.posterPath}
          size="w342"
          title={item.title}
          alt={`${item.title} poster`}
          className="h-full w-full object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.05]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/5 to-black/10 opacity-85 transition-opacity duration-300 group-hover:opacity-100" />
        <span className="absolute left-2 top-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-zinc-200 backdrop-blur-sm">
          {typeLabel}
        </span>
        {Number.isFinite(item.rating) && item.rating > 0 ? (
          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
            <Star className="h-3 w-3 fill-brand-500 text-brand-500" aria-hidden="true" />
            {item.rating.toFixed(1)}
          </span>
        ) : null}
        <span className="pointer-events-none absolute inset-x-0 bottom-0 flex translate-y-2 items-center justify-center pb-3 opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 motion-reduce:transform-none">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-white shadow-glow">
            <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
          </span>
        </span>
      </div>
      <div className="mt-2 px-0.5">
        <h3 className="line-clamp-1 text-sm font-semibold text-zinc-100 transition-colors group-hover:text-white">{item.title}</h3>
        <p className="mt-0.5 text-xs text-zinc-500">{subtitle}</p>
      </div>
    </Link>
  );
}

export default memo(MovieCard);
