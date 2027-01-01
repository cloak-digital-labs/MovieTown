import { Link } from 'react-router-dom';
import { AlertTriangle, Film, Tv } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { useSEO } from '../lib/seo.js';
import { LANGUAGES, OTT_FILTERS } from '../lib/format.js';
import { Spinner } from '../components/Skeleton.jsx';

export default function Genres() {
  useSEO({
    title: 'Genres',
    description: 'Browse movies and TV series by genre, language and OTT provider on MovieTown.',
    canonical: '/genres',
  });
  const { data, loading, error, reload } = useApi('/catalog/genres', { cacheMs: 300000 });

  return (
    <div className="container-page pb-12 pt-6 sm:pt-8">
      <p className="text-xs font-semibold uppercase tracking-widest text-brand-400">Discover</p>
      <h1 className="mt-1 text-3xl font-black tracking-tight text-white sm:text-4xl">Genres &amp; Categories</h1>
      <p className="mt-2 max-w-2xl text-sm text-zinc-500">Jump into a genre, language collection, or OTT provider filter.</p>

      {loading ? (
        <Spinner label="Loading genres..." />
      ) : error ? (
        <div className="card mt-8 max-w-md p-8">
          <AlertTriangle className="mb-3 h-8 w-8 text-brand-500" aria-hidden="true" />
          <p className="text-sm text-zinc-300">{error.message}</p>
          <button type="button" className="btn-primary mt-4" onClick={reload}>Try again</button>
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:mt-8 sm:gap-5 lg:grid-cols-2">
            <section className="card p-4 sm:p-5" aria-label="Movie genres">
              <div className="mb-4 flex items-center gap-2">
                <Film className="h-5 w-5 text-brand-500" aria-hidden="true" />
                <h2 className="text-lg font-bold text-white">Movie Genres</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {(data?.genres?.movie || []).map((genre) => (
                  <Link key={genre.id} to={`/movies?genre=${genre.id}`} className="chip">{genre.name}</Link>
                ))}
              </div>
            </section>
            <section className="card p-4 sm:p-5" aria-label="TV genres">
              <div className="mb-4 flex items-center gap-2">
                <Tv className="h-5 w-5 text-brand-500" aria-hidden="true" />
                <h2 className="text-lg font-bold text-white">TV Series Genres</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {(data?.genres?.tv || []).map((genre) => (
                  <Link key={genre.id} to={`/tv?genre=${genre.id}`} className="chip">{genre.name}</Link>
                ))}
              </div>
            </section>
          </div>

          <section className="mt-8" aria-label="Popular languages">
            <h2 className="section-title">Languages &amp; Industries</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {LANGUAGES.map((language) => (
                <Link key={language.code} to={`/movies?language=${language.code}`} className="chip">
                  {language.label}
                </Link>
              ))}
            </div>
          </section>

          <section className="mt-8" aria-label="OTT providers">
            <h2 className="section-title">OTT Categories</h2>
            <p className="mt-1 text-xs text-zinc-500">Filtered using TMDB watch-provider metadata for India.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {OTT_FILTERS.map((provider) => (
                <Link key={provider.id} to={`/movies?provider=${provider.id}`} className="chip">
                  {provider.label}
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
