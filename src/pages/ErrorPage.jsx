import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Clapperboard, ShieldX } from 'lucide-react';
import { useSEO } from '../lib/seo.js';
import { useI18n } from '../lib/i18n.jsx';
import { LogoMark } from '../components/Logo.jsx';

export default function ErrorPage({ code = 404 }) {
  const { t } = useI18n();
  const title = code === 403 ? t('accessDenied') : code === 500 ? t('serverError') : t('notFound');
  const text = code === 403 ? t('accessDeniedText') : code === 500 ? t('serverErrorText') : t('notFoundText');
  useSEO(code === 403 ? 'Access denied' : code === 500 ? 'Server error' : 'Page not found');
  const Icon = code === 403 ? ShieldX : code === 500 ? AlertTriangle : Clapperboard;
  return <div className="relative flex min-h-[85vh] items-center justify-center overflow-hidden px-6 pb-16 pt-28 text-center"><div className="absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-600/10 blur-[100px]" /><div className="relative"><LogoMark className="mx-auto mb-8 h-14 w-14 opacity-80" /><p className="text-8xl font-black tracking-[-8px] text-white/10 sm:text-9xl">{code}</p><Icon className="mx-auto -mt-8 h-10 w-10 text-brand-500" /><h1 className="mt-6 text-3xl font-black tracking-tight sm:text-4xl">{title}</h1><p className="mx-auto mt-4 max-w-md text-sm leading-7 text-zinc-500">{text}</p><Link to="/" className="btn-primary mt-8"><ArrowLeft className="h-4 w-4" />{t('backHome')}</Link></div></div>;
}
