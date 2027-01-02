import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

/**
 * Shared cinematic page heading used by browse, library and utility pages.
 */
export default function PageHeader({
  eyebrow,
  icon: Icon,
  title,
  description,
  actions,
  backTo,
  backLabel = 'Back',
  children,
  className = '',
}) {
  return (
    <header className={`relative ${className}`}>
      <div
        className="pointer-events-none absolute -left-24 -top-28 h-64 w-64 rounded-full bg-brand/10 blur-3xl"
        aria-hidden="true"
      />
      {backTo ? (
        <Link
          to={backTo}
          className="relative mb-4 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-semibold text-zinc-300 backdrop-blur-sm transition-colors hover:border-brand/40 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {backLabel}
        </Link>
      ) : null}
      <div className="relative flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 max-w-3xl">
          {eyebrow ? (
            <p className="eyebrow">
              {Icon ? <Icon className="h-3.5 w-3.5" aria-hidden="true" /> : null}
              {eyebrow}
            </p>
          ) : null}
          <h1 className="page-title mt-2">{title}</h1>
          {description ? (
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children ? <div className="relative mt-5 sm:mt-6">{children}</div> : null}
    </header>
  );
}
