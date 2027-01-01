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

function navClass({ isActive }) {
  return `inline-flex min-h-10 items-center rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive ? 'bg-white/[0.08] text-white' : 'text-zinc-400 hover:bg-white/[0.05] hover:text-white'
  }`;
}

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

  return (
    <header
      className={`glass sticky top-0 z-40 border-x-0 border-t-0 transition-shadow duration-300 ${
        scrolled ? 'shadow-[0_12px_30px_-18px_rgba(0,0,0,0.95)]' : ''
      }`}
    >
      <div className="container-page flex h-16 items-center gap-1.5 sm:gap-3">
        <Logo />

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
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

        <div className="mx-auto hidden w-full max-w-md min-w-0 md:block">
          <SearchBox />
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5 md:ml-0">
          <Link
            to="/watchlist"
            onMouseEnter={() => preloadRoute('/watchlist')}
            onFocus={() => preloadRoute('/watchlist')}
            className="btn-ghost hidden px-2.5 sm:inline-flex"
            aria-label="Watchlist"
          >
            <Bookmark className="h-4 w-4" aria-hidden="true" />
          </Link>
          {user ? (
            <Link
              to="/profile"
              onMouseEnter={() => preloadRoute('/profile')}
              onFocus={() => preloadRoute('/profile')}
              className="btn-ghost px-2.5"
              aria-label="Your profile"
            >
              {user.role === 'admin' ? <Shield className="h-4 w-4" aria-hidden="true" /> : <User className="h-4 w-4" aria-hidden="true" />}
              <span className="hidden max-w-[120px] truncate lg:inline">{user.name}</span>
            </Link>
          ) : (
            <Link
              to="/login"
              onMouseEnter={() => preloadRoute('/login')}
              onFocus={() => preloadRoute('/login')}
              className="btn-primary shrink-0 whitespace-nowrap px-2 py-2 sm:px-3.5"
              aria-label="Sign in"
            >
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Sign in</span>
            </Link>
          )}
          <button
            type="button"
            className="btn-ghost px-2 sm:px-2.5 lg:hidden"
            onClick={() => setMobileOpen((value) => !value)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div className="container-page pb-2.5 md:hidden">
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
            className="max-h-[calc(100dvh_-_7.5rem)] overflow-y-auto overscroll-contain border-t border-white/[0.06] bg-ink-950/95"
          >
            <nav className="container-page flex flex-col gap-1.5 py-3" aria-label="Mobile">
              {NAV_LINKS.map((link) => (
                <NavLink key={link.to} to={link.to} end={link.end} className={navClass} onClick={() => setMobileOpen(false)}>
                  {link.label}
                </NavLink>
              ))}
              <NavLink to="/genres" className={navClass} onClick={() => setMobileOpen(false)}>Genres</NavLink>
              <div className="mt-2 border-t border-white/[0.06] pt-2">
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Category</p>
                {CATEGORY_LINKS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={navClass}
                    onClick={() => setMobileOpen(false)}
                    onMouseEnter={() => preloadRoute(item.to)}
                    onFocus={() => preloadRoute(item.to)}
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>
              <div className="mt-2 border-t border-white/[0.06] pt-2">
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">OTT</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {OTT_LINKS.map((item) => (
                    <Link
                      key={item.id}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      onMouseEnter={() => preloadRoute(item.to)}
                      onFocus={() => preloadRoute(item.to)}
                      className="group flex min-h-10 min-w-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-zinc-400 transition hover:bg-white/[0.05] hover:text-white"
                    >
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500/60 group-hover:bg-brand-400" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
              <NavLink to="/watchlist" className={navClass} onClick={() => setMobileOpen(false)}>Watchlist</NavLink>
              {user ? (
                <>
                  <NavLink to="/profile" className={navClass} onClick={() => setMobileOpen(false)}>Profile</NavLink>
                  {user.role === 'admin' ? <NavLink to="/admin" className={navClass} onClick={() => setMobileOpen(false)}>Admin dashboard</NavLink> : null}
                </>
              ) : (
                <NavLink to="/login" className={navClass} onClick={() => setMobileOpen(false)}>Sign in / Register</NavLink>
              )}
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
}
