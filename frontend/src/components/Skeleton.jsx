export function PosterSkeleton() {
  return (
    <div className="w-[148px] shrink-0 sm:w-[176px] lg:w-[188px]">
      <div className="skeleton-shimmer aspect-[2/3] w-full rounded-2xl bg-ink-800" />
      <div className="skeleton-shimmer mt-3 h-3.5 w-4/5 rounded-full bg-ink-800" />
      <div className="skeleton-shimmer mt-2 h-3 w-1/3 rounded-full bg-ink-800" />
    </div>
  );
}

export function RowSkeleton() {
  return (
    <div className="container-page py-5 sm:py-6">
      <div className="mb-4 flex items-center gap-2.5">
        <div className="h-5 w-1 rounded-full bg-ink-700 sm:h-6" />
        <div className="skeleton-shimmer h-6 w-48 rounded-full bg-ink-800" />
      </div>
      <div className="flex gap-3 overflow-hidden sm:gap-4">
        {Array.from({ length: 7 }).map((_, index) => <PosterSkeleton key={index} />)}
      </div>
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <div className="relative min-h-[500px] w-full overflow-hidden bg-ink-900 sm:min-h-[600px] lg:min-h-[690px]">
      <div className="skeleton-shimmer absolute inset-0" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/50 to-transparent" />
      <div className="container-page relative flex min-h-[500px] flex-col justify-end pb-12 pt-24 sm:min-h-[600px] sm:pb-16 lg:min-h-[690px]">
        <div className="skeleton-shimmer h-7 w-36 rounded-full bg-ink-800" />
        <div className="skeleton-shimmer mt-4 h-12 w-2/3 max-w-xl rounded-2xl bg-ink-800 sm:h-16" />
        <div className="skeleton-shimmer mt-4 h-4 w-40 rounded-full bg-ink-800" />
        <div className="skeleton-shimmer mt-4 h-4 w-full max-w-lg rounded-full bg-ink-800" />
        <div className="skeleton-shimmer mt-2 h-4 w-4/5 max-w-md rounded-full bg-ink-800" />
        <div className="mt-7 flex flex-wrap gap-3">
          <div className="skeleton-shimmer h-12 w-36 rounded-full bg-ink-800" />
          <div className="skeleton-shimmer h-12 w-32 rounded-full bg-ink-800" />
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
          <div className="skeleton-shimmer aspect-[2/3] w-full rounded-2xl bg-ink-800" />
          <div className="skeleton-shimmer mt-3 h-3.5 w-4/5 rounded-full bg-ink-800" />
          <div className="skeleton-shimmer mt-2 h-3 w-1/3 rounded-full bg-ink-800" />
        </div>
      ))}
    </div>
  );
}

export function Spinner({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-10 text-sm text-zinc-400" role="status">
      <span
        className="h-5 w-5 animate-spin rounded-full border-2 border-white/15 border-t-brand-500"
        aria-hidden="true"
      />
      {label}
    </div>
  );
}
