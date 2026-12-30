import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Loader2, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useI18n } from '../lib/i18n.jsx';
import { useSEO } from '../lib/seo.js';
import { LogoMark } from '../components/Logo.jsx';

export default function Auth({ mode = 'login' }) {
  const { t } = useI18n();
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '', otp: '', newPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [resetStep, setResetStep] = useState('request');
  const [devOtp, setDevOtp] = useState('');
  const isRegister = mode === 'register';
  const isForgot = mode === 'forgot';
  useSEO(isRegister ? 'Create account' : isForgot ? 'Reset password' : 'Sign in');
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async (event) => {
    event.preventDefault(); setError(''); setNotice('');
    if (isRegister && form.password !== form.confirmPassword) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try {
      if (isRegister) await register({ name: form.name, email: form.email, password: form.password });
      else if (!isForgot) await login({ email: form.email, password: form.password });
      else {
        const data = await api('/api/auth/forgot', { method: 'POST', body: { email: form.email } });
        setNotice(data.message); setDevOtp(data.devOtp || ''); setResetStep('verify');
      }
      if (!isForgot) navigate(location.state?.from || '/', { replace: true });
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const reset = async (event) => {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const data = await api('/api/auth/reset', { method: 'POST', body: { email: form.email, otp: form.otp, password: form.newPassword } });
      setNotice(data.message); setResetStep('done');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return <div className="relative min-h-screen overflow-hidden pt-24">
    <div className="absolute inset-0"><img src="/art/movie-27205-wide.svg" alt="" className="h-full w-full object-cover opacity-25" /><div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/95 to-ink/70" /><div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/60" /></div>
    <div className="relative mx-auto flex min-h-[calc(100vh-6rem)] max-w-7xl items-center justify-center px-5 py-10 sm:px-8"><div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-white/10 bg-panel/85 shadow-card backdrop-blur-xl lg:grid-cols-[1fr_1.1fr]">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-brand-950/80 via-panel to-panel p-10 lg:flex"><LogoMark className="h-12 w-12" /><div><p className="text-xs font-bold uppercase tracking-[.25em] text-brand-400">Your cinema, your way</p><h2 className="mt-4 text-4xl font-black leading-tight tracking-tight">Every great story<br />deserves an audience.</h2><p className="mt-5 max-w-sm text-sm leading-7 text-zinc-400">Keep your watchlist close, resume your favorite moments, and discover something new every night.</p></div><div className="flex items-center gap-2 text-xs text-zinc-500"><span className="h-2 w-2 rounded-full bg-brand-500" />Private. Secure. Cinematic.</div></div>
      <div className="p-6 sm:p-10">
        {isForgot ? <><Link to="/login" className="mb-6 inline-flex items-center gap-2 text-xs text-zinc-400 hover:text-white"><ArrowLeft className="h-4 w-4" />{t('backToLogin')}</Link><h1 className="text-3xl font-black tracking-tight">{resetStep === 'request' ? t('resetTitle') : resetStep === 'verify' ? t('verifyTitle') : 'Password updated'}</h1><p className="mt-2 text-sm leading-6 text-zinc-500">{resetStep === 'request' ? t('resetSubtitle') : resetStep === 'verify' ? 'Enter the code from your email to choose a new password.' : 'You can now sign in with your new password.'}</p></> : <><p className="text-xs font-bold uppercase tracking-[.25em] text-brand-500">MovieTown account</p><h1 className="mt-2 text-3xl font-black tracking-tight">{isRegister ? t('registerTitle') : t('loginTitle')}</h1><p className="mt-2 text-sm text-zinc-500">{isRegister ? t('registerSubtitle') : t('loginSubtitle')}</p></>}
        {error && <div role="alert" className="mt-6 rounded-xl border border-red-900/50 bg-red-950/30 px-4 py-3 text-sm text-red-200">{error}</div>}
        {notice && <div role="status" className="mt-6 rounded-xl border border-emerald-900/50 bg-emerald-950/20 px-4 py-3 text-sm text-emerald-200">{notice}</div>}
        {isForgot && resetStep === 'request' && <form onSubmit={submit} className="mt-8 space-y-5"><label className="block"><span className="label">{t('email')}</span><div className="relative"><Mail className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" /><input required type="email" autoComplete="email" value={form.email} onChange={(e) => change('email', e.target.value)} className="input-dark !pl-11" placeholder="you@example.com" /></div></label><button disabled={busy} className="btn-primary w-full">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}{t('sendCode')}</button></form>}
        {isForgot && resetStep === 'verify' && <form onSubmit={reset} className="mt-8 space-y-5">{devOtp && <div className="rounded-xl border border-amber-800/40 bg-amber-950/20 p-4 text-sm text-amber-200">Development email preview — your code is <strong className="ml-2 tracking-[.3em]">{devOtp}</strong></div>}<label className="block"><span className="label">{t('otp')}</span><input required inputMode="numeric" pattern="[0-9]{6}" maxLength="6" value={form.otp} onChange={(e) => change('otp', e.target.value.replace(/\D/g, ''))} className="input-dark tracking-[.5em]" placeholder="000000" /></label><label className="block"><span className="label">{t('newPassword')}</span><input required minLength="8" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={form.newPassword} onChange={(e) => change('newPassword', e.target.value)} className="input-dark" placeholder="At least 8 characters" /></label><button disabled={busy} className="btn-primary w-full">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}{t('resetPassword')}</button><button type="button" onClick={() => { setResetStep('request'); setError(''); }} className="w-full text-center text-xs text-zinc-500 hover:text-white">Use a different email</button></form>}
        {isForgot && resetStep === 'done' && <Link to="/login" className="btn-primary mt-8 w-full">{t('backToLogin')}</Link>}
        {!isForgot && <form onSubmit={submit} className="mt-8 space-y-5">{isRegister && <label className="block"><span className="label">{t('name')}</span><div className="relative"><UserRound className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" /><input required minLength="2" autoComplete="name" value={form.name} onChange={(e) => change('name', e.target.value)} className="input-dark !pl-11" placeholder="Your name" /></div></label>}<label className="block"><span className="label">{t('email')}</span><div className="relative"><Mail className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" /><input required type="email" autoComplete="email" value={form.email} onChange={(e) => change('email', e.target.value)} className="input-dark !pl-11" placeholder="you@example.com" /></div></label><label className="block"><span className="label">{t('password')}</span><div className="relative"><LockKeyhole className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" /><input required minLength={isRegister ? 8 : 1} type={showPassword ? 'text' : 'password'} autoComplete={isRegister ? 'new-password' : 'current-password'} value={form.password} onChange={(e) => change('password', e.target.value)} className="input-dark !pl-11 !pr-12" placeholder={isRegister ? 'At least 8 characters' : 'Your password'} /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label="Toggle password visibility" className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></label>{isRegister && <label className="block"><span className="label">{t('confirmPassword')}</span><input required minLength="8" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={form.confirmPassword} onChange={(e) => change('confirmPassword', e.target.value)} className="input-dark" placeholder="Repeat your password" /></label>}{!isRegister && <div className="flex justify-end"><Link to="/forgot-password" className="text-xs font-medium text-brand-400 hover:text-brand-500">{t('forgotPassword')}</Link></div>}<button disabled={busy} className="btn-primary w-full">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{isRegister ? t('createAccount') : t('signIn')}</button></form>}
        {!isForgot && <><div className="my-6 flex items-center gap-3 text-xs text-zinc-600"><span className="h-px flex-1 bg-white/10" />or<span className="h-px flex-1 bg-white/10" /></div><p className="text-center text-sm text-zinc-500">{isRegister ? t('haveAccount') : t('noAccount')} <Link to={isRegister ? '/login' : '/register'} className="font-semibold text-brand-400 hover:text-brand-500">{isRegister ? t('signIn') : t('createAccount')}</Link></p></>}
      </div>
    </div></div>
  </div>;
}
