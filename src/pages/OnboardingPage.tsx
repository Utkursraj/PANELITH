import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  GENRES,
  PROTAGONIST_TYPES,
  PUBLICATION_PREFERENCES,
  READING_MOODS,
  ROMANCE_PREFERENCES,
  THEMES,
} from '../lib/constants';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { ManhwaCover } from '../components/ManhwaCover';
import type { UserPreferences } from '../types/manhwa';

const STEPS = [
  'Favourite Genres',
  'Favourite Manhwa',
  'Preferred Protagonist',
  'Preferred Themes',
  'Romance Preference',
  'Publication Preference',
  'Reading Mood',
];

export function OnboardingPage() {
  const { preferences, updateUserPreferencesData } = useAuth();
  const { catalog } = useCatalog();
  const navigate = useNavigate();
  const hydratedRef = useRef(false);

  const [step, setStep] = useState(0);
  const [favoriteGenres, setFavoriteGenres] = useState<string[]>(preferences?.favoriteGenres || []);
  const [favoriteManhwaIds, setFavoriteManhwaIds] = useState<string[]>(preferences?.favoriteManhwaIds || []);
  const [protagonistTypes, setProtagonistTypes] = useState<string[]>(preferences?.protagonistTypes || []);
  const [preferredThemes, setPreferredThemes] = useState<string[]>(preferences?.preferredThemes || []);
  const [romancePreference, setRomancePreference] = useState<UserPreferences['romancePreference']>(
    preferences?.romancePreference || 'no_preference'
  );
  const [publicationPreference, setPublicationPreference] = useState<UserPreferences['publicationPreference']>(
    preferences?.publicationPreference || 'both'
  );
  const [readingMoods, setReadingMoods] = useState<string[]>(preferences?.readingMoods || []);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!preferences || hydratedRef.current) return;
    hydratedRef.current = true;
    setFavoriteGenres(preferences.favoriteGenres || []);
    setFavoriteManhwaIds(preferences.favoriteManhwaIds || []);
    setProtagonistTypes(preferences.protagonistTypes || []);
    setPreferredThemes(preferences.preferredThemes || []);
    setRomancePreference(preferences.romancePreference || 'no_preference');
    setPublicationPreference(preferences.publicationPreference || 'both');
    setReadingMoods(preferences.readingMoods || []);
  }, [preferences]);

  const toggleItem = (list: string[], setter: (v: string[]) => void, item: string, max: number) => {
    if (list.includes(item)) {
      setter(list.filter((i) => i !== item));
    } else if (list.length < max) {
      setter([...list, item]);
    }
  };

  const handleFinish = async (skipped = false) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await updateUserPreferencesData(
        {
          favoriteGenres,
          favoriteManhwaIds,
          protagonistTypes,
          preferredThemes,
          romancePreference,
          publicationPreference,
          readingMoods,
        },
        skipped ? { skipped: true, completed: false } : { completed: true, skipped: false }
      );
      navigate('/home', { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save preferences. Please retry.');
    } finally {
      setSaving(false);
    }
  };

  const sampleManhwa = catalog.slice(0, 12);

  return (
    <div className="max-w-4xl mx-auto px-4 py-12 space-y-8">
      <div className="flex items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] font-mono-tabular text-[#C6A358]">
            Taste Calibration · Step {step + 1} / {STEPS.length}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--text-primary)] mt-1">
            {STEPS[step]}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => handleFinish(true)}
          disabled={saving}
          className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-4"
        >
          Skip for now
        </button>
      </div>

      {errorMsg && (
        <div className="border-l-2 border-rose-500 bg-[var(--bg-surface)] px-4 py-3 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-7 gap-1.5">
        {STEPS.map((label, idx) => (
          <div
            key={label}
            className={`h-[2px] transition-colors ${
              idx <= step ? 'bg-[#C6A358]' : 'bg-[var(--border-hairline)]'
            }`}
          />
        ))}
      </div>

      <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[2px] p-6 sm:p-8 min-h-[340px]">
        {step === 0 && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">
              Choose up to 8 genres you naturally gravitate toward.
            </p>
            <div className="flex flex-wrap gap-2">
              {GENRES.map((g) => {
                const active = favoriteGenres.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => toggleItem(favoriteGenres, setFavoriteGenres, g, 8)}
                    className={`px-4 py-2 text-xs font-medium rounded-[2px] border transition-colors ${
                      active
                        ? 'bg-[var(--text-primary)] border-[var(--text-primary)] text-[var(--bg-canvas)]'
                        : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {g}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">
              Pick any catalog titles you already enjoyed to calibrate recommendations.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {sampleManhwa.map((m) => {
                const active = favoriteManhwaIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleItem(favoriteManhwaIds, setFavoriteManhwaIds, m.id, 15)}
                    className={`text-left rounded-[2px] overflow-hidden border transition-colors ${
                      active ? 'border-[#C6A358]' : 'border-[var(--border-hairline)]'
                    }`}
                  >
                    <div className="relative">
                      <ManhwaCover src={m.coverImage} alt={m.title} title={m.title} />
                      {active && (
                        <div className="absolute top-2 right-2 w-6 h-6 bg-[#C6A358] text-[#0B0B0D] flex items-center justify-center">
                          <Check className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </div>
                    <div className="p-2.5 text-xs font-medium text-[var(--text-primary)] line-clamp-1">
                      {m.title}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">
              Which protagonist archetypes do you prefer following?
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {PROTAGONIST_TYPES.map((p) => {
                const active = protagonistTypes.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => toggleItem(protagonistTypes, setProtagonistTypes, p, 8)}
                    className={`px-4 py-3 text-sm font-medium rounded-[2px] border text-left transition-colors ${
                      active
                        ? 'bg-[var(--text-primary)] border-[var(--text-primary)] text-[var(--bg-canvas)]'
                        : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">
              Select your favorite recurring story hooks and world-building themes.
            </p>
            <div className="flex flex-wrap gap-2">
              {THEMES.slice(0, 9).map((t) => {
                const active = preferredThemes.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleItem(preferredThemes, setPreferredThemes, t, 9)}
                    className={`px-4 py-2 text-xs font-medium rounded-[2px] border transition-colors ${
                      active
                        ? 'bg-[var(--text-primary)] border-[var(--text-primary)] text-[var(--bg-canvas)]'
                        : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">
              How much romance do you want in your recommended stories?
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ROMANCE_PREFERENCES.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRomancePreference(opt.value)}
                  className={`px-4 py-3.5 text-sm font-medium rounded-[2px] border text-left transition-colors ${
                    romancePreference === opt.value
                      ? 'bg-[var(--text-primary)] border-[var(--text-primary)] text-[var(--bg-canvas)]'
                      : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">
              Do you prefer finished series or ongoing serializations?
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {PUBLICATION_PREFERENCES.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPublicationPreference(opt.value)}
                  className={`px-4 py-3.5 text-sm font-medium rounded-[2px] border text-left transition-colors ${
                    publicationPreference === opt.value
                      ? 'bg-[var(--text-primary)] border-[var(--text-primary)] text-[var(--bg-canvas)]'
                      : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">
              Choose the atmospheres and reading moods you enjoy most.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {READING_MOODS.map((m) => {
                const active = readingMoods.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleItem(readingMoods, setReadingMoods, m, 6)}
                    className={`px-4 py-3 text-sm font-medium rounded-[2px] border text-left transition-colors ${
                      active
                        ? 'bg-[var(--text-primary)] border-[var(--text-primary)] text-[var(--bg-canvas)]'
                        : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-[2px] border border-[var(--border-hairline)] text-[var(--text-secondary)] disabled:opacity-40"
        >
          <ChevronLeft className="w-4 h-4" /> Previous
        </button>

        {step < STEPS.length - 1 ? (
          <button
            type="button"
            onClick={() => setStep((s) => s + 1)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium rounded-[2px] bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90"
          >
            Continue <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleFinish(false)}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-6 py-2.5 text-xs font-medium rounded-[2px] bg-[#C6A358] text-[#0B0B0D] disabled:opacity-50"
          >
            {saving ? 'Saving Preferences...' : 'Complete Calibration'}
          </button>
        )}
      </div>
    </div>
  );
}
