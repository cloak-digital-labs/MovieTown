export function CardSkeleton({ wide = false }) {
  return <div className={`skeleton shrink-0 rounded-2xl ${wide ? 'h-44 w-80' : 'aspect-[2/3] w-40 sm:w-44 lg:w-48'}`} />;
}
export function RowSkeleton({ count = 6, wide = false }) {
  return <div className="flex gap-4 overflow-hidden">{Array.from({ length: count }, (_, index) => <CardSkeleton key={index} wide={wide} />)}</div>;
}
export function HeroSkeleton() {
  return <div className="relative h-[72vh] min-h-[520px] w-full"><div className="skeleton absolute inset-0" /><div className="absolute bottom-24 left-6 max-w-xl space-y-5 sm:left-12"><div className="skeleton h-4 w-40 rounded" /><div className="skeleton h-16 w-full max-w-lg rounded-xl" /><div className="skeleton h-4 w-full max-w-md rounded" /><div className="flex gap-3"><div className="skeleton h-12 w-32 rounded-xl" /><div className="skeleton h-12 w-32 rounded-xl" /></div></div></div>;
}
export function PageSkeleton() {
  return <div className="mx-auto max-w-7xl space-y-8 px-5 py-28 sm:px-8"><div className="skeleton h-10 w-64 rounded-xl" /><div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-6">{Array.from({ length: 12 }, (_, i) => <CardSkeleton key={i} />)}</div></div>;
}
