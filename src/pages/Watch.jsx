import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Expand, Loader2, Play, RefreshCw } from 'lucide-react';
import { api, watchPath } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useSEO } from '../lib/seo.js';
import Artwork from '../components/Artwork.jsx';

export default function Watch() {
  const { mediaType, id } = useParams();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const [item, setItem] = useState(null);
  const [sources, setSources] = useState([]);
  const [selected, setSelected] = useState(0);
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [playerError, setPlayerError] = useState('');
  const [progress, setProgress] = useState(null);
  const playerRef = useRef(null);
  const videoRef = useRef(null);
  const lastSaved = useRef(0);
  const season = params.get('season');
  const episode = params.get('episode');
  useSEO(item ? `Watch ${item.title}` : 'Watch');
  useEffect(() => {
    setItem(null); setError(''); setPlayerError(''); setSelected(0); setRetry(0);
    Promise.all([api(`/api/tmdb/${mediaType}/${id}`), api('/api/embed/sources')]).then(([details, embeds]) => {
      setItem(details.item);
      const trailerSources = (details.item.videos || []).filter((video) => video.official || video.key).slice(0, 1).map((video, index) => ({ id: `trailer-${video.key}`, name: `Official trailer · ${video.name || 'YouTube'}`, url: `https://www.youtube.com/embed/${video.key}`, priority: -1 }));
      setSources([...trailerSources, ...embeds.sources]);
    }).catch((err) => setError(err.message));
    if (user) api('/api/user/continue').then((data) => {
      const current = data.items.find((entry) => entry.tmdbId === Number(id) && entry.mediaType === mediaType && (entry.seasonNumber === (season ? Number(season) : null)) && (entry.episodeNumber === (episode ? Number(episode) : null)));
      if (current) setProgress(current);
    }).catch(() => {});
  }, [mediaType, id, user, season, episode]);
  useEffect(() => {
    if (!user || !item) return;
    api('/api/user/history', { method: 'POST', body: { tmdbId: Number(id), mediaType, title: item.title, posterPath: item.posterPath } }).catch(() => {});
  }, [item?.id, user]);
  const current = sources[selected];
  const isDirect = current && /\.(mp4|webm|ogg)$/i.test(current.url.split('?')[0]);
  const saveProgress = async (position, duration, completed = false) => {
    if (!user || !item || !duration) return;
    try { const data = await api('/api/user/progress', { method: 'PUT', body: { tmdbId: Number(id), mediaType, title: item.title, posterPath: item.posterPath, seasonNumber: season ? Number(season) : null, episodeNumber: episode ? Number(episode) : null, positionSeconds: position, durationSeconds: duration, completed } }); setProgress(data.item); } catch { /* Playback continues if progress is unavailable. */ }
  };
  const onTimeUpdate = () => {
    const video = videoRef.current; if (!video || !video.duration) return;
    if (Date.now() - lastSaved.current > 5000) { lastSaved.current = Date.now(); saveProgress(video.currentTime, video.duration, video.currentTime / video.duration > .95); }
  };
  const onLoadedMetadata = () => {
    setLoading(false); setPlayerError('');
    if (progress && !progress.completed && videoRef.current && progress.positionSeconds > 0.5 && progress.positionSeconds < videoRef.current.duration - 1) videoRef.current.currentTime = progress.positionSeconds;
  };
  const fullscreen = async () => { try { if (playerRef.current?.requestFullscreen) await playerRef.current.requestFullscreen(); else if (videoRef.current?.requestFullscreen) await videoRef.current.requestFullscreen(); } catch { setPlayerError('Fullscreen is not available in this browser.'); } };
  if (error) return <div className="flex min-h-[80vh] items-center justify-center px-6 pt-20 text-center"><div><AlertTriangle className="mx-auto mb-4 h-10 w-10 text-brand-500" /><h1 className="text-2xl font-bold">Unable to load this title</h1><p className="mt-2 text-zinc-500">{error}</p><Link to={`/title/${mediaType}/${id}`} className="btn-primary mt-6">Back to details</Link></div></div>;
  if (!item) return <div className="flex min-h-[80vh] items-center justify-center pt-20"><Loader2 className="h-8 w-8 animate-spin text-brand-500" /></div>;
  return <div className="mx-auto max-w-7xl px-4 pb-10 pt-24 sm:px-8">
    <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><Link to={`/title/${mediaType}/${id}`} className="text-xs font-semibold uppercase tracking-wider text-brand-400 hover:text-brand-500">← Back to details</Link><h1 className="mt-2 text-2xl font-bold sm:text-3xl">{item.title}{season && <span className="ml-3 text-base font-normal text-zinc-500">S{season} · E{episode || 1}</span>}</h1></div><span className="text-xs text-zinc-500">Authorized embed player</span></div>
    <div ref={playerRef} className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black shadow-card">
      {loading && <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-panel"><Loader2 className="h-9 w-9 animate-spin text-brand-500" /><p className="mt-4 text-sm text-zinc-400">Loading authorized player…</p></div>}
      {playerError && <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-panel px-6 text-center"><AlertTriangle className="mb-4 h-8 w-8 text-brand-500" /><p className="max-w-md text-sm text-zinc-300">{playerError}</p><button onClick={() => { setRetry((value) => value + 1); setPlayerError(''); setLoading(true); }} className="btn-secondary mt-5"><RefreshCw className="h-4 w-4" />Retry</button></div>}
      {current ? isDirect ? <video ref={videoRef} key={`${current.url}-${retry}`} src={current.url} controls playsInline preload="metadata" poster={item.backdropPath || item.posterPath} onLoadStart={() => setLoading(true)} onLoadedMetadata={onLoadedMetadata} onCanPlay={() => setLoading(false)} onTimeUpdate={onTimeUpdate} onPause={() => { const video = videoRef.current; if (video?.duration) saveProgress(video.currentTime, video.duration, video.currentTime / video.duration > .95); }} onEnded={() => saveProgress(videoRef.current?.currentTime || 0, videoRef.current?.duration || 0, true)} onError={() => { setLoading(false); setPlayerError('This source could not be loaded. Try another source.'); }} className="h-full w-full" /> : <iframe key={`${current.url}-${retry}`} src={current.url} title={`${item.title} — ${current.name}`} className="h-full w-full" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen onLoad={() => { setLoading(false); setPlayerError(''); }} onError={() => { setLoading(false); setPlayerError('This embed could not be loaded. Try another source.'); }} /> : <div className="flex h-full flex-col items-center justify-center px-6 text-center"><AlertTriangle className="mb-4 h-9 w-9 text-brand-500" /><h2 className="text-lg font-semibold">No authorized source is active</h2><p className="mt-2 max-w-md text-sm leading-6 text-zinc-500">An administrator can add a licensed embed URL from the admin dashboard. MovieTown does not scrape or bypass third-party players.</p></div>}
      <button onClick={fullscreen} title="Fullscreen" className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-brand-600"><Expand className="h-4 w-4" /></button>
    </div>
    <div className="mt-6 flex flex-col justify-between gap-5 lg:flex-row"><div><h2 className="text-sm font-semibold text-zinc-200">Playback sources</h2><p className="mt-1 text-xs text-zinc-500">Switch sources if one is unavailable. Quality is managed by the provider.</p></div><div className="flex flex-wrap gap-2">{sources.map((source, index) => <button key={source.id || source.url} onClick={() => { setSelected(index); setRetry(0); setLoading(true); setPlayerError(''); }} className={`rounded-xl border px-4 py-2 text-xs font-semibold ${selected === index ? 'border-brand-500 bg-brand-600/20 text-brand-400' : 'border-white/10 bg-white/[.04] text-zinc-400 hover:border-white/25 hover:text-white'}`}>Source {index + 1} · {source.name}</button>)}</div></div>
    <div className="mt-8 grid gap-6 rounded-2xl border border-white/[.07] bg-panel/50 p-5 sm:grid-cols-[160px_1fr]"><Artwork src={item.posterPath} title={item.title} className="aspect-[2/3] w-32 rounded-xl object-cover sm:w-full" /><div><h2 className="text-xl font-bold">{item.title}</h2><p className="mt-2 text-sm leading-6 text-zinc-400">{item.overview}</p><p className="mt-4 text-xs text-zinc-600">Demo sources use open-license or sample media. Add your licensed movie or episode embeds in Admin → Embed sources.</p></div></div>
  </div>;
}
