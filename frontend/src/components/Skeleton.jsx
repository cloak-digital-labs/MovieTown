export function PosterSkeleton() {
  return (
    <div className="w-[145px] shrink-0 sm:w-[172px]">
      <div className="skeleton-shimmer aspect-[2/3] w-full rounded-xl bg-ink-800" />
      <div className="skeleton-shimmer mt-2.5 h-3.5 w-4/5 rounded bg-ink-800" />
      <div className="skeleton-shimmer mt-1.5 h-3 w-1/3 rounded bg-ink-800" />
    </div>
  );
}

export function RowSkeleton() {
  return (
    <div className="container-page py-4 sm:py-5">
      <div className="skeleton-shimmer mb-3.5 h-6 w-48 rounded bg-ink-800" />
      <div className="flex gap-3 overflow-hidden sm:gap-4">
        {Array.from({ length: 7 }).map((_, index) => <PosterSkeleton key={index} />)}
      </div>
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <div className="relative min-h-[420px] w-full overflow-hidden bg-ink-900 sm:min-h-[560px] lg:min-h-[640px]">
      <div className="skeleton-shimmer absolute inset-0" />
      <div className="container-page relative flex min-h-[420px] flex-col justify-end pb-10 sm:min-h-[560px] sm:pb-12 lg:min-h-[640px]">
        <div className="skeleton-shimmer h-4 w-28 rounded bg-ink-800" />
        <div className="skeleton-shimmer mt-4 h-10 w-2/3 max-w-xl rounded bg-ink-800 sm:h-12" />
        <div className="skeleton-shimmer mt-3 h-4 w-full max-w-lg rounded bg-ink-800" />
        <div className="skeleton-shimmer mt-2 h-4 w-4/5 max-w-md rounded bg-ink-800" />
        <div className="mt-6 flex flex-wrap gap-3">
          <div className="skeleton-shimmer h-11 w-36 rounded-lg bg-ink-800" />
          <div className="skeleton-shimmer h-11 w-32 rounded-lg bg-ink-800" />
        </div>
      </div>
    </div>
  );
}

export function GridSkeleton({ count = 12 }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 md:gap-5 lg:grid-cols-5 xl:grid-cols-6">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="w-full">
          <div className="skeleton-shimmer aspect-[2/3] w-full rounded-xl bg-ink-800" />
          <div className="skeleton-shimmer mt-2.5 h-3.5 w-4/5 rounded bg-ink-800" />
          <div className="skeleton-shimmer mt-1.5 h-3 w-1/3 rounded bg-ink-800" />
        </div>
      ))}
    </div>
  );
}

export function Spinner({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-zinc-400" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-brand-500" aria-hidden="true" />
      {label}
    </div>
  );
}
