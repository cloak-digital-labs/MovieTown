import { Link } from 'react-router-dom';
import { Play, Star } from 'lucide-react';
import Artwork from './Artwork.jsx';
import WatchlistButton from './WatchlistButton.jsx';
import { formatRuntime, mediaPath } from '../lib/api.js';

export default function MovieCard({ item, wide = false, showWatchlist = true }) {
  const title = item.title || item.name;
  const year = item.year || item.releaseDate?.slice(0, 4) || item.firstAirDate?.slice(0, 4);
  return (
    <div className={`group relative shrink-0 ${wide ? 'w-72 sm:w-80' : 'w-40 sm:w-44 lg:w-48'}`}>
      <Link to={mediaPath(item)} className="focus-ring block rounded-2xl" aria-label={`${title} details`}>
        <div className={`relative overflow-hidden rounded-2xl bg-panel card-shadow ${wide ? 'aspect-video' : 'aspect-[2/3]'}`}>
          <Artwork src={wide ? item.backdropPath || item.posterPath : item.posterPath} title={title} alt={title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105 group-hover:opacity-60" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/10 opacity-70 transition group-hover:opacity-100" />
          <div className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-xs font-semibold text-amber-300 backdrop-blur-md"><Star className="h-3 w-3 fill-current" />{Number(item.voteAverage || 0).toFixed(1)}</div>
          <div className="absolute inset-x-0 bottom-0 flex translate-y-3 items-end justify-between p-4 opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-3 py-2 text-xs font-semibold text-white"><Play className="h-3.5 w-3.5 fill-current" />Explore</span>
          </div>
        </div>
      </Link>
      {showWatchlist && <div className="absolute right-3 top-3 z-10 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"><WatchlistButton item={item} compact /></div>}
      <Link to={mediaPath(item)} className="focus-ring block rounded-b-xl px-1 pb-2 pt-3">
        <h3 className="truncate text-sm font-semibold text-zinc-100 transition group-hover:text-brand-400">{title}</h3>
        <p className="mt-1 truncate text-xs text-zinc-500">{[year, formatRuntime(item.runtime), item.mediaType === 'tv' ? 'TV Show' : 'Movie'].filter(Boolean).join(' · ')}</p>
      </Link>
    </div>
  );
}
