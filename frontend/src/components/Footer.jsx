import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import Logo from './Logo.jsx';
import { SmartlinkAd } from './Ads.jsx';

const BROWSE_LINKS = [
  { to: '/movies', label: 'Movies' },
  { to: '/tv', label: 'TV Series' },
  { to: '/trending', label: 'Trending' },
  { to: '/genres', label: 'Genres' },
  { to: '/movies?sort=top_rated', label: 'Top Rated' },
];

const ACCOUNT_LINKS = [
  { to: '/watchlist', label: 'Watchlist' },
  { to: '/profile', label: 'Profile & History' },
  { to: '/login', label: 'Sign in' },
  { to: '/register', label: 'Create account' },
];

const linkClass = 'group inline-flex items-center gap-1.5 py-1.5 text-sm text-zinc-500 transition-colors duration-200 hover:text-brand-300';

export default function Footer() {
  return (
    <footer className="relative mt-14 border-t border-white/[0.07] bg-ink-950/80 pb-24 lg:pb-0">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand/50 to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -left-24 top-0 h-56 w-56 rounded-full bg-brand/10 blur-3xl"
        aria-hidden="true"
      />
      <div className="container-page relative grid gap-9 py-11 sm:grid-cols-2 lg:grid-cols-[1.45fr_1fr_1fr_1.35fr] lg:gap-10 lg:py-14">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-6 text-zinc-500">
            A lightweight, cinematic movie and TV discovery platform. Built for Cloudflare with TMDB metadata.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
              TMDB metadata
            </span>
            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
              Edge fast
            </span>
          </div>
        </div>

        <nav aria-label="Footer browse">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-300">Browse</h2>
          <ul className="mt-3 space-y-0.5">
            {BROWSE_LINKS.map((link) => (
              <li key={link.to}>
                <Link to={link.to} className={linkClass}>
                  <span className="h-1 w-1 rounded-full bg-brand/50 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Footer account">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-300">Account</h2>
          <ul className="mt-3 space-y-0.5">
            {ACCOUNT_LINKS.map((link) => (
              <li key={link.to}>
                <Link to={link.to} className={linkClass}>
                  <span className="h-1 w-1 rounded-full bg-brand/50 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-300">Legal &amp; Attribution</h2>
          <p className="mt-3 text-xs leading-5 text-zinc-500">
            Movie metadata and images are provided by TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.
          </p>
          <p className="mt-3 text-xs leading-5 text-zinc-600">
            MovieTown does not host, download, or proxy video streams. Playback uses third-party embeds provided by independent services. Do not use this site to bypass DRM, paywalls, or access restrictions.
          </p>
        </div>
      </div>

      <div className="relative border-t border-white/[0.05] py-4">
        <div className="container-page flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-zinc-600">
            &copy; {new Date().getFullYear()} MovieTown. All rights reserved.
          </p>
          <SmartlinkAd
            label="Sponsored offer"
            className="inline-flex items-center gap-1 text-xs text-zinc-600 underline decoration-white/10 underline-offset-2 transition-colors hover:text-brand-300"
          />
          <Link
            to="/trending"
            className="hidden items-center gap-1 text-xs font-semibold text-zinc-500 transition-colors hover:text-brand-300 sm:inline-flex"
          >
            What&apos;s trending
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </footer>
  );
}
