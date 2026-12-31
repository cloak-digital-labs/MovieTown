import { Link } from 'react-router-dom';
import { ChevronRight, LayoutGrid } from 'lucide-react';
import { preloadRoute } from '../lib/preload.js';
import NavbarDropdown from './NavbarDropdown.jsx';

export const CATEGORY_LINKS = [
  { label: 'Top Rated', to: '/catalog?sort=rating' },
  { label: 'Bollywood Movies', to: '/genre/bollywood-movies' },
  { label: 'Hollywood', to: '/genre/hollywood' },
  { label: 'South Indian', to: '/genre/south-indian' },
  { label: 'Punjabi', to: '/genre/punjabi' },
];

export default function NavbarCategories({ navClass }) {
  return (
    <NavbarDropdown
      label="Category"
      to="/catalog"
      navClass={navClass}
      activeWhen={(location) => location.pathname === '/catalog' || location.pathname.startsWith('/genre/')}
      panelWidthClass="w-[min(640px,92vw)]"
    >
      {({ closeMenu }) => (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand-400">
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-white">Browse by category</p>
                <p className="text-[11px] text-zinc-500">Top rated and regional cinema</p>
              </div>
            </div>
            <Link
              to="/catalog"
              onClick={closeMenu}
              onMouseEnter={() => preloadRoute('/catalog')}
              onFocus={() => preloadRoute('/catalog')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-400 transition-colors hover:text-brand-500"
            >
              All movies
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {CATEGORY_LINKS.map((item) => (
              <Link
                key={item.to}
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
