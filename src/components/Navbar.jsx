import { useEffect, useState } from 'react';
import { Globe2, Menu, Search, UserRound, X, LayoutDashboard, LogOut } from 'lucide-react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import Logo from './Logo.jsx';
import Avatar from './Avatar.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useI18n } from '../lib/i18n.jsx';

export default function Navbar() {
  const { t, language, setLanguage } = useI18n();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => { const onScroll = () => setScrolled(window.scrollY > 24); onScroll(); window.addEventListener('scroll', onScroll); return () => window.removeEventListener('scroll', onScroll); }, []);
  const links = [['home', '/', 'home'], ['movies', '/movies', 'movies'], ['tvShows', '/tv', 'tv'], ['genres', '/genres', 'genres'], ['search', '/search', 'search']];
  const signOut = async () => { await logout(); navigate('/'); };
  return (
    <header className={`fixed inset-x-0 top-0 z-50 border-b transition duration-300 ${scrolled || open ? 'border-white/[.08] bg-ink/95 shadow-lg backdrop-blur-xl' : 'border-transparent bg-gradient-to-b from-black/80 to-transparent'}`}>
      <div className="mx-auto flex h-[72px] max-w-[1600px] items-center gap-5 px-5 sm:px-8">
        <Logo />
        <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Main navigation">{links.map(([key, to]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-white/10 text-white' : 'text-zinc-400 hover:bg-white/5 hover:text-white'}`}>{t(key)}</NavLink>)}</nav>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <label className="hidden items-center gap-1.5 rounded-lg border border-white/10 px-2 py-1.5 text-zinc-400 sm:flex" title="Interface language"><Globe2 className="h-4 w-4" /><select value={language} onChange={(event) => setLanguage(event.target.value)} className="cursor-pointer bg-transparent text-xs font-medium text-zinc-300 outline-none" aria-label="Interface language"><option value="en">EN</option><option value="hi">हिं</option><option value="pa">ਪੰ</option></select></label>
          <Link to="/search" aria-label={t('search')} className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-300 hover:bg-white/10 hover:text-white lg:hidden"><Search className="h-5 w-5" /></Link>
          {user ? <div className="hidden items-center gap-2 sm:flex"><Link to="/profile" className="flex items-center gap-2 rounded-full p-1 pr-2 hover:bg-white/10"><Avatar user={user} size="sm" /><span className="max-w-24 truncate text-xs font-medium text-zinc-300">{user.name}</span></Link>{['ADMIN', 'SUPER_ADMIN'].includes(user.role) && <Link to="/admin" title={t('admin')} className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"><LayoutDashboard className="h-4 w-4" /></Link>}<button onClick={signOut} title={t('signOut')} className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-500 hover:bg-white/10 hover:text-white"><LogOut className="h-4 w-4" /></button></div> : <Link to="/login" className="hidden rounded-lg bg-white px-4 py-2 text-xs font-bold text-black hover:bg-brand-500 hover:text-white sm:block">{t('signIn')}</Link>}
          <button onClick={() => setOpen(!open)} className="flex h-10 w-10 items-center justify-center rounded-lg text-white hover:bg-white/10 lg:hidden" aria-label="Toggle navigation">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
        </div>
      </div>
      {open && <div className="border-t border-white/[.07] bg-ink/98 px-5 py-5 backdrop-blur-xl lg:hidden"><nav className="grid gap-1">{links.map(([key, to]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `rounded-xl px-4 py-3 text-sm font-medium ${isActive ? 'bg-brand-600/20 text-brand-400' : 'text-zinc-300 hover:bg-white/5'}`}>{t(key)}</NavLink>)}{user ? <><Link to="/profile" className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-zinc-300 hover:bg-white/5"><Avatar user={user} size="sm" />{t('profile')}</Link>{['ADMIN', 'SUPER_ADMIN'].includes(user.role) && <Link to="/admin" className="rounded-xl px-4 py-3 text-sm text-zinc-300 hover:bg-white/5">{t('admin')}</Link>}<button onClick={signOut} className="rounded-xl px-4 py-3 text-left text-sm text-zinc-400">{t('signOut')}</button></> : <Link to="/login" className="mt-2 rounded-xl bg-brand-600 px-4 py-3 text-center text-sm font-semibold">{t('signIn')}</Link>}<label className="mt-3 flex items-center gap-2 px-4 text-zinc-400"><Globe2 className="h-4 w-4" /><select value={language} onChange={(event) => setLanguage(event.target.value)} className="bg-transparent text-sm outline-none"><option value="en">English</option><option value="hi">हिन्दी</option><option value="pa">ਪੰਜਾਬੀ</option></select></label></nav></div>}
    </header>
  );
}
