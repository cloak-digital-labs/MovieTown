import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';

export default function Logo({ onClick, className = '' }) {
  return (
    <Link
      to="/"
      onClick={onClick}
      className={`group inline-flex shrink-0 items-center gap-2.5 ${className}`}
      aria-label="MovieTown home"
    >
      <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border border-brand-200/40 bg-gradient-to-br from-brand-200 via-brand-500 to-brand-600 text-ink-950 shadow-glow-sm transition-transform duration-300 motion-safe:group-hover:-rotate-3 motion-safe:group-hover:scale-105">
        <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
        <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-white/25" aria-hidden="true" />
      </span>
      <span className="font-display text-[1.55rem] leading-none tracking-[0.06em] text-white sm:text-[1.7rem]">
        Movie<span className="text-brand-400">Town</span>
      </span>
    </Link>
  );
}
