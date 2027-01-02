import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Loader2,
  Mail,
  MailCheck,
  ShieldCheck,
} from 'lucide-react';
import AuthShell from '../components/AuthShell.jsx';
import { useSEO } from '../lib/seo.js';
import { api } from '../lib/api.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPassword() {
  useSEO({
    title: 'Forgot Password',
    description: 'Request a secure password reset link for your MovieTown account.',
    robots: 'noindex,nofollow',
    canonical: '/forgot-password',
  });

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    const trimmed = email.trim();
    if (!trimmed) {
      setError('Enter your email address.');
      return;
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      setError('Enter a valid email address.');
      return;
    }
    setBusy(true);
    try {
      const result = await api.post('/auth/forgot-password', { email: trimmed });
      setSent({
        email: trimmed,
        expiresInMinutes: Number(result?.expiresInMinutes) > 0 ? Number(result.expiresInMinutes) : 30,
      });
    } catch (requestError) {
      setError(requestError?.message || 'Unable to send the reset link. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Forgot your password?"
      subtitle="Enter your email and we'll send you a secure link to choose a new password."
      panelEyebrow="Account recovery"
      panelTitle={(
        <>
          Lost the key? <span className="text-gradient-gold">We&apos;ll get you back in.</span>
        </>
      )}
      panelDescription="Request a secure, single-use reset link. Links expire quickly and only work once, so your account stays protected."
    >
      {sent ? (
        <div className="mt-6 animate-fade-up" role="status" aria-live="polite">
          <div className="rounded-2xl border border-brand/25 bg-brand/[0.07] p-5 sm:p-6">
            <span className="icon-tile h-11 w-11 rounded-2xl">
              <MailCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-white">Check your inbox</h2>
            <p className="mt-1.5 text-sm leading-6 text-zinc-400">
              If an account exists for{' '}
              <span className="break-all font-semibold text-zinc-100">{sent.email}</span>, we&apos;ve sent a secure
              password reset link. It expires in {sent.expiresInMinutes}{' '}
              {sent.expiresInMinutes === 1 ? 'minute' : 'minutes'} and can only be used once.
            </p>
            <p className="mt-3 text-xs leading-5 text-zinc-500">
              Can&apos;t see it? Check your spam or promotions folder, or request another link below.
            </p>
          </div>
          <div className="mt-5 flex flex-col gap-3">
            <Link to="/login" className="btn-primary w-full py-3">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to sign in
            </Link>
            <button
              type="button"
              className="btn-secondary w-full py-3"
              onClick={() => {
                setSent(null);
                setError('');
              }}
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              Use a different email
            </button>
          </div>
          <p className="mt-5 text-center text-xs leading-5 text-zinc-500">
            Reset links expire quickly for your security. You can request a new one at any time.
          </p>
        </div>
      ) : (
        <>
          {error ? (
            <div id="forgot-error" className="alert-error mt-5 animate-slide-down" role="alert">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="forgot-email" className="label">Email address</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
                <input
                  id="forgot-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (error) setError('');
                  }}
                  className="input pl-10"
                  placeholder="you@example.com"
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'forgot-error' : 'forgot-email-hint'}
                />
              </div>
              <p id="forgot-email-hint" className="mt-1.5 text-xs text-zinc-500">
                Use the email address you registered with.
              </p>
            </div>

            <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Mail className="h-4 w-4" aria-hidden="true" />
              )}
              {busy ? 'Sending link...' : 'Send reset link'}
            </button>
          </form>

          <p className="mt-4 flex items-start justify-center gap-1.5 text-center text-xs leading-5 text-zinc-500">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-400" aria-hidden="true" />
            <span>For your security, we show the same confirmation whether or not an account exists.</span>
          </p>

          <p className="mt-5 text-center text-sm text-zinc-500">
            Remembered your password?{' '}
            <Link to="/login" className="font-semibold text-brand-300 transition-colors hover:text-brand-200">
              Sign in
            </Link>
          </p>
          <p className="mt-2 text-center text-sm text-zinc-500">
            New to MovieTown?{' '}
            <Link to="/register" className="font-semibold text-brand-300 transition-colors hover:text-brand-200">
              Create an account
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
