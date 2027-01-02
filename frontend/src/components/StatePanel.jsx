import { AlertTriangle } from 'lucide-react';

/**
 * Consistent empty / error / status panel used across the app.
 */
export default function StatePanel({
  icon: Icon = AlertTriangle,
  title,
  titleAs: Title = 'h2',
  description,
  children,
  tone = 'default',
  className = '',
}) {
  const isError = tone === 'error';
  return (
    <div className={`card relative mx-auto w-full max-w-lg overflow-hidden px-6 py-9 text-center sm:px-10 sm:py-11 ${className}`}>
      <div
        className={`pointer-events-none absolute -top-24 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full blur-3xl ${
          isError ? 'bg-ember-500/15' : 'bg-brand/10'
        }`}
        aria-hidden="true"
      />
      <div className="relative">
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border ${
            isError
              ? 'border-ember-500/30 bg-ember-500/10 text-ember-400'
              : 'border-brand/25 bg-brand/10 text-brand-400'
          }`}
        >
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
        <Title className="mt-4 text-xl font-bold tracking-tight text-white sm:text-2xl">{title}</Title>
        {description ? (
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-400">{description}</p>
        ) : null}
        {children ? <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">{children}</div> : null}
      </div>
    </div>
  );
}
