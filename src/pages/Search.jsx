import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, SlidersHorizontal, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { useI18n } from '../lib/i18n.jsx';
import { useSEO } from '../lib/seo.js';
import MovieCard from '../components/MovieCard.jsx';
import { PageSkeleton } from '../components/Skeleton.jsx';

const languages = [['', 'Any'], ['en', 'English'], ['hi', 'Hindi'], ['pa', 'Punjabi'], ['es', 'Spanish'], ['fr', 'French'], ['ko', 'Korean'], ['ja', 'Japanese']];
export default function Search() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const [form, setForm] = useState({ q: params.get('q') || '', type: params.get('type') || 'all', genre: params.get('genre') || '', year: params.get('year') || '', language: params.get('language') || '', rating: params.get('rating') || '' });
  const [genres, setGenres] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useSEO('Search');
  useEffect(() => { api('/api/catalog/genres').then((result) => setGenres(result.genres)).catch(() => {}); }, []);
  const queryString = params.toString();
  useEffect(() => {
    setLoading(true); setError('');
    api(`/api/catalog/browse?${queryString || 'type=all'}`).then(setData).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [queryString]);
  useEffect(() => { setForm({ q: params.get('q') || '', type: params.get('type') || 'all', genre: params.get('genre') || '', year: params.get('year') || '', language: params.get('language') || '', rating: params.get('rating') || '' }); }, [queryString]);
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const submit = (event) => { event.preventDefault(); const next = new URLSearchParams(); Object.entries(form).forEach(([key, value]) => { if (value && !(key === 'type' && value === 'all')) next.set(key, value); }); setParams(next); };
  const clear = () => { setForm({ q: '', type: 'all', genre: '', year: '', language: '', rating: '' }); setParams({}); };
  return <div className="mx-auto max-w-7xl px-5 pb-12 pt-28 sm:px-8">
    <div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[.25em] text-brand-500">Search the collection</p><h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">{t('searchTitle')}</h1></div>
    <form onSubmit={submit} className="mt-8 rounded-3xl border border-white/[.08] bg-panel/80 p-5 shadow-card sm:p-6"><div className="flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><SearchIcon className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-500" /><input value={form.q} onChange={(e) => change('q', e.target.value)} placeholder={t('searchPlaceholder')} className="input-dark !py-3.5 !pl-12" /></div><button className="btn-primary" type="submit">{t('search')}</button></div><div className="mt-5 grid gap-4 border-t border-white/[.07] pt-5 sm:grid-cols-2 lg:grid-cols-5"><label><span className="label">{t('type')}</span><select value={form.type} onChange={(e) => change('type', e.target.value)} className="input-dark !py-2.5"><option value="all">{t('all')}</option><option value="movie">{t('movie')}</option><option value="tv">{t('tv')}</option></select></label><label><span className="label">{t('genres')}</span><select value={form.genre} onChange={(e) => change('genre', e.target.value)} className="input-dark !py-2.5"><option value="">{t('any')}</option>{genres.map((genre) => <option key={`${genre.mediaType}-${genre.id}`} value={genre.id}>{genre.name} · {genre.mediaType === 'tv' ? 'TV' : 'Movie'}</option>)}</select></label><label><span className="label">{t('releaseYear')}</span><input value={form.year} onChange={(e) => change('year', e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="2024" className="input-dark !py-2.5" inputMode="numeric" /></label><label><span className="label">{t('language')}</span><select value={form.language} onChange={(e) => change('language', e.target.value)} className="input-dark !py-2.5">{languages.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label><span className="label">{t('rating')}</span><select value={form.rating} onChange={(e) => change('rating', e.target.value)} className="input-dark !py-2.5"><option value="">{t('any')}</option><option value="7">7+</option><option value="8">8+</option><option value="9">9+</option></select></label></div><div className="mt-5 flex items-center justify-between"><span className="flex items-center gap-2 text-xs text-zinc-500"><SlidersHorizontal className="h-3.5 w-3.5" />Refine your discovery</span><button type="button" onClick={clear} className="flex items-center gap-1 text-xs font-semibold text-brand-400 hover:text-brand-500"><X className="h-3.5 w-3.5" />{t('clear')}</button></div></form>
    <div className="mt-10">{loading ? <PageSkeleton /> : error ? <div className="rounded-2xl border border-red-900/40 bg-red-950/20 p-8 text-center text-red-200">{error}</div> : <><div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-semibold">{data?.totalResults?.toLocaleString() || 0} results</h2>{data?.catalogMode === 'demo' && <span className="text-xs text-zinc-600">Demo catalog</span>}</div><div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">{data?.results?.map((item) => <MovieCard key={`${item.mediaType}-${item.id}`} item={item} showWatchlist={false} />)}</div>{!data?.results?.length && <div className="py-20 text-center"><SearchIcon className="mx-auto mb-4 h-10 w-10 text-zinc-700" /><h2 className="text-xl font-semibold">{t('noResults')}</h2><p className="mt-2 text-zinc-500">{t('tryDifferent')}</p></div>}</>}</div>
  </div>;
}
