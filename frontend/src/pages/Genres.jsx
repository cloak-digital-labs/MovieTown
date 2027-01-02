import { Link } from 'react-router-dom';
import { Clapperboard, Film, RefreshCw, Tv } from 'lucide-react';
import { useApi } from '../lib/hooks.js';
import { useSEO } from '../lib/seo.js';
import { LANGUAGES, OTT_FILTERS } from '../lib/format.js';
import PageHeader from '../components/PageHeader.jsx';
import StatePanel from '../components/StatePanel.jsx';
import Reveal from '../components/Reveal.jsx';

function ChipSection({ title, subtitle, items, renderHref, delay = 0 }) {
  return (
    <Reveal as="section" className="mt-9" delay={delay} y={16}>
      <div className="flex items-center gap-2.5">
        <span className="h-5 w-1 rounded-full bg-gradient-to-b from-brand-300 to-brand-600" aria-hidden="true" />
        <h2 className="section-title">{title}</h2>
      </div>
      {subtitle ? <p className="mt-1.5 pl-3.5 text-xs text-zinc-500">{subtitle}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {items.map((entry) => (
          <Link key={entry.key} to={renderHref(entry)} className="chip">
            {entry.label}
          </Link>
        ))}
      </div>
    </Reveal>
  );
}

function GenrePanelSkeleton() {
  return (
    <div className="card p-5">
      <div className="skeleton-shimmer h-5 w-36 rounded-full bg-ink-800" />
      <div className="mt-5 flex flex-wrap gap-2">
        {Array.from({ length: 10 }).map((_, index) => (
          <div key={index} className="skeleton-shimmer h-9 w-24 rounded-full bg-ink-800" />
        ))}
      </div>
    </div>
  );
}

export default function Genres() {
  useSEO({
    title: 'Genres',
    description: 'Browse movies and TV series by genre, language and OTT provider on MovieTown.',
    canonical: '/genres',
  });
  const { data, loading, error, reload } = useApi('/catalog/genres', { cacheMs: 300000 });

  return (
    <div className="container-page pb-12 pt-7 sm:pt-9">
      <PageHeader
        eyebrow="Discover"
        icon={Clapperboard}
        title="Genres & Categories"
        description="Jump into a genre, language collection, or OTT provider filter."
      />

      {loading ? (
        <div className="mt-8 grid gap-4 lg:grid-cols-2 sm:gap-5">
          <GenrePanelSkeleton />
          <GenrePanelSkeleton />
        </div>
      ) : error ? (
        <div className="mt-8">
          <StatePanel tone="error" title="Unable to load genres" description={error.message}>
            <button type="button" className="btn-primary" onClick={reload}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
          </StatePanel>
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:gap-5 lg:grid-cols-2">
            <Reveal as="section" className="card p-5 sm:p-6" aria-label="Movie genres" delay={0}>
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="icon-tile h-9 w-9 rounded-xl">
                    <Film className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h2 className="text-lg font-bold text-white">Movie Genres</h2>
                </div>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-zinc-400">
                  {(data?.genres?.movie || []).length}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {(data?.genres?.movie || []).map((genre) => (
                  <Link key={genre.id} to={`/movies?genre=${genre.id}`} className="chip">{genre.name}</Link>
                ))}
              </div>
            </Reveal>

            <Reveal as="section" className="card p-5 sm:p-6" aria-label="TV genres" delay={80}>
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="icon-tile h-9 w-9 rounded-xl">
                    <Tv className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h2 className="text-lg font-bold text-white">TV Series Genres</h2>
                </div>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-zinc-400">
                  {(data?.genres?.tv || []).length}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {(data?.genres?.tv || []).map((genre) => (
                  <Link key={genre.id} to={`/tv?genre=${genre.id}`} className="chip">{genre.name}</Link>
                ))}
              </div>
            </Reveal>
          </div>

          <ChipSection
            title="Languages & Industries"
            items={LANGUAGES.map((language) => ({ key: language.code, label: language.label, code: language.code }))}
            renderHref={(entry) => `/movies?language=${entry.code}`}
            delay={60}
          />

          <ChipSection
            title="OTT Categories"
            subtitle="Filtered using TMDB watch-provider metadata for India."
            items={OTT_FILTERS.map((provider) => ({ key: provider.id, label: provider.label, id: provider.id }))}
            renderHref={(entry) => `/movies?provider=${entry.id}`}
            delay={100}
          />
        </>
      )}
    </div>
  );
}
