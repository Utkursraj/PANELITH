import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { formatFirebaseAuthError, useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { signInWithGoogle, signInWithEmail } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: { pathname?: string; search?: string } })?.from;
  const redirectTarget = fromPath?.pathname
    ? `${fromPath.pathname}${fromPath.search || ''}`
    : '/home';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const { isNewUser } = await signInWithGoogle();
      if (isNewUser) {
        navigate('/onboarding', { replace: true });
      } else {
        navigate(redirectTarget, { replace: true });
      }
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }
    setLoading(true);
    try {
      await signInWithEmail(email, password);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-14">
      <div className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[2px] p-8 sm:p-10 space-y-7">
        <div className="space-y-3 border-b border-[var(--border-hairline)] pb-6">
          <BrandLogo />
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#C6A358] pt-2">
            Member Access
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--text-primary)] leading-tight">
            Sign in to Panelith
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Sync your reading ledger, saved plates, and recommendation history.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-[2px] border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300 leading-relaxed"
          >
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={googleLoading || loading}
          className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-[2px] bg-[#F2EFE9] text-[#0B0B0D] font-semibold text-xs uppercase tracking-[0.12em] hover:bg-white transition-colors disabled:opacity-60"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
            />
          </svg>
          {googleLoading ? 'Opening Google Sign-In...' : 'Continue with Google'}
        </button>

        <div className="relative flex items-center">
          <div className="flex-grow border-t border-[var(--border-hairline)]" />
          <span className="shrink mx-3 text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Or Email
          </span>
          <div className="flex-grow border-t border-[var(--border-hairline)]" />
        </div>

        <form onSubmit={handleEmailSignIn} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="block text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[var(--text-muted)]"
            >
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="reader@example.com"
              className="w-full px-3.5 py-2.5 text-sm rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#C6A358]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[var(--text-muted)]"
              >
                Password
              </label>
              <Link to="/forgot-password" className="text-xs text-[#C6A358] hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 text-sm rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#C6A358]"
            />
          </div>

          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full py-3 px-4 text-xs font-semibold uppercase tracking-[0.14em] rounded-[2px] bg-[#7D6BA3] text-[#F2EFE9] hover:bg-[#6E5C93] transition-colors disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="space-y-3 pt-4 border-t border-[var(--border-hairline)]">
          <p className="text-xs text-[var(--text-secondary)]">
            New to PANELITH?{' '}
            <Link to="/signup" className="text-[#C6A358] font-medium hover:underline">
              Create account
            </Link>
          </p>
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            By continuing, you agree to our{' '}
            <Link to="/terms" className="underline hover:text-[var(--text-secondary)]">
              Terms
            </Link>{' '}
            and{' '}
            <Link to="/privacy" className="underline hover:text-[var(--text-secondary)]">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
