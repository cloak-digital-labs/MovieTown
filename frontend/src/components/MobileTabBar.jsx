import { NavLink } from 'react-router-dom';
import { Bookmark, Clapperboard, Film, Home, Tv } from 'lucide-react';

const TABS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/movies', label: 'Movies', icon: Film },
  { to: '/tv', label: 'TV Shows', icon: Tv },
  { to: '/genres', label: 'Genres', icon: Clapperboard },
  { to: '/watchlist', label: 'My List', icon: Bookmark },
];

export default function MobileTabBar() {
  return (
    <nav
      aria-label="Mobile primary"
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-ink-950/92 shadow-[0_-16px_34px_-24px_rgba(0,0,0,0.95)] backdrop-blur-xl lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 px-1 pt-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `group relative flex min-h-[3.3rem] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-semibold tracking-wide transition-colors duration-200 ${
                  isActive ? 'text-brand-300' : 'text-zinc-400 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`absolute top-0 h-0.5 w-9 rounded-full bg-gradient-to-r from-brand-300 to-brand-500 transition-all duration-300 ${
                      isActive ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={`flex h-6 w-10 items-center justify-center rounded-full transition-colors duration-200 ${
                      isActive ? 'bg-brand/15' : 'group-hover:bg-white/[0.05]'
                    }`}
                  >
                    <Icon
                      className={`h-[18px] w-[18px] transition-transform duration-200 ${isActive ? 'scale-105' : 'group-active:scale-90'}`}
                      strokeWidth={isActive ? 2.3 : 1.9}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="leading-none">{tab.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
