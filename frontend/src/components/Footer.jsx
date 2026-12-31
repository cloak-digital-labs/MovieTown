import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import { SmartlinkAd } from './Ads.jsx';

export default function Footer() {
  return (
    <footer className="mt-10 border-t border-white/[0.06] bg-ink-950 sm:mt-12">
      <div className="container-page grid gap-8 py-9 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm leading-6 text-zinc-500">
            A lightweight, fast movie and TV discovery platform. Built for Cloudflare with TMDB metadata.
          </p>
        </div>
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">Browse</h2>
          <ul className="mt-2 space-y-0.5 text-sm text-zinc-500">
            <li><Link to="/movies" className="inline-block py-1.5 transition-colors hover:text-white">Movies</Link></li>
            <li><Link to="/tv" className="inline-block py-1.5 transition-colors hover:text-white">TV Series</Link></li>
            <li><Link to="/genres" className="inline-block py-1.5 transition-colors hover:text-white">Genres</Link></li>
            <li><Link to="/movies?sort=top_rated" className="inline-block py-1.5 transition-colors hover:text-white">Top Rated</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">Account</h2>
          <ul className="mt-2 space-y-0.5 text-sm text-zinc-500">
            <li><Link to="/watchlist" className="inline-block py-1.5 transition-colors hover:text-white">Watchlist</Link></li>
            <li><Link to="/profile" className="inline-block py-1.5 transition-colors hover:text-white">Profile &amp; History</Link></li>
            <li><Link to="/login" className="inline-block py-1.5 transition-colors hover:text-white">Sign in</Link></li>
            <li><Link to="/register" className="inline-block py-1.5 transition-colors hover:text-white">Create account</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">Legal &amp; Attribution</h2>
          <p className="mt-3 text-xs leading-5 text-zinc-500">
            Movie metadata and images are provided by TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.
          </p>
          <p className="mt-3 text-xs leading-5 text-zinc-600">
            MovieTown does not host, download, or proxy video streams. Playback uses third-party embeds provided by independent services. Do not use this site to bypass DRM, paywalls, or access restrictions.
          </p>
        </div>
      </div>
      <div className="border-t border-white/[0.05] py-4">
        <div className="container-page flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-zinc-600">&copy; {new Date().getFullYear()} MovieTown. All rights reserved.</p>
          <SmartlinkAd
            label="Sponsored offer"
            className="text-xs text-zinc-600 underline decoration-white/10 underline-offset-2 transition-colors hover:text-zinc-400"
          />
        </div>
      </div>
    </footer>
  );
}
