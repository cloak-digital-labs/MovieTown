import { Link } from 'react-router-dom';
import { ChevronRight, Tv } from 'lucide-react';
import { OTT_FILTERS } from '../lib/format.js';
import { preloadRoute } from '../lib/preload.js';
import NavbarDropdown from './NavbarDropdown.jsx';

export const OTT_LINKS = OTT_FILTERS.map((provider) => ({
  id: provider.id,
  label: provider.label,
  to: `/movies?provider=${provider.id}`,
}));

export default function NavbarOtt({ navClass }) {
  return (
    <NavbarDropdown
      label="OTT"
      to="/movies"
      navClass={navClass}
      activeWhen={(location) => location.pathname === '/movies' && new URLSearchParams(location.search).has('provider')}
      panelWidthClass="w-[min(680px,92vw)]"
    >
      {({ closeMenu }) => (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand-400">
                <Tv className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-white">Browse by OTT</p>
                <p className="text-[11px] text-zinc-500">Streaming platforms in India</p>
              </div>
            </div>
            <Link
              to="/genres"
              onClick={closeMenu}
              onMouseEnter={() => preloadRoute('/genres')}
              onFocus={() => preloadRoute('/genres')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-400 transition-colors hover:text-brand-500"
            >
              All platforms
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {OTT_LINKS.map((item) => (
              <Link
                key={item.id}
                to={item.to}
                onClick={closeMenu}
                onMouseEnter={() => preloadRoute(item.to)}
                onFocus={() => preloadRoute(item.to)}
                title={item.label}
                className="group flex min-w-0 items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500/60 group-hover:bg-brand-400" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
                <ChevronRight
                  className="ml-auto h-3.5 w-3.5 shrink-0 text-zinc-600 transition-colors group-hover:text-brand-400"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        </>
      )}
    </NavbarDropdown>
  );
}
