import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import AuthShell from '../components/AuthShell.jsx';
import { useSEO } from '../lib/seo.js';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';

const MIN_PASSWORD_LENGTH = 10;
const MAX_PASSWORD_LENGTH = 128;
const DEFAULT_INVALID = 'This password reset link is invalid or has expired. Please request a new one.';

const STRENGTH_STYLES = {
  0: { bar: 'bg-white/10', text: 'text-zinc-500', label: 'Enter a password' },
  1: { bar: 'bg-ember-500', text: 'text-ember-300', label: 'Weak' },
  2: { bar: 'bg-brand-600', text: 'text-brand-300', label: 'Fair' },
  3: { bar: 'bg-brand-400', text: 'text-brand-300', label: 'Good' },
  4: { bar: 'bg-emerald-400', text: 'text-emerald-400', label: 'Strong' },
};

function getPasswordStrength(value) {
  const checks = [
    { id: 'length', label: `At least ${MIN_PASSWORD_LENGTH} characters`, met: value.length >= MIN_PASSWORD_LENGTH },
    { id: 'case', label: 'Upper & lowercase letters', met: /[a-z]/.test(value) && /[A-Z]/.test(value) },
    { id: 'number', label: 'A number', met: /\d/.test(value) },
    { id: 'symbol', label: 'A symbol (recommended)', met: /[^A-Za-z0-9]/.test(value) },
  ];
  const met = checks.filter((check) => check.met).length;
  let level = 0;
  if (value.length > 0) {
    if (value.length < MIN_PASSWORD_LENGTH || met <= 1) level = 1;
    else if (met === 2) level = 2;
    else if (met === 3) level = 3;
    else level = 4;
  }
  return { checks, level, ...STRENGTH_STYLES[level] };
}

