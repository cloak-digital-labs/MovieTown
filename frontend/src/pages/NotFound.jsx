import { Link } from 'react-router-dom';
import { Clapperboard } from 'lucide-react';
import { useSEO } from '../lib/seo.js';

export default function NotFound() {
  useSEO({
    title: 'Page Not Found',
    description: 'The page you requested could not be found on MovieTown.',
    robots: 'noindex,follow',
    canonical: '/',
  });
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-14 text-center">
      <Clapperboard className="mb-4 h-12 w-12 text-brand-500" aria-hidden="true" />
      <p className="text-xs font-semibold uppercase tracking-widest text-brand-400">404</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-4xl">This scene does not exist</h1>
      <p className="mt-3 max-w-md text-sm text-zinc-400">
        The page you are looking for may have been moved, removed, or the address is incorrect.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-primary">Back to home</Link>
        <Link to="/movies" className="btn-secondary">Browse movies</Link>
      </div>
    </div>
  );
}
