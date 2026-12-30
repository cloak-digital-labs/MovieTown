import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Play, Star, Sparkles, Clapperboard, Tv } from 'lucide-react';
import { api, formatRuntime, mediaPath, watchPath } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';
import { useSEO } from '../lib/seo.js';
import Artwork from '../components/Artwork.jsx';
import Row from '../components/Row.jsx';
import { HeroSkeleton, RowSkeleton } from '../components/Skeleton.jsx';

function ContinueCard({ item }) {
  const progress = item.durationSeconds ? Math.min(100, (item.positionSeconds / item.durationSeconds) * 100) : 0;
  return <Link to={watchPath(item)} className="group w-72 shrink-0 overflow-hidden rounded-2xl border border-white/[.07] bg-panel card-shadow sm:w-80"><div className="relative aspect-video overflow-hidden"><Artwork src={item.posterPath} title={item.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /><div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" /><span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-brand-600/90 text-white opacity-90 shadow-glow transition group-hover:scale-110"><Play className="ml-0.5 h-5 w-5 fill-current" /></span><div className="absolute inset-x-0 bottom-0 h-1 bg-white/20"><div className="h-full bg-brand-500" style={{ width: `${progress}%` }} /></div></div><div className="p-4"><h3 className="truncate text-sm font-semibold">{item.title}</h3><p className="mt-1 text-xs text-zinc-500">{item.mediaType === 'tv' && item.seasonNumber ? `S${item.seasonNumber} · E${item.episodeNumber || 1}` : 'Resume playback'} · {Math.max(0, Math.round((item.durationSeconds - item.positionSeconds) / 60))} min left</p></div></Link>;
}

export default function Home() {
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useSEO();
  useEffect(() => { api('/api/catalog/home').then(setData).catch((err) => setError(err.message)); }, []);
  if (error) return <div className="flex min-h-[80vh] items-center justify-center px-6 pt-20 text-center"><div><Clapperboard className="mx-auto mb-4 h-10 w-10 text-brand-500" /><h1 className="text-2xl font-bold">The projector needs a moment</h1><p className="mt-2 text-zinc-500">{error}</p><button onClick={() => window.location.reload()} className="btn-primary mt-6">Try again</button></div></div>;
  if (!data) return <><HeroSkeleton /><div className="py-8"><RowSkeleton /><RowSkeleton /></div></>;
  const hero = data.hero;
  return (
    <div className="animate-fade-in">
      <section className="relative h-[76vh] min-h-[560px] overflow-hidden">
        <Artwork src={hero?.backdropPath} title={hero?.title} eager className="absolute inset-0 h-full w-full object-cover object-center" />
        <div className="hero-vignette absolute inset-0" />
        <div className="relative mx-auto flex h-full max-w-[1600px] items-end px-5 pb-24 sm:px-8 sm:pb-28">
          <div className="max-w-2xl animate-fade-up">
            <div className="mb-5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.25em] text-brand-400"><Sparkles className="h-4 w-4" />{t('heroKicker')}</div>
            <h1 className="text-balance text-5xl font-black leading-[.98] tracking-[-3px] text-white sm:text-7xl lg:text-8xl">{hero?.title}</h1>
            <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-zinc-300"><span className="flex items-center gap-1.5 font-semibold text-amber-300"><Star className="h-4 w-4 fill-current" />{Number(hero?.voteAverage || 0).toFixed(1)}</span><span>{hero?.year || hero?.releaseDate?.slice(0, 4)}</span><span className="rounded border border-white/20 px-1.5 py-0.5 text-[10px]">{hero?.ageRating || (hero?.mediaType === 'tv' ? 'TV' : 'HD')}</span><span>{formatRuntime(hero?.runtime)}</span></div>
            <p className="mt-5 line-clamp-3 max-w-xl text-sm leading-6 text-zinc-300 sm:text-base">{hero?.overview}</p>
            <div className="mt-8 flex flex-wrap gap-3"><Link to={watchPath(hero)} className="btn-primary"><Play className="h-4 w-4 fill-current" />{t('watchNow')}</Link><Link to={mediaPath(hero)} className="btn-secondary">{t('moreInfo')}<ArrowRight className="h-4 w-4" /></Link></div>
          </div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-ink to-transparent" />
        {data.catalogMode === 'demo' && <span className="absolute right-5 top-24 rounded-full border border-white/10 bg-black/40 px-3 py-1 text-[10px] uppercase tracking-wider text-zinc-400 backdrop-blur">Demo catalog</span>}
      </section>

      <div className="relative z-10 -mt-2 pb-4">
        <Row title={t('trending')} items={data.trending} to="/movies" />
        <Row title={t('popularMovies')} items={data.popular} to="/movies" />
        {data.continueWatching?.length > 0 && <section className="mx-auto max-w-[1600px] px-5 py-5 sm:px-8"><div className="mb-4 flex items-end justify-between"><h2 className="text-xl font-bold sm:text-2xl">{t('continueWatching')}</h2></div><div className="no-scrollbar flex gap-4 overflow-x-auto pb-3">{data.continueWatching.map((item) => <ContinueCard key={item.id} item={item} />)}</div></section>}
        <Row title={t('latestMovies')} items={data.latest} to="/movies" />
        <Row title={t('topRated')} items={data.topRated} to="/movies" />
        <Row title={t('popularTv')} items={data.popularTv} to="/tv" />
        <Row title={t('latestTv')} items={data.latestTv} to="/tv" />
        <Row title={t('recommended')} items={data.recommended} subtitle="Picked from what movie lovers are watching" />
        <section className="mx-auto max-w-[1600px] px-5 py-8 sm:px-8"><div className="mb-5 flex items-end justify-between"><div><h2 className="text-xl font-bold sm:text-2xl">{t('browseGenres')}</h2><p className="mt-1 text-sm text-zinc-500">Find a mood. Find a story.</p></div><Link to="/genres" className="text-xs font-semibold uppercase tracking-wider text-zinc-400 hover:text-brand-400">{t('viewAll')}</Link></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{(data.genres || []).slice(0, 10).map((genre, index) => <Link key={`${genre.mediaType}-${genre.id}`} to={`/search?genre=${genre.id}&type=${genre.mediaType === 'tv' ? 'tv' : 'movie'}`} className={`group relative overflow-hidden rounded-2xl border border-white/[.07] p-5 transition hover:-translate-y-1 hover:border-brand-500/50 ${index % 3 === 0 ? 'bg-gradient-to-br from-brand-950/70 to-panel' : index % 3 === 1 ? 'bg-gradient-to-br from-indigo-950/60 to-panel' : 'bg-gradient-to-br from-amber-950/50 to-panel'}`}><span className="text-sm font-semibold text-zinc-100 group-hover:text-white">{genre.name}</span><ArrowRight className="absolute bottom-4 right-4 h-4 w-4 text-zinc-500 transition group-hover:translate-x-1 group-hover:text-brand-400" /></Link>)}</div></section>
      </div>
    </div>
  );
}
