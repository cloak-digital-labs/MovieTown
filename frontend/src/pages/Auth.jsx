import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Clapperboard, Loader2, Lock, Mail, Sparkles, User } from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';
import { useSEO } from '../lib/seo.js';
import Logo from '../components/Logo.jsx';

function safeNext(value) {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/';
  return value;
}

export default function Auth({ mode = 'login' }) {
  const isRegister = mode === 'register';
  useSEO({
    title: isRegister ? 'Create Account' : 'Sign In',
    description: isRegister ? 'Create a free MovieTown account to build a watchlist and track viewing history.' : 'Sign in to your MovieTown account.',
    robots: 'noindex,follow',
    canonical: isRegister ? '/register' : '/login',
  });
  const { user, loading, login, register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get('next'));
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to={next} replace />;

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (isRegister) {
      if (name.trim().length < 2) {
        setError('Name must be at least 2 characters.');
        return;
      }
      if (password.length < 10) {
        setError('Password must be at least 10 characters.');
        return;
      }
      if (password !== confirm) {
        setError('Passwords do not match.');
        return;
      }
    }
    setBusy(true);
    try {
      if (isRegister) await register(name.trim(), email.trim(), password);
      else await login(email.trim(), password);
      navigate(next, { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Unable to complete the request.');
    } finally {
      setBusy(false);
    }
  };

  const switchLink = `${isRegister ? '/login' : '/register'}${searchParams.get('next') ? `?next=${encodeURIComponent(searchParams.get('next'))}` : ''}`;

  return (
    <div className="container-page flex min-h-[70vh] items-center justify-center pb-14 pt-7 sm:pt-10">
      <div className="card grid w-full max-w-4xl overflow-hidden md:grid-cols-[1.02fr_1fr]">
        <div className="relative hidden flex-col justify-between overflow-hidden border-r border-white/[0.06] bg-ink-950 p-8 md:flex lg:p-10">
          <div
            className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-brand/20 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-ember-500/15 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage: 'repeating-linear-gradient(115deg, transparent 0 34px, rgba(242,184,75,0.5) 34px 35px)',
            }}
            aria-hidden="true"
          />
          <div className="relative">
            <Logo />
            <p className="eyebrow mt-12">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Member access
            </p>
            <h2 className="mt-3 font-display text-[3.25rem] leading-[0.9] tracking-[0.02em] text-white lg:text-[3.75rem]">
              Your next movie night <span className="text-gradient-gold">starts here.</span>
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-6 text-zinc-400">
              Track what you want to watch, keep your viewing history in one place, and discover cinema from every industry.
            </p>
          </div>
          <div className="relative mt-10 flex items-center gap-2 text-xs text-zinc-500">
            <Clapperboard className="h-4 w-4 text-brand-400" aria-hidden="true" />
            Powered by TMDB metadata
          </div>
        </div>

        <div className="p-5 sm:p-9 lg:p-10">
          <div className="md:hidden">
            <Logo />
          </div>
          <p className="eyebrow mt-6 md:mt-0">{isRegister ? 'Join MovieTown' : 'Welcome back'}</p>
          <h1 className="mt-2 font-display text-[2.5rem] leading-[0.95] tracking-[0.02em] text-white sm:text-[2.9rem]">
            {isRegister ? 'Create your account' : 'Sign in to continue'}
          </h1>
          <p className="mt-2 text-sm text-zinc-500">
            {isRegister ? 'Free account. No credit card required.' : 'Access your watchlist and viewing history.'}
          </p>

          {error ? (
            <div className="alert-error mt-5" role="alert">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <form onSubmit={submit} className="mt-6 space-y-4">
            {isRegister ? (
              <div>
                <label htmlFor="auth-name" className="label">Name</label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
                  <input
                    id="auth-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    required
                    minLength={2}
                    maxLength={80}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="input pl-10"
                    placeholder="Your name"
                  />
                </div>
              </div>
            ) : null}

            <div>
              <label htmlFor="auth-email" className="label">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="input pl-10"
                  placeholder="you@example.com"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="label">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
                <input
                  id="auth-password"
                  name="password"
                  type="password"
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  required
                  minLength={isRegister ? 10 : 1}
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="input pl-10"
                  placeholder={isRegister ? 'At least 10 characters' : 'Your password'}
                />
              </div>
            </div>

            {isRegister ? (
              <div>
                <label htmlFor="auth-confirm" className="label">Confirm password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
                  <input
                    id="auth-confirm"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={10}
                    maxLength={128}
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    className="input pl-10"
                    placeholder="Repeat your password"
                  />
                </div>
              </div>
            ) : null}

            <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {isRegister ? 'Create account' : 'Sign in'}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-zinc-500">
            {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
            <Link to={switchLink} className="font-semibold text-brand-300 transition-colors hover:text-brand-200">
              {isRegister ? 'Sign in' : 'Create one'}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
