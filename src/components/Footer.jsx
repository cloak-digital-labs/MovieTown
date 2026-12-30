import { Facebook, Instagram, Twitter, Youtube } from 'lucide-react';
import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import { useI18n } from '../lib/i18n.jsx';

export default function Footer() {
  const { t } = useI18n();
  const links = [['about', '/about'], ['contact', '/contact'], ['faq', '/faq'], ['terms', '/terms'], ['privacy', '/privacy']];
  return (
    <footer className="mt-16 border-t border-white/[.07] bg-black/40">
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row">
          <div className="max-w-sm"><Logo /><p className="mt-4 text-sm leading-6 text-zinc-500">Discover remarkable stories, keep track of what matters, and make movie night yours.</p><div className="mt-5 flex gap-3">{[[Twitter, 'https://twitter.com'], [Instagram, 'https://instagram.com'], [Youtube, 'https://youtube.com'], [Facebook, 'https://facebook.com']].map(([Icon, href], index) => <a key={index} href={href} target="_blank" rel="noreferrer" aria-label="MovieTown social link" className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-zinc-400 hover:border-brand-500 hover:text-brand-400"><Icon className="h-4 w-4" /></a>)}</div></div>
          <div className="grid grid-cols-2 gap-x-12 gap-y-3 text-sm sm:grid-cols-3">{links.map(([key, to]) => <Link key={to} to={to} className="text-zinc-400 hover:text-white">{t(key)}</Link>)}</div>
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-white/[.07] pt-6 text-xs text-zinc-600 sm:flex-row sm:items-center sm:justify-between"><span>© {new Date().getFullYear()} MovieTown. All rights reserved.</span><span>Metadata by TMDB · Made for movie night.</span></div>
      </div>
    </footer>
  );
}
