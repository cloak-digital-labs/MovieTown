import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Calendar, ChevronDown, Clock, Play, Star, UserRound } from 'lucide-react';
import { api, formatDate, formatRuntime, mediaPath, watchPath } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useSEO } from '../lib/seo.js';
import Artwork from '../components/Artwork.jsx';
import WatchlistButton from '../components/WatchlistButton.jsx';
import Row from '../components/Row.jsx';
import { PageSkeleton } from '../components/Skeleton.jsx';

function Person({ person }) {
  const name = typeof person === 'string' ? person : person.name;
  const image = typeof person === 'object' ? person.profilePath : null;
  const character = typeof person === 'object' ? person.character : null;
  return <div className="flex min-w-36 items-center gap-3 rounded-2xl border border-white/[.07] bg-white/[.03] p-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-brand-700 to-zinc-800 text-xs font-bold">{image ? <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" /> : name?.split(' ').map((part) => part[0]).join('').slice(0, 2)}</div><div className="min-w-0"><p className="truncate text-sm font-medium text-zinc-200">{name}</p>{character && <p className="truncate text-xs text-zinc-500">{character}</p>}</div></div>;
}

export default function Details() {
  const { mediaType, id } = useParams();
  const { user } = useAuth();
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [activeSeason, setActiveSeason] = useState(null);
  const [seasonData, setSeasonData] = useState({});
  useSEO(item?.title, item?.overview, item?.backdropPath || item?.posterPath);
  useEffect(() => {
    setItem(null); setError(''); setActiveSeason(null); setSeasonData({});
    api(`/api/tmdb/${mediaType}/${id}`).then((data) => setItem(data.item)).catch((err) => setError(err.message));
  }, [mediaType, id]);
  useEffect(() => {
    if (!user) { setSaved(false); return; }
    api('/api/user/watchlist').then((data) => setSaved(data.items.some((entry) => entry.tmdbId === Number(id) && entry.mediaType === mediaType))).catch(() => {});
  }, [user, id, mediaType]);
  useEffect(() => {
    if (!item) return;
    const script = document.createElement('script'); script.type = 'application/ld+json'; script.dataset.seo = 'true';
    script.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': item.mediaType === 'tv' ? 'TVSeries' : 'Movie', name: item.title, image: item.backdropPath || item.posterPath, description: item.overview, ...(item.voteAverage ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: item.voteAverage, bestRating: 10 } } : {}) });
    document.head.appendChild(script); return () => script.remove();
  }, [item]);
  const loadSeason = async (season) => {
    const number = season.seasonNumber ?? season.season_number;
    setActiveSeason(activeSeason === number ? null : number);
    if (activeSeason === number || seasonData[number] || season.episodes) return;
    try { const data = await api(`/api/tmdb/tv/${id}/seasons/${number}`); setSeasonData((current) => ({ ...current, [number]: data.season })); } catch (err) { setSeasonData((current) => ({ ...current, [number]: { error: err.message } })); }
  };
  if (error) return <div className="flex min-h-[80vh] items-center justify-center px-6 pt-20 text-center"><div><h1 className="text-3xl font-bold">We couldn’t find that title</h1><p className="mt-3 text-zinc-500">{error}</p><Link to="/" className="btn-primary mt-6">Back to home</Link></div></div>;
  if (!item) return <PageSkeleton />;
  const firstSeason = item.seasons?.[0]?.seasonNumber ?? item.seasons?.[0]?.season_number ?? 1;
  return <div className="pb-8">
    <section className="relative min-h-[680px] overflow-hidden">
      <Artwork src={item.backdropPath} title={item.title} eager className="absolute inset-0 h-full w-full object-cover opacity-60" />
      <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/80 to-ink/20" /><div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/40" />
      <div className="relative mx-auto flex max-w-7xl flex-col gap-8 px-5 pb-16 pt-32 sm:px-8 md:flex-row md:items-end md:pt-40">
        <Artwork src={item.posterPath} title={item.title} eager className="aspect-[2/3] w-44 shrink-0 rounded-2xl object-cover shadow-card sm:w-56 md:w-64" />
        <div className="max-w-3xl animate-fade-up"><p className="mb-3 text-xs font-bold uppercase tracking-[.25em] text-brand-400">{item.mediaType === 'tv' ? 'TV Series' : 'Feature Film'}</p><h1 className="text-balance text-4xl font-black leading-tight tracking-[-2px] sm:text-6xl">{item.title}</h1><div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-zinc-300"><span className="flex items-center gap-1.5 font-semibold text-amber-300"><Star className="h-4 w-4 fill-current" />{Number(item.voteAverage || 0).toFixed(1)}<span className="font-normal text-zinc-500">/ 10</span></span><span className="flex items-center gap-1.5"><Calendar className="h-4 w-4 text-zinc-500" />{formatDate(item.releaseDate || item.firstAirDate)}</span>{item.runtime && <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-zinc-500" />{formatRuntime(item.runtime)}</span>}{item.ageRating && <span className="rounded border border-white/20 px-2 py-0.5 text-xs">{item.ageRating}</span>}</div><div className="mt-4 flex flex-wrap gap-2">{item.genres?.map((genre) => <Link key={genre.id} to={`/search?genre=${genre.id}&type=${item.mediaType}`} className="rounded-full bg-white/[.07] px-3 py-1 text-xs text-zinc-300 hover:bg-brand-600/30 hover:text-brand-400">{genre.name}</Link>)}</div><p className="mt-6 max-w-2xl text-sm leading-7 text-zinc-300 sm:text-base">{item.overview}</p><div className="mt-8 flex flex-wrap items-center gap-3"><Link to={watchPath(item, item.mediaType === 'tv' ? firstSeason : undefined, 1)} className="btn-primary"><Play className="h-4 w-4 fill-current" />Play</Link><WatchlistButton item={item} initialSaved={saved} onChange={setSaved} /><span className="ml-1 text-xs text-zinc-500">{saved ? 'In your watchlist' : 'Add to your watchlist'}</span></div></div>
      </div>
    </section>
    <div className="mx-auto max-w-7xl px-5 sm:px-8">
      <section className="grid gap-8 border-b border-white/[.07] py-10 md:grid-cols-[1fr_1.4fr]"><div><h2 className="text-xl font-bold">Cast & crew</h2><p className="mt-2 text-sm text-zinc-500">{item.director ? `${item.mediaType === 'tv' ? 'Created by' : 'Directed by'} ${item.director}` : 'MovieTown discovery'}</p></div><div className="flex flex-wrap gap-3">{item.cast?.length ? item.cast.map((person, index) => <Person key={person.id || person || index} person={person} />) : <p className="text-sm text-zinc-500">Cast information will appear when TMDB is connected.</p>}</div></section>
      {item.mediaType === 'tv' && <section className="py-10"><div className="mb-5"><h2 className="text-2xl font-bold">Seasons & episodes</h2><p className="mt-1 text-sm text-zinc-500">Choose a season to explore its episodes.</p></div><div className="space-y-3">{item.seasons?.map((season) => { const number = season.seasonNumber ?? season.season_number; const expanded = activeSeason === number; const details = seasonData[number] || season; return <div key={season.id || number} className="overflow-hidden rounded-2xl border border-white/[.08] bg-panel/60"><button onClick={() => loadSeason(season)} className="flex w-full items-center justify-between gap-4 p-5 text-left hover:bg-white/[.03]"><div><h3 className="font-semibold">{season.name || `Season ${number}`}</h3><p className="mt-1 text-xs text-zinc-500">{season.episodeCount || season.episodes?.length || 'Episodes'} episodes{season.airDate ? ` · ${formatDate(season.airDate)}` : ''}</p></div><ChevronDown className={`h-5 w-5 text-zinc-500 transition ${expanded ? 'rotate-180' : ''}`} /></button>{expanded && <div className="border-t border-white/[.07] p-4">{details.error ? <p className="text-sm text-red-300">{details.error}</p> : <div className="grid gap-3 md:grid-cols-2">{details.episodes?.map((episode) => <Link key={episode.id || episode.episodeNumber} to={watchPath(item, number, episode.episodeNumber)} className="group flex gap-3 rounded-xl bg-white/[.03] p-3 hover:bg-white/[.07]"><div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-lg"><Artwork src={episode.stillPath || item.posterPath} title={episode.name} className="h-full w-full object-cover" /><span className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 group-hover:opacity-100"><Play className="h-5 w-5 fill-white" /></span></div><div className="min-w-0 py-1"><p className="text-xs font-semibold text-brand-400">E{episode.episodeNumber}</p><h4 className="mt-1 truncate text-sm font-medium">{episode.name}</h4><p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-500">{episode.overview}</p></div></Link>)}</div>}</div>}</div>; })}</div></section>}
      {item.similar?.length > 0 && <div className="-mx-5 sm:-mx-8"><Row title="More like this" items={item.similar} /></div>}
    </div>
  </div>;
}
