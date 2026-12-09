import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { formatFirebaseAuthError, useAuth } from '../context/AuthContext';

export function ForgotPasswordPage() {
  const { sendResetEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await sendResetEmail(email);
      setSent(true);
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-14">
      <div className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[2px] p-8 sm:p-10 space-y-7">
        <div className="space-y-3 border-b border-[var(--border-hairline)] pb-6">
          <BrandLogo />
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#C6A358] pt-2">
            Account Recovery
          </p>
          <h1 className="font-display text-3xl font-semibold text-[var(--text-primary)] leading-tight">
            Reset your password
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Enter your registered email and we will dispatch a password reset link.
          </p>
        </div>

        {error && (
          <div className="rounded-[2px] border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            {error}
          </div>
        )}

        {sent ? (
          <div className="rounded-[2px] border border-emerald-500/30 bg-emerald-500/10 p-5 text-xs text-emerald-200 space-y-2 leading-relaxed">
            <p className="font-semibold uppercase tracking-[0.12em]">Reset Link Dispatched</p>
            <p>
              If an email/password account exists for {email}, a reset link has been sent to your inbox.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="reset-email"
                className="block text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[var(--text-muted)]"
              >
                Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="reader@example.com"
                className="w-full px-3.5 py-2.5 text-sm rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#C6A358]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 text-xs font-semibold uppercase tracking-[0.14em] rounded-[2px] bg-[#7D6BA3] text-[#F2EFE9] hover:bg-[#6E5C93] transition-colors disabled:opacity-60"
            >
              {loading ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-[var(--border-hairline)] text-xs">
          <Link to="/login" className="text-[#C6A358] hover:underline">
            Return to Sign In →
          </Link>
        </div>
      </div>
    </div>
  );
}