export default function ResetPassword() {
  useSEO({
    title: 'Reset Password',
    description: 'Choose a new password for your MovieTown account.',
    robots: 'noindex,nofollow',
    canonical: '/reset-password',
  });

  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tokenRef = useRef(undefined);
  if (tokenRef.current === undefined) {
    tokenRef.current = (searchParams.get('token') || '').trim();
  }
  const token = tokenRef.current;

  const [status, setStatus] = useState(token ? 'checking' : 'invalid');
  const [invalidReason, setInvalidReason] = useState(
    token ? '' : 'This reset link is missing its security token. Please request a new password reset email.',
  );
  const [checkError, setCheckError] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    (async () => {
      setStatus('checking');
      setCheckError('');
      try {
        const result = await api.post('/auth/reset-password/validate', { token });
        if (cancelled) return;
        if (result?.valid) {
          setExpiresAt(result.expiresAt || '');
          setStatus('ready');
        } else {
          setInvalidReason(DEFAULT_INVALID);
          setStatus('invalid');
        }
      } catch (requestError) {
        if (cancelled) return;
        if (requestError?.code === 'RESET_TOKEN_INVALID') {
          setInvalidReason(requestError.message || DEFAULT_INVALID);
          setStatus('invalid');
        } else {
          setCheckError(requestError?.message || 'We could not verify this reset link. Check your connection and try again.');
          setStatus('error');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, retryCount]);

  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const passwordTooShort = password.length > 0 && password.length < MIN_PASSWORD_LENGTH;
  const confirmMismatch = confirm.length > 0 && confirm !== password;
  const confirmMatches = confirm.length > 0 && confirm === password;

  const expiryLabel = useMemo(() => {
    if (!expiresAt) return '';
    const date = new Date(expiresAt);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }, [expiresAt]);

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (!password) {
      setError('Enter a new password.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (!confirm) {
      setError('Confirm your new password.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await api.post('/auth/reset-password', {
        token,
        newPassword: password,
        confirmPassword: confirm,
      });
      setStatus('done');
      setPassword('');
      setConfirm('');
      setShowPassword(false);
      setShowConfirm(false);
      try {
        await refresh();
      } catch {
        // Auth state refresh is best effort; the password is already reset.
      }
      try {
        navigate('/reset-password', { replace: true });
      } catch {
        // Ignore history failures in restricted environments.
      }
    } catch (requestError) {
      if (requestError?.code === 'RESET_TOKEN_INVALID') {
        setInvalidReason(requestError.message || DEFAULT_INVALID);
        setStatus('invalid');
      } else {
        setError(requestError?.message || 'Unable to reset your password. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Account security"
      title="Choose a new password"
      subtitle="Your reset link is secure, single-use and expires quickly."
      panelEyebrow="Account security"
      panelTitle={(
        <>
          Choose a new key. <span className="text-gradient-gold">Keep your seat.</span>
        </>
      )}
      panelDescription="Your new password is hashed securely before it is stored. Resetting it immediately signs out every existing session on all devices."
    >
      {status === 'checking' ? (
        <div className="mt-6 rounded-2xl border border-white/[0.07] bg-ink-900/60 p-5" role="status" aria-live="polite">
          <div className="flex items-center gap-3">
            <span className="icon-tile h-10 w-10 rounded-xl">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-white">Checking your reset link</p>
              <p className="text-xs text-zinc-500">This only takes a moment.</p>
            </div>
          </div>
          <div className="mt-4 space-y-2" aria-hidden="true">
            <div className="skeleton-shimmer h-10 rounded-xl" />
            <div className="skeleton-shimmer h-10 rounded-xl" />
            <div className="skeleton-shimmer h-11 rounded-full" />
          </div>
        </div>
      ) : null}

      {status === 'invalid' ? (
        <div className="mt-6 animate-fade-up" role="alert">
          <div className="rounded-2xl border border-ember-500/30 bg-ember-500/[0.07] p-5 sm:p-6">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-ember-500/30 bg-ember-500/10 text-ember-400">
              <XCircle className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-white">Reset link unavailable</h2>
            <p className="mt-1.5 text-sm leading-6 text-zinc-400">{invalidReason || DEFAULT_INVALID}</p>
            <p className="mt-2 text-xs leading-5 text-zinc-500">
              Reset links expire shortly and can only be used once. Request a fresh link to try again.
            </p>
          </div>
          <div className="mt-5 flex flex-col gap-3">
            <Link to="/forgot-password" className="btn-primary w-full py-3">
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Request a new link
            </Link>
            <Link to="/login" className="btn-secondary w-full py-3">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to sign in
            </Link>
          </div>
        </div>
      ) : null}

      {status === 'error' ? (
        <div className="mt-6 animate-fade-up" role="alert">
          <div className="alert-error">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{checkError}</span>
          </div>
          <div className="mt-5 flex flex-col gap-3">
            <button
              type="button"
              className="btn-primary w-full py-3"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
            <Link to="/forgot-password" className="btn-secondary w-full py-3">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              Request a new link
            </Link>
          </div>
        </div>
      ) : null}

      {status === 'done' ? (
        <div className="mt-6 animate-fade-up" role="status" aria-live="polite">
          <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.06] p-5 sm:p-6">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-400/10 text-emerald-400">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-white">Password updated</h2>
            <p className="mt-1.5 text-sm leading-6 text-zinc-400">
              Your MovieTown password has been changed. For your security, every existing session has been signed out.
            </p>
          </div>
          <div className="mt-5">
            <Link to="/login" className="btn-primary w-full py-3">
              Sign in with your new password
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <p className="mt-4 text-center text-xs leading-5 text-zinc-500">
            Use your new password on every device. Previous passwords and this reset link no longer work.
          </p>
        </div>
      ) : null}

      {status === 'ready' ? (
        <>
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-3.5 py-3 text-xs text-emerald-300">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Reset link verified{expiryLabel ? ` · valid until ${expiryLabel}` : ''}. Choose a new password below.
            </span>
          </div>

          {error ? (
            <div id="reset-error" className="alert-error mt-4 animate-slide-down" role="alert">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
            <div>
              <label htmlFor="reset-password" className="label">New password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
                <input
                  id="reset-password"
                  name="newPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={MIN_PASSWORD_LENGTH}
                  maxLength={MAX_PASSWORD_LENGTH}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (error) setError('');
                  }}
                  className="input pl-10 pr-12"
                  placeholder="At least 10 characters"
                  aria-invalid={passwordTooShort || undefined}
                  aria-describedby="reset-password-help reset-password-strength"
                  autoFocus
                />
                <button
                  type="button"
                  className="absolute right-1.5 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Hide new password' : 'Show new password'}
                  aria-pressed={showPassword}
                  aria-controls="reset-password"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
              {passwordTooShort ? (
                <p id="reset-password-help" className="mt-1.5 text-xs text-ember-300">
                  Use at least {MIN_PASSWORD_LENGTH} characters.
                </p>
              ) : (
                <p id="reset-password-help" className="mt-1.5 text-xs text-zinc-500">
                  Use {MIN_PASSWORD_LENGTH}+ characters with a mix of letters, numbers and symbols.
                </p>
              )}
              {password ? (
                <div id="reset-password-strength" className="mt-2.5" aria-live="polite">
                  <div className="flex items-center justify-between gap-3 text-[11px]">
                    <span className="font-semibold uppercase tracking-[0.14em] text-zinc-500">Password strength</span>
                    <span className={`font-semibold ${strength.text}`}>{strength.label}</span>
                  </div>
                  <div className="mt-1.5 flex gap-1.5" aria-hidden="true">
                    {[1, 2, 3, 4].map((step) => (
                      <span
                        key={step}
                        className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                          step <= strength.level ? strength.bar : 'bg-white/10'
                        }`}
                      />
                    ))}
                  </div>
                  <ul className="mt-2.5 grid grid-cols-1 gap-1.5 text-[11px] text-zinc-500 sm:grid-cols-2">
                    {strength.checks.map((check) => (
                      <li key={check.id} className={`flex items-center gap-1.5 ${check.met ? 'text-zinc-300' : ''}`}>
                        {check.met ? (
                          <Check className="h-3 w-3 shrink-0 text-emerald-400" aria-hidden="true" />
                        ) : (
                          <span className="h-1 w-1 shrink-0 rounded-full bg-zinc-600" aria-hidden="true" />
                        )}
                        {check.label}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            <div>
              <label htmlFor="reset-confirm-password" className="label">Confirm new password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
                <input
                  id="reset-confirm-password"
                  name="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={MIN_PASSWORD_LENGTH}
                  maxLength={MAX_PASSWORD_LENGTH}
                  value={confirm}
                  onChange={(event) => {
                    setConfirm(event.target.value);
                    if (error) setError('');
                  }}
                  className="input pl-10 pr-12"
                  placeholder="Repeat your new password"
                  aria-invalid={confirmMismatch || undefined}
                  aria-describedby={confirmMismatch ? 'reset-confirm-error' : undefined}
                />
                <button
                  type="button"
                  className="absolute right-1.5 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white"
                  onClick={() => setShowConfirm((visible) => !visible)}
                  aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}
                  aria-pressed={showConfirm}
                  aria-controls="reset-confirm-password"
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
              {confirmMismatch ? (
                <p id="reset-confirm-error" className="mt-1.5 text-xs text-ember-300">
                  Passwords do not match.
                </p>
              ) : null}
              {confirmMatches ? (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-400">
                  <Check className="h-3 w-3" aria-hidden="true" />
                  Passwords match.
                </p>
              ) : null}
            </div>

            <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              )}
              {busy ? 'Updating password...' : 'Reset password'}
            </button>
          </form>

          <div className="mt-5 flex flex-col items-center gap-2 text-center text-sm text-zinc-500">
            <p>
              Remembered your password?{' '}
              <Link to="/login" className="font-semibold text-brand-300 transition-colors hover:text-brand-200">
                Sign in
              </Link>
            </p>
            <p className="text-xs">
              Need a new link?{' '}
              <Link to="/forgot-password" className="font-semibold text-zinc-400 transition-colors hover:text-brand-200">
                Request another one
              </Link>
            </p>
          </div>
        </>
      ) : null}
    </AuthShell>
  );
}
