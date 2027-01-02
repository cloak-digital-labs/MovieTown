import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Loader2, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';
import { useSEO } from '../lib/seo.js';
import AuthShell from '../components/AuthShell.jsx';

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
    <AuthShell
      eyebrow={isRegister ? 'Join MovieTown' : 'Welcome back'}
      title={isRegister ? 'Create your account' : 'Sign in to continue'}
      subtitle={isRegister ? 'Free account. No credit card required.' : 'Access your watchlist and viewing history.'}
    >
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
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <label htmlFor="auth-password" className="label mb-0">Password</label>
            {isRegister ? null : (
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-brand-300 transition-colors hover:text-brand-200"
              >
                Forgot password?
              </Link>
            )}
          </div>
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
    </AuthShell>
  );
}
