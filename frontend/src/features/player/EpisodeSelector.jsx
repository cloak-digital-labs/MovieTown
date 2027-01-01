import { memo, useEffect, useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import { api } from '../../lib/api.js';
import { formatDate } from '../../lib/format.js';
import Artwork from '../../components/Artwork.jsx';
import Select from '../../components/Select.jsx';

function EpisodeSelector({ tmdbId, seasons = [], selectedSeason, selectedEpisode, onSelect }) {
  const usableSeasons = seasons.filter((season) => season.episodeCount > 0 || season.seasonNumber > 0);
  const [episodes, setEpisodes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!tmdbId || !selectedSeason) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    api.get(`/catalog/tv/${tmdbId}/season/${selectedSeason}`, { cacheMs: 300000 })
      .then((data) => {
        if (active) setEpisodes(data?.season?.episodes || []);
      })
      .catch((requestError) => {
        if (!active) return;
        setEpisodes([]);
        setError(requestError.message || 'Unable to load episodes.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tmdbId, selectedSeason, reloadKey]);

  if (!usableSeasons.length) return null;

  return (
    <section className="card overflow-hidden" aria-label="Episodes">
      <div className="border-b border-white/[0.06] p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-white">Episodes</h2>
          <label id="seasonSelectLabel" className="sr-only" htmlFor="seasonSelect">Season</label>
          <Select
            id="seasonSelect"
            labelledBy="seasonSelectLabel"
            className="h-9 w-auto min-w-[140px] py-1.5 text-xs"
            value={selectedSeason}
            minMenuWidth={200}
            options={usableSeasons.map((season) => ({
              value: season.seasonNumber,
              label: season.name || `Season ${season.seasonNumber}`,
            }))}
            onChange={(next) => onSelect?.(Number(next), 1)}
          />
        </div>
      </div>

      <div className="max-h-[560px] overflow-y-auto p-2">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-xs text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-brand-500" aria-hidden="true" />
            Loading episodes...
          </div>
        ) : error ? (
          <div className="px-3 py-8 text-center">
            <p className="text-xs text-zinc-400">{error}</p>
            <button type="button" className="btn-secondary mt-3 py-1.5 text-xs" onClick={() => setReloadKey((value) => value + 1)}>
              Retry
            </button>
          </div>
        ) : episodes.length === 0 ? (
          <p className="px-3 py-8 text-center text-xs text-zinc-500">No episodes found for this season.</p>
        ) : (
          <ul className="space-y-1">
            {episodes.map((episode) => {
              const active = episode.episodeNumber === selectedEpisode;
              return (
                <li key={episode.episodeNumber}>
                  <button
                    type="button"
                    onClick={() => onSelect?.(selectedSeason, episode.episodeNumber)}
                    aria-pressed={active}
                    className={`flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors ${
                      active ? 'bg-brand/15 ring-1 ring-brand/50' : 'hover:bg-white/[0.05]'
                    }`}
                  >
                    {episode.stillPath ? (
                      <Artwork
                        path={episode.stillPath}
                        size="w300"
                        title={episode.name}
                        className="hidden h-14 w-24 shrink-0 rounded-md object-cover sm:block"
                      />
                    ) : null}
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                      active ? 'bg-brand text-white' : 'bg-ink-800 text-zinc-300'
                    }`}
                    >
                      {active ? <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" /> : episode.episodeNumber}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-zinc-100">
                        E{episode.episodeNumber} · {episode.name}
                      </span>
                      <span className="block text-[11px] text-zinc-500">
                        {[formatDate(episode.airDate), episode.runtime ? `${episode.runtime}m` : null].filter(Boolean).join(' · ') || 'Air date unavailable'}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

export default memo(EpisodeSelector);
