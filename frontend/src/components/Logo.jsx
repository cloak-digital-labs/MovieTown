import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';

export default function Logo({ onClick }) {
  return (
    <Link to="/" onClick={onClick} className="group inline-flex shrink-0 items-center gap-2" aria-label="MovieTown home">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white shadow-glow transition-transform duration-200 motion-safe:group-hover:scale-105">
        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
      </span>
      <span className="text-lg font-black tracking-tight text-white sm:text-xl">
        Movie<span className="text-brand-500">Town</span>
      </span>
    </Link>
  );
}
