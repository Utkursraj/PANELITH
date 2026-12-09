import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { formatFirebaseAuthError, useAuth } from '../context/AuthContext';

export function SignupPage() {
  const { signInWithGoogle, signUpWithEmail } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      const { isNewUser } = await signInWithGoogle();
      navigate(isNewUser ? '/onboarding' : '/home', { replace: true });
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!displayName.trim()) {
      setError('Please enter a display name.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await signUpWithEmail(email, password, displayName);
      navigate('/onboarding', { replace: true });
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
            New Reader Registration
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--text-primary)] leading-tight">
            Create your account
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Archive series, log chapters, and curate custom reading shelves.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-[2px] border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300"
          >
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-[2px] bg-[#F2EFE9] text-[#0B0B0D] font-semibold text-xs uppercase tracking-[0.12em] hover:bg-white transition-colors disabled:opacity-60"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
            <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
          </svg>
          Continue with Google
        </button>

        <div className="relative flex items-center">
          <div className="flex-grow border-t border-[var(--border-hairline)]" />
          <span className="shrink mx-3 text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Or With Email
          </span>
          <div className="flex-grow border-t border-[var(--border-hairline)]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="signup-name"
              className="block text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[var(--text-muted)]"
            >
              Display Name
            </label>
            <input
              id="signup-name"
              type="text"
              required
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Sung Jinwoo"
              className="w-full px-3.5 py-2.5 text-sm rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#C6A358]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="signup-email"
              className="block text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[var(--text-muted)]"
            >
              Email Address
            </label>
            <input
              id="signup-email"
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
            <label
              htmlFor="signup-pass"
              className="block text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[var(--text-muted)]"
            >
              Password (min 8 characters)
            </label>
            <input
              id="signup-pass"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[#C6A358]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="signup-confirm"
              className="block text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[var(--text-muted)]"
            >
              Confirm Password
            </label>
            <input
              id="signup-confirm"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[#C6A358]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 text-xs font-semibold uppercase tracking-[0.14em] rounded-[2px] bg-[#7D6BA3] text-[#F2EFE9] hover:bg-[#6E5C93] transition-colors disabled:opacity-60"
          >
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <div className="space-y-2 pt-4 border-t border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]">
          <p>
            Already have an account?{' '}
            <Link to="/login" className="text-[#C6A358] font-medium hover:underline">
              Sign in
            </Link>
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Review our{' '}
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
