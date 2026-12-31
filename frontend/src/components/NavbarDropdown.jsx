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
          className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </NavLink>

      {open ? (
        <div className={`absolute left-1/2 top-full z-50 -translate-x-1/2 pt-2 ${panelWidthClass}`}>
          <div className="animate-scale-in overflow-hidden rounded-2xl border border-white/10 bg-ink-900/95 p-5 shadow-card backdrop-blur-xl">
            {typeof children === 'function' ? children({ closeMenu }) : children}
          </div>
        </div>
      ) : null}
    </div>
  );
}
