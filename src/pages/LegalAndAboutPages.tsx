import { Link } from 'react-router-dom';
import { usePageMeta } from '../lib/usePageMeta';

export function AboutPage() {
  usePageMeta({
    title: 'About — PANELITH',
    description: 'PANELITH editorial mission, live source provenance, and grounded recommendation standards.',
    canonicalPath: '/about',
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-center border-b border-[var(--border-hairline)] pb-12">
        <div className="md:col-span-7 space-y-4">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.18em] text-[#C6A358]">
            Colophon & Editorial Standard
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[var(--text-primary)] leading-[1.06]">
            Discover Beyond the Panels.
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-prose">
            PANELITH is an independent digital manhwa magazine, personal reading archive, and grounded discovery index built specifically for Korean webtoons and serialized manhwa. Every catalog record tracks its external source provenance and last-verified timestamp without fabricated scores or unverified rumors.
          </p>
          <div className="pt-2 flex flex-wrap gap-3 text-xs">
            <Link
              to="/discover"
              className="px-4 py-2.5 rounded-[2px] bg-[#F2EFE9] text-[#0B0B0D] font-semibold uppercase tracking-[0.12em] hover:bg-white transition-colors"
            >
              Browse Catalog
            </Link>
            <Link
              to="/ai-finder"
              className="px-4 py-2.5 rounded-[2px] border border-[var(--border-hairline)] text-[var(--text-primary)] uppercase tracking-[0.12em] hover:border-[#C6A358]/60 transition-colors"
            >
              Open Story Finder
            </Link>
          </div>
        </div>

        <div className="md:col-span-5">
          <div className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 aspect-[4/5] flex flex-col justify-between">
            <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-[var(--text-muted)]">
              <span>PLATE NO. 01</span>
              <span className="text-[#C6A358]">ANILIST · MANGADEX</span>
            </div>

            <div className="my-auto py-6 flex items-center justify-center">
              <svg
                viewBox="0 0 180 220"
                className="w-40 h-48 text-[var(--text-primary)]"
                fill="none"
                aria-hidden="true"
              >
                <rect x="20" y="14" width="140" height="192" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
                <rect x="34" y="28" width="50" height="164" stroke="currentColor" strokeOpacity="0.85" strokeWidth="1.5" />
                <rect x="96" y="28" width="50" height="92" fill="#7D6BA3" fillOpacity="0.22" stroke="#7D6BA3" strokeWidth="1.2" />
                <rect x="96" y="132" width="50" height="60" fill="#C6A358" fillOpacity="0.16" stroke="#C6A358" strokeWidth="1.2" />
                <line x1="20" y1="206" x2="160" y2="206" stroke="#C6A358" strokeWidth="1.5" />
              </svg>
            </div>

            <div className="border-t border-[var(--border-hairline)] pt-4 space-y-1">
              <p className="font-display text-lg text-[var(--text-primary)]">Panelith Monograph Index</p>
              <p className="text-xs text-[var(--text-muted)]">
                Find stories worth getting lost in — organized by cadence, lead archetype, and verifiable edition data.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="space-y-2">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#C6A358]">01 / Provenance</p>
          <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
            Verified Source Adapters
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Entries are normalized from AniList GraphQL and MangaDex public endpoints alongside administrator-curated additions. Official links appear only when verified in provider records.
          </p>
        </div>
        <div className="space-y-2">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#C6A358]">02 / Discovery</p>
          <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
            Deterministic Grounding
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Story Finder parses natural-language constraints into hard exclusions and soft preferences, filtering the verified catalog before assembling explanations.
          </p>
        </div>
        <div className="space-y-2">
          <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#C6A358]">03 / Ledger</p>
          <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
            Private Reader Archive
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Personal library tracking, chapter counts, custom shelves, and exportable JSON records remain under your control with explicit public-visibility toggles.
          </p>
        </div>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  usePageMeta({
    title: 'Privacy Policy — PANELITH',
    description: 'How PANELITH handles authentication records, private reading libraries, and user data exports.',
    canonicalPath: '/privacy',
  });

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div className="border-b border-[var(--border-hairline)] pb-6 space-y-2">
        <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#C6A358]">Legal Ledger</p>
        <h1 className="font-display text-4xl font-semibold text-[var(--text-primary)]">Privacy Policy</h1>
        <p className="text-xs font-mono-tabular text-[var(--text-muted)]">Effective Date: December 2026</p>
      </div>
      <div className="space-y-6 text-sm text-[var(--text-secondary)] leading-relaxed">
        <section className="space-y-2 border-b border-[var(--border-hairline)] pb-6">
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">1. Information We Collect</h2>
          <p>
            When you sign in with Google OAuth or email and password, PANELITH stores your Firebase Authentication UID, email address (isolated in private account storage), display name, unique username, profile image URL, and your reading library, favorites, bookmarks, reviews, and preferences.
          </p>
        </section>
        <section className="space-y-2 border-b border-[var(--border-hairline)] pb-6">
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">2. Data Isolation & Visibility</h2>
          <p>
            Your email address and personal library records are never exposed to other users. Public profile visibility, reading activity visibility, and review visibility can be toggled anytime from your Settings page.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">3. Data Export & Account Deletion</h2>
          <p>
            You can export all personal reading data as JSON, clear your search history, or permanently delete your account and associated records directly from Settings.
          </p>
        </section>
      </div>
    </div>
  );
}

export function TermsPage() {
  usePageMeta({
    title: 'Terms of Service — PANELITH',
    description: 'Platform guidelines, community conduct, and external provider attribution on PANELITH.',
    canonicalPath: '/terms',
  });

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div className="border-b border-[var(--border-hairline)] pb-6 space-y-2">
        <p className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#C6A358]">Legal Ledger</p>
        <h1 className="font-display text-4xl font-semibold text-[var(--text-primary)]">Terms of Service</h1>
        <p className="text-xs font-mono-tabular text-[var(--text-muted)]">Effective Date: December 2026</p>
      </div>
      <div className="space-y-6 text-sm text-[var(--text-secondary)] leading-relaxed">
        <section className="space-y-2 border-b border-[var(--border-hairline)] pb-6">
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">1. Platform Purpose</h2>
          <p>
            PANELITH provides metadata discovery, personal reading tracking, and grounded recommendations for manhwa. PANELITH does not host pirated chapters and links only to verified official reading platforms when available.
          </p>
        </section>
        <section className="space-y-2 border-b border-[var(--border-hairline)] pb-6">
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">2. Community Conduct</h2>
          <p>
            Reviews must respect spoiler tags and must not contain harassment, spam, or abusive content. Administrators may hide flagged reviews or resolve user reports to maintain community quality.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">3. Attribution</h2>
          <p>
            External catalog metadata and cover artwork remain the property of their respective creators, publishers, and data providers (AniList and MangaDex).
          </p>
        </section>
      </div>
    </div>
  );
}
