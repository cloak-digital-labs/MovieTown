import { Link } from 'react-router-dom';
import { Clapperboard, Compass, Home } from 'lucide-react';
import { useSEO } from '../lib/seo.js';

export default function NotFound() {
  useSEO({
    title: 'Page Not Found',
    description: 'The page you requested could not be found on MovieTown.',
    robots: 'noindex,follow',
    canonical: '/',
  });
  return (
    <div className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute left-1/2 top-0 h-80 w-80 -translate-x-1/2 rounded-full bg-brand/10 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-20 top-24 h-64 w-64 rounded-full bg-ember-500/10 blur-3xl"
        aria-hidden="true"
      />
      <div className="container-page relative flex min-h-[64vh] flex-col items-center justify-center py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-brand/25 bg-brand/10 text-brand-300">
          <Clapperboard className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-5 font-display text-[6.5rem] leading-none tracking-[0.04em] text-gradient-gold sm:text-[8.5rem]">
          404
        </p>
        <p className="eyebrow mt-1">Scene not found</p>
        <h1 className="mt-2 font-display text-4xl leading-none tracking-wide text-white sm:text-5xl">
          This scene does not exist
        </h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-zinc-400">
          The page you are looking for may have been moved, removed, or the address is incorrect.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-2.5 sm:gap-3">
          <Link to="/" className="btn-primary">
            <Home className="h-4 w-4" aria-hidden="true" />
            Back to home
          </Link>
          <Link to="/movies" className="btn-secondary">
            <Compass className="h-4 w-4" aria-hidden="true" />
            Browse movies
          </Link>
        </div>
      </div>
    </div>
  );
}
