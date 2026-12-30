import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { api } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';
import { useSEO } from '../lib/seo.js';
import MovieCard from '../components/MovieCard.jsx';
import { PageSkeleton } from '../components/Skeleton.jsx';

export default function Browse({ type = 'movie' }) {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [genres, setGenres] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const page = Number(params.get('page') || 1);
  const genre = params.get('genre') || '';
  const year = params.get('year') || '';
  const rating = params.get('rating') || '';
  useSEO(type === 'tv' ? 'TV Shows' : 'Movies');
  useEffect(() => { api('/api/catalog/genres').then((result) => setGenres(result.genres.filter((item) => item.mediaType === type))).catch(() => {}); }, [type]);
  useEffect(() => {
    setLoading(true); setError('');
    const query = new URLSearchParams({ type, page: String(page) });
    if (genre) query.set('genre', genre); if (year) query.set('year', year); if (rating) query.set('rating', rating);
    api(`/api/catalog/browse?${query}`).then(setData).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [type, page, genre, year, rating]);
  const update = (key, value) => { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); next.set('page', '1'); setParams(next); };
  if (loading && !data) return <PageSkeleton />;
  return <div className="mx-auto max-w-7xl px-5 pb-10 pt-28 sm:px-8">
    <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="mb-2 text-xs font-bold uppercase tracking-[.25em] text-brand-500">Explore MovieTown</p><h1 className="text-4xl font-black tracking-tight sm:text-5xl">{type === 'tv' ? t('tvShows') : t('movies')}</h1><p className="mt-3 max-w-xl text-sm leading-6 text-zinc-500">Handpicked discoveries, fresh releases and all-time favorites.</p></div><span className="text-sm text-zinc-500">{data?.totalResults?.toLocaleString() || 0} titles</span></div>
    <div className="mt-8 flex flex-wrap items-center gap-3 rounded-2xl border border-white/[.07] bg-panel/70 p-4"><SlidersHorizontal className="h-4 w-4 text-zinc-500" /><select value={genre} onChange={(e) => update('genre', e.target.value)} className="input-dark max-w-52 !py-2" aria-label="Genre"><option value="">All genres</option>{genres.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><input value={year} onChange={(e) => update('year', e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder={t('releaseYear')} className="input-dark max-w-36 !py-2" inputMode="numeric" /><select value={rating} onChange={(e) => update('rating', e.target.value)} className="input-dark max-w-40 !py-2" aria-label="Minimum rating"><option value="">Any rating</option><option value="7">7+</option><option value="8">8+</option><option value="9">9+</option></select>{(genre || year || rating) && <button onClick={() => setParams({})} className="text-xs font-semibold text-brand-400 hover:text-brand-500">{t('clear')}</button>}</div>
    {error ? <div className="mt-12 rounded-2xl border border-red-900/40 bg-red-950/20 p-8 text-center text-red-200">{error}</div> : <><div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">{data?.results?.map((item) => <MovieCard key={`${item.mediaType}-${item.id}`} item={item} showWatchlist={false} />)}</div>{!data?.results?.length && <div className="py-24 text-center"><h2 className="text-xl font-semibold">{t('noResults')}</h2><p className="mt-2 text-zinc-500">{t('tryDifferent')}</p></div>}{data?.totalPages > 1 && <div className="mt-12 flex items-center justify-center gap-4"><button disabled={page <= 1} onClick={() => update('page', String(page - 1))} className="btn-secondary !px-3"><ChevronLeft className="h-4 w-4" /></button><span className="text-sm text-zinc-400">Page {page} of {data.totalPages}</span><button disabled={page >= data.totalPages} onClick={() => update('page', String(page + 1))} className="btn-secondary !px-3"><ChevronRight className="h-4 w-4" /></button></div>}</>}
  </div>;
}
