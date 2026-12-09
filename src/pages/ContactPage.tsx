import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { usePageMeta } from '../lib/usePageMeta';
import type { FeedbackMessage } from '../types/manhwa';

export function ContactPage() {
  usePageMeta({
    title: 'Contact & Feedback — PANELITH',
    description: 'Report metadata corrections, submit feature requests, or contact the PANELITH curation team.',
    canonicalPath: '/contact',
  });

  const { user, profile } = useAuth();
  const [name, setName] = useState(profile?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [category, setCategory] = useState<FeedbackMessage['category']>('metadata');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (message.trim().length < 10) {
      setError('Please enter at least 10 characters so our team has enough context.');
      return;
    }
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'feedback_messages'), {
        userId: user ? user.uid : '',
        name: (name.trim() || 'Reader').slice(0, 80),
        email: email.trim().slice(0, 254),
        category,
        message: message.trim().slice(0, 2000),
        status: 'new',
        createdAt: serverTimestamp(),
      });
      setSent(true);
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div className="space-y-2 border-b border-[var(--border-hairline)] pb-6">
        <p className="text-[11px] font-mono-tabular uppercase tracking-[0.18em] text-[#C6A358]">
          Editorial Desk
        </p>
        <h1 className="font-display text-4xl font-semibold text-[var(--text-primary)]">
          Contact & Corrections
        </h1>
        <p className="text-sm text-[var(--text-secondary)] max-w-prose">
          Spot incorrect chapter counts, missing official reading links, or catalog discrepancies? Send a note directly to the curation desk.
        </p>
      </div>

      {sent ? (
        <div className="rounded-[2px] border border-emerald-500/30 bg-emerald-500/10 p-6 space-y-4 text-sm text-emerald-200">
          <p className="font-display text-xl text-[var(--text-primary)]">Note logged with the editorial desk.</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Our administrators review metadata corrections and feedback directly from the moderation inbox.
          </p>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] rounded-[2px] bg-[#7D6BA3] text-[#F2EFE9]"
          >
            Send Another Note
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-5 text-sm"
        >
          {error && (
            <div className="rounded-[2px] border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="contact-name"
                className="block text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[var(--text-muted)]"
              >
                Name
              </label>
              <input
                id="contact-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3.5 py-2.5 text-xs rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[#C6A358]"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="contact-email"
                className="block text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[var(--text-muted)]"
              >
                Email
              </label>
              <input
                id="contact-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-xs rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[#C6A358]"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="contact-category"
              className="block text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[var(--text-muted)]"
            >
              Topic
            </label>
            <select
              id="contact-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as FeedbackMessage['category'])}
              className="w-full px-3.5 py-2.5 text-xs rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[#C6A358]"
            >
              <option value="metadata">Catalog / Metadata Correction</option>
              <option value="bug">Bug Report</option>
              <option value="feature">Feature Request</option>
              <option value="general">General Inquiry</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="contact-message"
              className="block text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[var(--text-muted)]"
            >
              Message
            </label>
            <textarea
              id="contact-message"
              required
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Include manhwa title, URL, or issue details..."
              className="w-full px-3.5 py-2.5 text-xs rounded-[2px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[#C6A358]"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] rounded-[2px] bg-[#7D6BA3] text-[#F2EFE9] hover:bg-[#6E5C93] disabled:opacity-50 transition-colors"
          >
            <Send className="w-3.5 h-3.5" /> {submitting ? 'Submitting...' : 'Submit Feedback'}
          </button>
        </form>
      )}
    </div>
  );
}
