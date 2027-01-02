import { useCallback, useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { preloadRoute } from '../lib/preload.js';

export default function NavbarDropdown({
  label,
  to,
  navClass,
  activeWhen,
  onOpen,
  panelWidthClass = 'w-[min(780px,92vw)]',
  children,
}) {
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  const openMenu = useCallback(() => {
    setOpen(true);
    preloadRoute(to);
    if (onOpen) onOpen();
  }, [to, onOpen]);

  const closeMenu = useCallback(() => setOpen(false), []);

  const handleBlur = (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) closeMenu();
  };

  return (
    <div
      className="relative"
      onMouseEnter={openMenu}
      onMouseLeave={closeMenu}
      onFocus={openMenu}
      onBlur={handleBlur}
      onKeyDown={(event) => {
        if (event.key === 'Escape') closeMenu();
      }}
    >
      <NavLink
        to={to}
        end
        className={({ isActive }) => `${navClass({ isActive: activeWhen ? activeWhen(location, isActive) : isActive })} inline-flex items-center gap-1.5`}
        onMouseEnter={() => preloadRoute(to)}
        onFocus={() => preloadRoute(to)}
        onClick={closeMenu}
        aria-haspopup="true"
        aria-expanded={open}
      >
        {label}
        <ChevronDown
          className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? 'rotate-180 text-brand-300' : ''}`}
          aria-hidden="true"
        />
      </NavLink>

      <div
        aria-hidden={!open}
        className={`absolute left-1/2 top-full z-50 -translate-x-1/2 pt-3 transition-[opacity,visibility] duration-200 ease-out ${panelWidthClass} ${
          open ? 'visible opacity-100' : 'pointer-events-none invisible opacity-0'
        }`}
      >
        <div
          className={`relative origin-top overflow-hidden rounded-2xl border border-white/10 bg-ink-900/95 p-5 shadow-lift backdrop-blur-xl transition-[transform,opacity] duration-200 ease-out ${
            open ? 'translate-y-0 scale-100 opacity-100' : '-translate-y-2 scale-[0.97] opacity-0'
          }`}
        >
          <div
            className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-brand/60 to-transparent"
            aria-hidden="true"
          />
          {typeof children === 'function' ? children({ closeMenu }) : children}
        </div>
      </div>
    </div>
  );
}
