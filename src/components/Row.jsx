import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import MovieCard from './MovieCard.jsx';
import { RowSkeleton } from './Skeleton.jsx';

export default function Row({ title, items = [], loading = false, to, wide = false, subtitle }) {
  const scroller = useRef(null);
  const scroll = (direction) => scroller.current?.scrollBy({ left: direction * scroller.current.clientWidth * .8, behavior: 'smooth' });
  if (loading) return <section className="mx-auto max-w-[1600px] px-5 py-5 sm:px-8"><div className="skeleton mb-5 h-6 w-48 rounded" /><RowSkeleton wide={wide} /></section>;
  if (!items.length) return null;
  return (
    <section className="group/row relative mx-auto max-w-[1600px] px-5 py-5 sm:px-8">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div><h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">{title}</h2>{subtitle && <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>}</div>
        {to && <Link to={to} className="shrink-0 text-xs font-semibold uppercase tracking-wider text-zinc-400 hover:text-brand-400">View all <ChevronRight className="ml-1 inline h-3.5 w-3.5" /></Link>}
      </div>
      <div className="relative">
        <button onClick={() => scroll(-1)} aria-label={`Scroll ${title} left`} className="absolute -left-3 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-black/80 text-white opacity-0 shadow-card backdrop-blur hover:bg-brand-600 group-hover/row:opacity-100 md:flex"><ChevronLeft className="h-5 w-5" /></button>
        <div ref={scroller} className="no-scrollbar flex snap-x gap-4 overflow-x-auto scroll-smooth pb-3 pt-1">{items.map((item) => <div key={`${item.mediaType}-${item.tmdbId || item.id}`} className="snap-start"><MovieCard item={item} wide={wide} /></div>)}</div>
        <button onClick={() => scroll(1)} aria-label={`Scroll ${title} right`} className="absolute -right-3 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-black/80 text-white opacity-0 shadow-card backdrop-blur hover:bg-brand-600 group-hover/row:opacity-100 md:flex"><ChevronRight className="h-5 w-5" /></button>
      </div>
    </section>
  );
}
