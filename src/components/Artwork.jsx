import { useEffect, useState } from 'react';
import { Film } from 'lucide-react';
import { LogoMark } from './Logo.jsx';

export default function Artwork({ src, alt = '', title = '', className = '', eager = false }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) {
    return (
      <div className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-zinc-800 via-panel to-black ${className}`} role="img" aria-label={alt || title}>
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-brand-600/20 blur-3xl" />
        <LogoMark className="absolute left-4 top-4 h-7 w-7 opacity-60" />
        <div className="relative px-4 text-center">
          <Film className="mx-auto mb-3 h-7 w-7 text-brand-500" />
          <p className="line-clamp-3 text-sm font-semibold text-zinc-200">{title || alt || 'MovieTown'}</p>
        </div>
      </div>
    );
  }
  return <img src={src} alt={alt || title} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(true)} className={className} />;
}
