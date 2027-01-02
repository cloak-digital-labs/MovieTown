import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ page, totalPages, onChange, className = '' }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <nav className={`mt-9 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 ${className}`} aria-label="Pagination">
      <button
        type="button"
        className="btn-secondary min-w-[7.25rem] px-4 py-2.5 text-xs sm:text-sm"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        Previous
      </button>
      <span className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-zinc-300 sm:text-sm">
        Page <span className="text-brand-300">{page}</span> of {totalPages}
      </span>
      <button
        type="button"
        className="btn-secondary min-w-[7.25rem] px-4 py-2.5 text-xs sm:text-sm"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Next
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  );
}
