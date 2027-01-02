import { Clapperboard, Sparkles } from 'lucide-react';
import Logo from './Logo.jsx';

/**
 * Shared split-card layout for login, registration and password recovery
 * pages. Keeps the cinematic MovieTown panel consistent across auth flows.
 */
export default function AuthShell({
  eyebrow,
  title,
  subtitle,
  panelEyebrow = 'Member access',
  panelTitle = (
    <>
      Your next movie night <span className="text-gradient-gold">starts here.</span>
    </>
  ),
  panelDescription = 'Track what you want to watch, keep your viewing history in one place, and discover cinema from every industry.',
  children,
}) {
  return (
    <div className="container-page flex min-h-[70vh] items-center justify-center pb-14 pt-7 sm:pt-10">
      <div className="card grid w-full max-w-4xl overflow-hidden md:grid-cols-[1.02fr_1fr]">
        <div className="relative hidden flex-col justify-between overflow-hidden border-r border-white/[0.06] bg-ink-950 p-8 md:flex lg:p-10">
          <div
            className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-brand/20 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-ember-500/15 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage: 'repeating-linear-gradient(115deg, transparent 0 34px, rgba(242,184,75,0.5) 34px 35px)',
            }}
            aria-hidden="true"
          />
          <div className="relative">
            <Logo />
            <div className="mt-12">
              <p className="eyebrow">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {panelEyebrow}
              </p>
            </div>
            <h2 className="mt-3 font-display text-[3.25rem] leading-[0.9] tracking-[0.02em] text-white lg:text-[3.75rem]">
              {panelTitle}
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-6 text-zinc-400">{panelDescription}</p>
          </div>
          <div className="relative mt-10 flex items-center gap-2 text-xs text-zinc-500">
            <Clapperboard className="h-4 w-4 text-brand-400" aria-hidden="true" />
            Powered by TMDB metadata
          </div>
        </div>

        <div className="p-5 sm:p-9 lg:p-10">
          <div className="md:hidden">
            <Logo />
          </div>
          <p className="eyebrow mt-6 md:mt-0">{eyebrow}</p>
          <h1 className="mt-2 font-display text-[2.5rem] leading-[0.95] tracking-[0.02em] text-white sm:text-[2.9rem]">
            {title}
          </h1>
          {subtitle ? <p className="mt-2 text-sm text-zinc-500">{subtitle}</p> : null}
          {children}
        </div>
      </div>
    </div>
  );
}
