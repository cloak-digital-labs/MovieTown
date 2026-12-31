import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import MovieCard from './MovieCard.jsx';

function Row({ title, subtitle, items = [], viewAllTo }) {
  const scrollerRef = useRef(null);
  const [canScroll, setCanScroll] = useState({ left: false, right: false });

  const updateScrollState = useCallback(() => {
    const element = scrollerRef.current;
    if (!element) return;
    const maxScroll = element.scrollWidth - element.clientWidth;
    setCanScroll({
      left: element.scrollLeft > 4,
      right: maxScroll > 4 && element.scrollLeft < maxScroll - 4,
    });
  }, []);

  useEffect(() => {
    const element = scrollerRef.current;
    if (!element) return undefined;
    updateScrollState();
    element.addEventListener('scroll', updateScrollState, { passive: true });
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateScrollState) : null;
    observer?.observe(element);
    window.addEventListener('resize', updateScrollState);
    return () => {
      element.removeEventListener('scroll', updateScrollState);
      observer?.disconnect();
      window.removeEventListener('resize', updateScrollState);
    };
  }, [items.length, updateScrollState]);

  if (!items || items.length === 0) return null;

  const scrollByPage = (direction) => {
    const element = scrollerRef.current;
    if (!element) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    element.scrollBy({ left: direction * element.clientWidth * 0.85, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  return (
    <section className="container-page py-4 sm:py-5" aria-label={title}>
      <div className="mb-3 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="section-title">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-xs text-zinc-500">{subtitle}</p> : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {viewAllTo ? (
            <Link to={viewAllTo} className="inline-flex items-center gap-0.5 py-1.5 text-xs font-semibold text-brand-400 transition-colors hover:text-brand-500">
              View all
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : null}
          {canScroll.left || canScroll.right ? (
            <div className="hidden items-center gap-1.5 sm:flex">
              <button
                type="button"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-zinc-300 transition hover:border-white/20 hover:bg-white/[0.1] hover:text-white disabled:cursor-default disabled:opacity-30 disabled:hover:border-white/10 disabled:hover:bg-white/[0.04]"
                onClick={() => scrollByPage(-1)}
                disabled={!canScroll.left}
                aria-label={`Scroll ${title} left`}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-zinc-300 transition hover:border-white/20 hover:bg-white/[0.1] hover:text-white disabled:cursor-default disabled:opacity-30 disabled:hover:border-white/10 disabled:hover:bg-white/[0.04]"
                onClick={() => scrollByPage(1)}
                disabled={!canScroll.right}
                aria-label={`Scroll ${title} right`}
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>
      </div>
      <div
        ref={scrollerRef}
        className="-mx-4 flex snap-x gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 scrollbar-hide sm:mx-0 sm:gap-4 sm:px-0"
      >
        {items.map((item) => (
          <MovieCard
            key={`${item.mediaType}-${item.id}`}
            item={item}
            className="w-[145px] shrink-0 snap-start sm:w-[172px]"
          />
        ))}
      </div>
    </section>
  );
}

export default memo(Row);
