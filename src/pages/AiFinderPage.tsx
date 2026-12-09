import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Send } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { ManhwaCard } from '../components/ManhwaCard';
import { usePageMeta } from '../lib/usePageMeta';
import type { AiFinderResponse } from '../types/manhwa';

export function AiFinderPage() {
  usePageMeta({
    title: 'AI Story Finder & Catalog Q&A — PANELITH',
    description:
      'Query Gemini-powered natural-language manhwa discovery grounded strictly in verified catalog records.',
    canonicalPath: '/ai-finder',
  });

  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'assistant' ? 'assistant' : 'finder';
  const initialManhwaId = searchParams.get('manhwa') || '';

  const { user, preferences, getIdToken } = useAuth();
  const { catalog } = useCatalog();

  const [activeTab, setActiveTab] = useState<'finder' | 'assistant'>(initialTab);

  // AI Finder state
  const [finderPrompt, setFinderPrompt] = useState('');
  const [finderLoading, setFinderLoading] = useState(false);
  const [finderError, setFinderError] = useState<string | null>(null);
  const [finderResult, setFinderResult] = useState<AiFinderResponse | null>(null);
  const [refinementPrompt, setRefinementPrompt] = useState('');

  // Catalog Assistant state
  const [spoilerMode, setSpoilerMode] = useState<'spoiler-free' | 'light-spoilers' | 'full-spoilers'>('spoiler-free');
  const [focusedManhwaId, setFocusedManhwaId] = useState(initialManhwaId);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<
    Array<{ role: 'user' | 'assistant'; text: string; citedTitles?: Array<{ id: string; title: string }> }>
  >([]);

  const runFinderQuery = async (queryText: string) => {
    if (!queryText.trim()) return;
    setFinderLoading(true);
    setFinderError(null);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/ai/finder', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          query: queryText,
          userPreferences: preferences
            ? {
                favoriteGenres: preferences.favoriteGenres,
                romancePreference: preferences.romancePreference,
                protagonistTypes: preferences.protagonistTypes,
              }
            : undefined,
          extraCatalog: catalog.filter((m) => m.sourceName === 'manual').slice(0, 30),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'AI Finder request failed.');
      }
      const typed = json as AiFinderResponse;
      setFinderResult(typed);

      if (user) {
        await addDoc(collection(db, 'recommendation_history'), {
          userId: user.uid,
          prompt: queryText.slice(0, 1000),
          extractedSummary: (typed.extractedIntent.hardConstraintsSummary || '').slice(0, 500),
          recommendedIds: typed.recommendations.map((r) => r.manhwa.id).slice(0, 20),
          createdAt: serverTimestamp(),
        }).catch(() => undefined);
      }
    } catch (err) {
      setFinderError(err instanceof Error ? err.message : 'Unable to run AI Finder.');
    } finally {
      setFinderLoading(false);
    }
  };

  const handleFinderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runFinderQuery(finderPrompt);
  };

  const handleMatchFavorites = () => {
    const parts: string[] = ['Recommend manhwa matching my taste'];
    if (preferences?.favoriteGenres?.length) {
      parts.push(`genres: ${preferences.favoriteGenres.slice(0, 4).join(', ')}`);
    }
    if (preferences?.protagonistTypes?.length) {
      parts.push(`protagonist traits: ${preferences.protagonistTypes.slice(0, 3).join(', ')}`);
    }
    if (preferences?.romancePreference === 'no_romance') {
      parts.push('strictly no romance');
    } else if (preferences?.romancePreference && preferences.romancePreference !== 'no_preference') {
      parts.push(`romance level: ${preferences.romancePreference}`);
    }
    if (preferences?.publicationPreference && preferences.publicationPreference !== 'both') {
      parts.push(`${preferences.publicationPreference} series preferred`);
    }
    const prompt = `${parts.join('; ')}.`;
    setFinderPrompt(prompt);
    runFinderQuery(prompt);
  };

  const handleRefine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refinementPrompt.trim()) return;
    const combined = `${finderPrompt}. Refinement: ${refinementPrompt}`;
    setFinderPrompt(combined);
    setRefinementPrompt('');
    runFinderQuery(combined);
  };

  const handleAssistantSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = chatInput.trim();
    if (!msg || chatLoading) return;
    const nextHistory = [...chatMessages, { role: 'user' as const, text: msg }];
    setChatMessages(nextHistory);
    setChatInput('');
    setChatLoading(true);

    try {
      const token = await getIdToken();
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: msg,
          spoilerMode,
          manhwaId: focusedManhwaId || undefined,
          history: chatMessages.map((m) => ({ role: m.role, text: m.text })),
          extraCatalog: catalog.filter((m) => m.sourceName === 'manual').slice(0, 30),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Assistant failed.');
      setChatMessages([
        ...nextHistory,
        { role: 'assistant', text: json.reply, citedTitles: json.citedTitles || [] },
      ]);
    } catch (err) {
      setChatMessages([
        ...nextHistory,
        {
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to reach PANELITH AI.',
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-b border-[var(--border-hairline)] pb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#C6A358] font-mono-tabular">
            Editorial Research Desk
          </p>
          <h1 className="font-display text-4xl font-semibold text-[var(--text-primary)] mt-1">
            AI Story Finder
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Natural-language catalog retrieval grounded strictly in verified PANELITH metadata.
          </p>
        </div>

        <div className="flex items-center gap-6 border-b sm:border-b-0 border-[var(--border-hairline)] text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('finder')}
            className={`pb-1.5 transition-colors ${
              activeTab === 'finder'
                ? 'text-[var(--text-primary)] font-medium border-b border-[#C6A358]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Story Finder
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('assistant')}
            className={`pb-1.5 transition-colors ${
              activeTab === 'assistant'
                ? 'text-[var(--text-primary)] font-medium border-b border-[#C6A358]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Catalog Q&amp;A
          </button>
        </div>
      </div>

      {activeTab === 'finder' ? (
        <div className="space-y-10">
          <form
            onSubmit={handleFinderSubmit}
            className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-6 sm:p-8 space-y-5"
          >
            <label htmlFor="ai-finder-input" className="block text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
              Describe what you want to read
            </label>
            <textarea
              id="ai-finder-input"
              rows={3}
              value={finderPrompt}
              onChange={(e) => setFinderPrompt(e.target.value)}
              placeholder='Example: "I want a completed fantasy manhwa with an intelligent, ruthless protagonist, regression, revenge, and no romance."'
              className="w-full px-4 py-3 text-sm rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[#C6A358]"
            />
            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={handleMatchFavorites}
                  className="px-3.5 py-1.5 rounded-[2px] border border-[#C6A358]/60 text-[#C6A358] hover:bg-[#C6A358]/10 transition-colors"
                >
                  Match My Favorites
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFinderPrompt(
                      'I want a completed fantasy manhwa with an intelligent, ruthless protagonist, regression, revenge, and no romance.'
                    )
                  }
                  className="px-3 py-1.5 rounded-[2px] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Ruthless Regression
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFinderPrompt('Ongoing murim martial arts manhwa with a weak to strong protagonist and minimal romance.')
                  }
                  className="px-3 py-1.5 rounded-[2px] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Murim Progression
                </button>
              </div>
              <button
                type="submit"
                disabled={finderLoading || !finderPrompt.trim()}
                className="px-6 py-2.5 text-xs font-medium tracking-wide rounded-[2px] bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-40"
              >
                {finderLoading ? 'Searching Catalog...' : 'Find Matches'}
              </button>
            </div>
          </form>

          {finderError && (
            <div className="border-l-2 border-rose-500 bg-[var(--bg-surface)] p-4 text-xs text-rose-300">
              {finderError}
            </div>
          )}

          {finderResult && (
            <div className="space-y-8">
              <div className="border-y border-[var(--border-hairline)] py-4 space-y-2 text-xs">
                <p className="font-mono-tabular text-[#C6A358] uppercase tracking-wider">
                  Extracted Constraints · {finderResult.honestNote}
                </p>
                <p className="text-[var(--text-secondary)] text-sm">
                  {finderResult.extractedIntent.hardConstraintsSummary || 'Parsed constraints applied.'}
                </p>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-[var(--text-muted)] font-mono-tabular pt-1">
                  {finderResult.extractedIntent.includeGenres.length > 0 && (
                    <span>Genres: {finderResult.extractedIntent.includeGenres.join(', ')}</span>
                  )}
                  {finderResult.extractedIntent.excludeGenres.length > 0 && (
                    <span className="text-rose-400">
                      Excluded: {finderResult.extractedIntent.excludeGenres.join(', ')}
                    </span>
                  )}
                  {finderResult.extractedIntent.includeThemes.length > 0 && (
                    <span>Themes: {finderResult.extractedIntent.includeThemes.join(', ')}</span>
                  )}
                  <span>Romance: {finderResult.extractedIntent.romancePreference}</span>
                  <span>Status: {finderResult.extractedIntent.publicationStatus}</span>
                </div>
              </div>

              {finderResult.recommendations.length === 0 ? (
                <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-10 text-center space-y-2">
                  <h2 className="font-display text-2xl font-semibold">No Exact Catalog Matches</h2>
                  <p className="text-sm text-[var(--text-secondary)] max-w-lg mx-auto">
                    {finderResult.honestNote}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                  {finderResult.recommendations.map((rec) => (
                    <div key={rec.manhwa.id} className="space-y-2.5">
                      <ManhwaCard manhwa={rec.manhwa} subtitleNote={rec.explanation} />
                      <div className="border-t border-[var(--border-hairline)] pt-2 text-[11px] space-y-1">
                        <p className="font-mono-tabular text-[#C6A358]">
                          Match {rec.matchScore}% · {rec.confidence || 'medium'} confidence
                        </p>
                        {rec.differencesNote && (
                          <p className="text-[var(--text-secondary)] leading-snug">
                            Trade-off: {rec.differencesNote}
                          </p>
                        )}
                        {rec.unknownFields.length > 0 && (
                          <p className="text-[var(--text-muted)]">Note: {rec.unknownFields[0]}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleRefine} className="flex gap-2 max-w-2xl pt-2">
                <input
                  type="text"
                  value={refinementPrompt}
                  onChange={(e) => setRefinementPrompt(e.target.value)}
                  placeholder="Refine results (e.g., 'Make it darker' or 'Allow ongoing series')..."
                  className="flex-1 px-4 py-2 text-xs rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
                />
                <button
                  type="submit"
                  disabled={finderLoading || !refinementPrompt.trim()}
                  className="px-4 py-2 text-xs font-medium rounded-[2px] border border-[#C6A358] text-[#C6A358] hover:bg-[#C6A358]/10 disabled:opacity-40"
                >
                  Refine
                </button>
              </form>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] p-6 space-y-5">
            <div className="space-y-1.5">
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Spoiler Policy
              </label>
              <select
                value={spoilerMode}
                onChange={(e) => setSpoilerMode(e.target.value as typeof spoilerMode)}
                className="w-full px-3 py-2 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              >
                <option value="spoiler-free">Spoiler-Free (Default)</option>
                <option value="light-spoilers">Light Spoilers</option>
                <option value="full-spoilers">Full Spoilers</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Focus Work (Optional)
              </label>
              <select
                value={focusedManhwaId}
                onChange={(e) => setFocusedManhwaId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-[2px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
              >
                <option value="">General Catalog Questions</option>
                {catalog.slice(0, 60).map((m) => (
                  <option key={m.id} value={m.id}>{m.title}</option>
                ))}
              </select>
            </div>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed border-t border-[var(--border-hairline)] pt-4">
              Responses are anchored to verified catalog records and explicitly state when chapter counts, endings, or romance levels are unknown.
            </p>
          </div>

          <div className="lg:col-span-8 border border-[var(--border-hairline)] bg-[var(--bg-surface)] rounded-[2px] flex flex-col min-h-[480px]">
            <div className="flex-1 p-6 divide-y divide-[var(--border-hairline)] overflow-y-auto max-h-[520px]">
              {chatMessages.length === 0 ? (
                <div className="py-16 text-center space-y-2">
                  <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                    Catalog Q&amp;A Desk
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
                    Ask about a manhwa&apos;s romance level, protagonist traits, publication status, or spoiler-free comparisons.
                  </p>
                </div>
              ) : (
                chatMessages.map((msg, i) => (
                  <div key={i} className="py-4 first:pt-0 space-y-2">
                    <p className="text-[11px] uppercase tracking-[0.16em] font-mono-tabular text-[#C6A358]">
                      {msg.role === 'user' ? 'Reader Query' : 'PANELITH Index'}
                    </p>
                    <p className="text-sm text-[var(--text-primary)] leading-[1.7] whitespace-pre-line">
                      {msg.text}
                    </p>
                    {msg.citedTitles && msg.citedTitles.length > 0 && (
                      <div className="pt-2 flex flex-wrap gap-4 text-xs">
                        {msg.citedTitles.map((c) => (
                          <Link key={c.id} to={`/manhwa/${c.id}`} className="text-[#C6A358] underline underline-offset-4">
                            View {c.title} →
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleAssistantSend}
              className="border-t border-[var(--border-hairline)] p-4 flex gap-2 bg-[var(--bg-canvas)]"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask a question about pacing, romance level, status, or similar titles..."
                className="flex-1 px-4 py-2 text-sm rounded-[2px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-[2px] bg-[var(--text-primary)] text-[var(--bg-canvas)] disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" />
                {chatLoading ? '...' : 'Ask'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
