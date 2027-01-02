import { memo, useState } from 'react';
import { Film } from 'lucide-react';
import { imageSrcSet, imageUrl } from '../lib/api.js';

const DEFAULT_SIZES = {
  w92: '92px',
  w154: '154px',
  w185: '(min-width: 640px) 185px, 96px',
  w300: '(min-width: 768px) 300px, 160px',
  w342: '(min-width: 1280px) 200px, (min-width: 768px) 24vw, 46vw',
  w500: '(min-width: 1024px) 500px, (min-width: 640px) 50vw, 46vw',
  w780: '100vw',
  w1280: '100vw',
};

function Artwork({
  path,
  size = 'w500',
  sizes,
  alt = '',
  title = '',
  className = '',
  loading = 'lazy',
  fetchPriority,
}) {
  const src = imageUrl(path, size);
  const srcSet = imageSrcSet(path, size);
  const [failedSrc, setFailedSrc] = useState(null);
  const failed = !src || failedSrc === src;

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-ink-800 via-ink-850 to-brand-800/25 text-zinc-500 ${className}`}
        role="img"
        aria-label={alt || title || 'Artwork unavailable'}
      >
        <div className="flex flex-col items-center gap-2 p-3 text-center">
          <Film className="h-7 w-7 text-brand-400/70" aria-hidden="true" />
          {title ? <span className="line-clamp-2 text-[11px] font-semibold text-zinc-400">{title}</span> : null}
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      srcSet={srcSet || undefined}
      sizes={srcSet ? (sizes || DEFAULT_SIZES[size] || '100vw') : undefined}
      alt={alt || title || 'Poster'}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      draggable={false}
      className={className}
      onError={() => setFailedSrc(src)}
    />
  );
}

export default memo(Artwork);
