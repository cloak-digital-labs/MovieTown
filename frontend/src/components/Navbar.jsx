import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Bookmark, LogIn, Menu, Shield, User, X } from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';
import { preloadRoute } from '../lib/preload.js';
import Logo from './Logo.jsx';
import NavbarCategories, { CATEGORY_LINKS } from './NavbarCategories.jsx';
import NavbarGenres from './NavbarGenres.jsx';
import NavbarOtt, { OTT_LINKS } from './NavbarOtt.jsx';
import SearchBox from './SearchBox.jsx';

const NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/trending', label: 'Trending' },
];

const MOBILE_PRIMARY_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/trending', label: 'Trending' },
  { to: '/movies', label: 'Movies' },
  { to: '/tv', label: 'TV Series' },
  { to: '/genres', label: 'Genres' },
  { to: '/watchlist', label: 'Watchlist' },
];

function navClass({ isActive }) {
  return `group relative inline-flex min-h-10 items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold transition-colors duration-200 after:absolute after:bottom-0 after:left-3 after:right-3 after:h-0.5 after:origin-center after:rounded-full after:bg-gradient-to-r after:from-brand-300 after:to-brand-500 after:transition-transform after:duration-300 ${
    isActive
      ? 'text-white after:scale-x-100'
      : 'text-zinc-400 after:scale-x-0 hover:text-white hover:after:scale-x-50 hover:after:opacity-60'
  }`;
}

const mobileLinkClass = ({ isActive }) =>
  `flex min-h-11 items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition-colors duration-200 ${
    isActive
      ? 'border-brand/40 bg-brand/10 text-brand-200'
      : 'border-transparent text-zinc-300 hover:bg-white/[0.05] hover:text-white'
  }`;

export default function Navbar() {
  const { user } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 1024) setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [mobileOpen]);

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 8;
      setScrolled((previous) => (previous === next ? previous : next));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const initial = user?.name?.trim()?.charAt(0)?.toUpperCase() || 'U';

  return (
    <header
      className={`sticky top-0 z-40 border-b border-white/[0.07] backdrop-blur-xl transition-[background-color,box-shadow] duration-300 ${
        scrolled
          ? 'bg-ink-950/88 shadow-[0_18px_40px_-26px_rgba(0,0,0,0.95)]'
          : 'bg-ink-950/65'
      }`}
    >
      <div className="container-page flex h-16 items-center gap-2 sm:gap-3">
        <Logo />

        <nav className="ml-2 hidden items-center gap-0.5 lg:flex" aria-label="Primary">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={navClass}
              onMouseEnter={() => preloadRoute(link.to)}
              onFocus={() => preloadRoute(link.to)}
            >
              {link.label}
            </NavLink>
          ))}
          <NavbarGenres navClass={navClass} />
          <NavbarCategories navClass={navClass} />
          <NavbarOtt navClass={navClass} />
        </nav>

        <div className="mx-auto hidden w-full max-w-sm min-w-0 md:block lg:max-w-md">
          <SearchBox />
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2 md:ml-0">
          <Link
            to="/watchlist"
            onMouseEnter={() => preloadRoute('/watchlist')}
            onFocus={() => preloadRoute('/watchlist')}
            className="btn-icon"
            aria-label="Watchlist"
            title="Watchlist"
          >
            <Bookmark className="h-4 w-4" aria-hidden="true" />
          </Link>

          {user ? (
            <Link
              to="/profile"
              onMouseEnter={() => preloadRoute('/profile')}
              onFocus={() => preloadRoute('/profile')}
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] p-1 pr-1.5 text-sm font-semibold text-zinc-200 transition-all duration-200 hover:border-brand/40 hover:bg-white/[0.08] hover:text-white sm:pr-3"
              aria-label="Your profile"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-brand-200 via-brand-400 to-brand-600 text-xs font-black text-ink-950">
                {initial}
              </span>
              <span className="hidden max-w-[110px] truncate lg:inline">{user.name}</span>
              {user.role === 'admin' ? (
                <Shield className="hidden h-3.5 w-3.5 text-brand-300 lg:block" aria-hidden="true" />
              ) : null}
            </Link>
          ) : (
            <Link
              to="/login"
              onMouseEnter={() => preloadRoute('/login')}
              onFocus={() => preloadRoute('/login')}
              className="btn-primary shrink-0 whitespace-nowrap px-3.5 py-2 text-sm sm:px-4"
              aria-label="Sign in"
            >
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Sign in</span>
            </Link>
          )}

          <button
            type="button"
            className="btn-icon lg:hidden"
            onClick={() => setMobileOpen((value) => !value)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div className="container-page pb-3 md:hidden">
        <SearchBox className="w-full" onNavigate={() => setMobileOpen(false)} />
      </div>

      <div
        aria-hidden={!mobileOpen}
        inert={!mobileOpen}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out lg:hidden ${
          mobileOpen
            ? 'grid-rows-[1fr] opacity-100'
            : 'pointer-events-none grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <div
            id="mobile-menu"
            className="max-h-[calc(100dvh_-_8rem)] overflow-y-auto overscroll-contain border-t border-white/[0.06] bg-ink-950/96 backdrop-blur-xl"
          >
            <nav className="container-page flex flex-col gap-3 py-4" aria-label="Mobile">
              <div className="grid grid-cols-2 gap-1.5">
                {MOBILE_PRIMARY_LINKS.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.end}
                    className={mobileLinkClass}
                    onClick={() => setMobileOpen(false)}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-brand-500/70" aria-hidden="true" />
                    {link.label}
                  </NavLink>
                ))}
              </div>

              <div className="border-t border-white/[0.06] pt-3">
                <p className="px-1 pb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Category</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {CATEGORY_LINKS.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={mobileLinkClass}
                      onClick={() => setMobileOpen(false)}
                      onMouseEnter={() => preloadRoute(item.to)}
                      onFocus={() => preloadRoute(item.to)}
                    >
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  ))}
                </div>
              </div>

              <div className="border-t border-white/[0.06] pt-3">
                <p className="px-1 pb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">OTT</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {OTT_LINKS.map((item) => (
                    <Link
                      key={item.id}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      onMouseEnter={() => preloadRoute(item.to)}
                      onFocus={() => preloadRoute(item.to)}
                      className="group flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-transparent px-3.5 py-2.5 text-sm font-semibold text-zinc-300 transition-colors hover:bg-white/[0.05] hover:text-white"
                    >
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500/60 transition-colors group-hover:bg-brand-400" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
                {user ? (
                  <>
                    <NavLink to="/profile" className={`${mobileLinkClass({ isActive: location.pathname === '/profile' })} flex-1`} onClick={() => setMobileOpen(false)}>
                      <User className="h-4 w-4" aria-hidden="true" />
                      Profile
                    </NavLink>
                    {user.role === 'admin' ? (
                      <NavLink to="/admin" className={`${mobileLinkClass({ isActive: location.pathname === '/admin' })} flex-1`} onClick={() => setMobileOpen(false)}>
                        <Shield className="h-4 w-4" aria-hidden="true" />
                        Admin
                      </NavLink>
                    ) : null}
                  </>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="btn-primary w-full py-3"
                  >
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    Sign in / Register
                  </Link>
                )}
              </div>
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
}
