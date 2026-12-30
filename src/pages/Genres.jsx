import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Clapperboard, Tv } from 'lucide-react';
import { api } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';
import { useSEO } from '../lib/seo.js';
import { PageSkeleton } from '../components/Skeleton.jsx';

export default function Genres() {
  const { t } = useI18n();
  const [genres, setGenres] = useState(null);
  useSEO('Genres');
  useEffect(() => { api('/api/catalog/genres').then((data) => setGenres(data.genres)).catch(() => setGenres([])); }, []);
  if (!genres) return <PageSkeleton />;
  return <div className="mx-auto max-w-7xl px-5 pb-12 pt-28 sm:px-8"><p className="text-xs font-bold uppercase tracking-[.25em] text-brand-500">Find your mood</p><h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">{t('genres')}</h1><p className="mt-3 text-zinc-500">From pulse-pounding thrillers to stories that stay with you.</p><div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{genres.map((genre, index) => <Link key={`${genre.mediaType}-${genre.id}`} to={`/search?genre=${genre.id}&type=${genre.mediaType === 'tv' ? 'tv' : 'movie'}`} className={`group relative min-h-36 overflow-hidden rounded-3xl border border-white/[.07] p-6 transition hover:-translate-y-1 hover:border-brand-500/60 ${index % 4 === 0 ? 'bg-gradient-to-br from-brand-950/80 via-panel to-panel' : index % 4 === 1 ? 'bg-gradient-to-br from-indigo-950/70 via-panel to-panel' : index % 4 === 2 ? 'bg-gradient-to-br from-amber-950/60 via-panel to-panel' : 'bg-gradient-to-br from-cyan-950/60 via-panel to-panel'}`}><div className="flex items-start justify-between">{genre.mediaType === 'tv' ? <Tv className="h-6 w-6 text-brand-400" /> : <Clapperboard className="h-6 w-6 text-brand-400" />}<ArrowUpRight className="h-5 w-5 text-zinc-600 transition group-hover:text-brand-400" /></div><h2 className="mt-8 text-xl font-bold">{genre.name}</h2><p className="mt-1 text-xs uppercase tracking-wider text-zinc-500">{genre.mediaType === 'tv' ? 'TV Shows' : 'Movies'}</p></Link>)}</div></div>;
}
