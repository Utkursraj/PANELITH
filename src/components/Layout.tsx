import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  ChevronDown,
  Compass,
  FolderHeart,
  Heart,
  History,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Scale,
  Search as SearchIcon,
  Settings,
  Shield,
  User as UserIcon,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useUserData } from '../context/UserDataContext';

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, profile, isAdmin, logout, resendVerification } = useAuth();
  const { notifications } = useUserData();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [verifyBannerDismissed, setVerifyBannerDismissed] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleLogout = async () => {
    setMenuOpen(false);
    setMobileNavOpen(false);
    await logout();
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors ${
      isActive
        ? 'text-[var(--text-primary)] underline underline-offset-8 decoration-[#C6A358] decoration-1'
        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Compact Editorial Masthead */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Editorial Masthead Wordmark */}
          <Link to={user ? '/home' : '/'} className="whitespace-nowrap shrink-0">
            <BrandLogo />
          </Link>

          {/* Zone 2: Single-line Editorial Navigation */}
          <nav className="hidden lg:flex items-center gap-6 xl:gap-7" aria-label="Primary">
            <NavLink to="/discover" className={navLinkClass}>
              Discover
            </NavLink>
            <Link
              to="/discover#genres"
              className="text-[13px] font-medium whitespace-nowrap shrink-0 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              Genres
            </Link>
            <NavLink to="/rankings" className={navLinkClass}>
              Rankings
            </NavLink>
            <NavLink to="/hidden-gems" className={navLinkClass}>
              Hidden Gems
            </NavLink>
            <NavLink to="/search" className={navLinkClass}>
              Search
            </NavLink>
            <NavLink to="/library" className={navLinkClass}>
              Library
            </NavLink>
          </nav>

          {/* Zone 3: Account / Sign In */}
          <div className="flex items-center gap-3 shrink-0">
            {!user ? (
              <Link
                to="/login"
                className="hidden lg:inline-flex items-center px-4 py-1.5 text-xs font-medium tracking-wide border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 rounded-[2px]"
              >
                Account
              </Link>
            ) : (
              <div className="relative hidden lg:block">
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-expanded={menuOpen}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--text-muted)] transition-colors whitespace-nowrap shrink-0"
                >
                  {profile?.photoURL ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.displayName}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover"
                    />
                  ) : (
                    <UserIcon className="w-3.5 h-3.5 text-[#C6A358]" />
                  )}
                  <span className="text-xs font-medium max-w-[120px] truncate">
                    {profile?.displayName || user.email?.split('@')[0] || 'Account'}
                  </span>
                  {unreadCount > 0 && (
                    <span className="font-mono-tabular text-[11px] font-medium text-[#C6A358]">
                      ({unreadCount})
                    </span>
                  )}
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                </button>

                {menuOpen && (
                  <div
                    className="absolute right-0 mt-1.5 w-60 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2 z-50"
                    onMouseLeave={() => setMenuOpen(false)}
                  >
                    <div className="px-4 py-2 border-b border-[var(--border-hairline)]">
                      <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                        {profile?.displayName || 'Reader'}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        @{profile?.username || 'member'}
                      </p>
                    </div>
                    <div className="py-1">
                      <Link
                        to="/home"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      >
                        <LayoutDashboard className="w-3.5 h-3.5" /> Reading Desk
                      </Link>
                      <Link
                        to="/library"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      >
                        <Library className="w-3.5 h-3.5" /> Personal Library
                      </Link>
                      <Link
                        to="/collections"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      >
                        <FolderHeart className="w-3.5 h-3.5" /> Collections
                      </Link>
                      <Link
                        to="/favorites"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      >
                        <Heart className="w-3.5 h-3.5" /> Favorites
                      </Link>
                      <Link
                        to="/bookmarks"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      >
                        <Bookmark className="w-3.5 h-3.5" /> Bookmarks
                      </Link>
                      <Link
                        to="/history"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      >
                        <History className="w-3.5 h-3.5" /> Reading History
                      </Link>
                      <Link
                        to="/notifications"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center justify-between px-4 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      >
                        <span className="flex items-center gap-2.5">
                          <Bell className="w-3.5 h-3.5" /> Notifications
                        </span>
                        {unreadCount > 0 && (
                          <span className="font-mono-tabular text-[11px] text-[#C6A358]">{unreadCount}</span>
                        )}
                      </Link>
                      <Link
                        to="/similar"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      >
                        <Compass className="w-3.5 h-3.5" /> Similar Manhwa
                      </Link>
                      <Link
                        to="/compare"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      >
                        <Scale className="w-3.5 h-3.5" /> Compare Titles
                      </Link>
                      <Link
                        to="/ai-finder"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      >
                        <SearchIcon className="w-3.5 h-3.5" /> AI Story Finder
                      </Link>
                    </div>
                    <div className="border-t border-[var(--border-hairline)] py-1">
                      <Link
                        to="/profile"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      >
                        <UserIcon className="w-3.5 h-3.5" /> Profile
                      </Link>
                      <Link
                        to="/settings"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                      >
                        <Settings className="w-3.5 h-3.5" /> Settings
                      </Link>
                      {isAdmin && (
                        <Link
                          to="/admin"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-xs text-[#C6A358] hover:bg-[var(--bg-elevated)]"
                        >
                          <Shield className="w-3.5 h-3.5" /> Editorial Console
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-rose-400 hover:bg-[var(--bg-elevated)] text-left"
                      >
                        <LogOut className="w-3.5 h-3.5" /> Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-[2px] border border-[var(--border-hairline)] text-[var(--text-primary)]"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Drawer */}
        {mobileNavOpen && (
          <div className="lg:hidden border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-4 space-y-4">
            <div className="grid grid-cols-2 gap-1 text-sm">
              <Link to="/discover" onClick={() => setMobileNavOpen(false)} className="px-3 py-2 hover:bg-[var(--bg-elevated)]">Discover</Link>
              <Link to="/discover#genres" onClick={() => setMobileNavOpen(false)} className="px-3 py-2 hover:bg-[var(--bg-elevated)]">Genres</Link>
              <Link to="/rankings" onClick={() => setMobileNavOpen(false)} className="px-3 py-2 hover:bg-[var(--bg-elevated)]">Rankings</Link>
              <Link to="/hidden-gems" onClick={() => setMobileNavOpen(false)} className="px-3 py-2 hover:bg-[var(--bg-elevated)]">Hidden Gems</Link>
              <Link to="/search" onClick={() => setMobileNavOpen(false)} className="px-3 py-2 hover:bg-[var(--bg-elevated)]">Search</Link>
              <Link to="/ai-finder" onClick={() => setMobileNavOpen(false)} className="px-3 py-2 hover:bg-[var(--bg-elevated)]">AI Finder</Link>
              <Link to="/library" onClick={() => setMobileNavOpen(false)} className="px-3 py-2 hover:bg-[var(--bg-elevated)]">Library</Link>
              {user && (
                <>
                  <Link to="/home" onClick={() => setMobileNavOpen(false)} className="px-3 py-2 hover:bg-[var(--bg-elevated)]">Reading Desk</Link>
                  <Link to="/collections" onClick={() => setMobileNavOpen(false)} className="px-3 py-2 hover:bg-[var(--bg-elevated)]">Collections</Link>
                  <Link to="/favorites" onClick={() => setMobileNavOpen(false)} className="px-3 py-2 hover:bg-[var(--bg-elevated)]">Favorites</Link>
                  <Link to="/bookmarks" onClick={() => setMobileNavOpen(false)} className="px-3 py-2 hover:bg-[var(--bg-elevated)]">Bookmarks</Link>
                  <Link to="/notifications" onClick={() => setMobileNavOpen(false)} className="px-3 py-2 hover:bg-[var(--bg-elevated)]">Notifications ({unreadCount})</Link>
                  <Link to="/profile" onClick={() => setMobileNavOpen(false)} className="px-3 py-2 hover:bg-[var(--bg-elevated)]">Profile</Link>
                  <Link to="/settings" onClick={() => setMobileNavOpen(false)} className="px-3 py-2 hover:bg-[var(--bg-elevated)]">Settings</Link>
                  {isAdmin && (
                    <Link to="/admin" onClick={() => setMobileNavOpen(false)} className="px-3 py-2 text-[#C6A358] hover:bg-[var(--bg-elevated)]">Admin</Link>
                  )}
                </>
              )}
            </div>
            {!user ? (
              <Link
                to="/login"
                onClick={() => setMobileNavOpen(false)}
                className="block w-full text-center px-4 py-2.5 text-xs font-medium tracking-wide border border-[var(--border-hairline)] text-[var(--text-primary)] rounded-[2px]"
              >
                Sign In / Account
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                className="w-full text-left px-3 py-2 text-xs text-rose-400 hover:bg-[var(--bg-elevated)]"
              >
                Sign Out
              </button>
            )}
          </div>
        )}
      </header>

      {/* Email Verification Notice */}
      {user && !user.emailVerified && !verifyBannerDismissed && (
        <div className="border-b border-[#C6A358]/30 bg-[#C6A358]/8 px-4 py-2.5 text-xs text-[var(--text-primary)]">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <span>
              Your email ({user.email}) is awaiting verification. Check your inbox to confirm your account.
            </span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={async () => {
                  await resendVerification().catch(() => undefined);
                  setVerificationSent(true);
                }}
                className="font-medium text-[#C6A358] hover:underline"
              >
                {verificationSent ? 'Verification sent' : 'Resend verification email'}
              </button>
              <button
                type="button"
                onClick={() => setVerifyBannerDismissed(true)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1">{children}</main>

      {/* Editorial Publication Colophon Footer */}
      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <BrandLogo />
            <p className="font-display text-lg text-[var(--text-primary)] italic">
              Discover Beyond the Panels.
            </p>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-sm">
              Find stories worth getting lost in. An independent digital publication and catalog for manhwa readers, indexed with verified AniList and MangaDex metadata.
            </p>
          </div>
          <div className="md:col-span-2 space-y-3 text-xs">
            <h4 className="text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)] font-medium">
              Sections
            </h4>
            <ul className="space-y-2 text-[var(--text-secondary)]">
              <li><Link to="/discover" className="hover:text-[var(--text-primary)] transition-colors">Discover Catalog</Link></li>
              <li><Link to="/discover#genres" className="hover:text-[var(--text-primary)] transition-colors">Genre Index</Link></li>
              <li><Link to="/rankings" className="hover:text-[var(--text-primary)] transition-colors">Rankings</Link></li>
              <li><Link to="/hidden-gems" className="hover:text-[var(--text-primary)] transition-colors">Hidden Gems</Link></li>
              <li><Link to="/search" className="hover:text-[var(--text-primary)] transition-colors">Search Archive</Link></li>
            </ul>
          </div>
          <div className="md:col-span-2 space-y-3 text-xs">
            <h4 className="text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)] font-medium">
              Reader Tools
            </h4>
            <ul className="space-y-2 text-[var(--text-secondary)]">
              <li><Link to="/library" className="hover:text-[var(--text-primary)] transition-colors">Personal Library</Link></li>
              <li><Link to="/ai-finder" className="hover:text-[var(--text-primary)] transition-colors">AI Story Finder</Link></li>
              <li><Link to="/similar" className="hover:text-[var(--text-primary)] transition-colors">Similar Titles</Link></li>
              <li><Link to="/compare" className="hover:text-[var(--text-primary)] transition-colors">Side-by-Side Compare</Link></li>
            </ul>
          </div>
          <div className="md:col-span-3 space-y-3 text-xs">
            <h4 className="text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)] font-medium">
              Publication
            </h4>
            <ul className="space-y-2 text-[var(--text-secondary)]">
              <li><Link to="/about" className="hover:text-[var(--text-primary)] transition-colors">Editorial Charter & Sources</Link></li>
              <li><Link to="/contact" className="hover:text-[var(--text-primary)] transition-colors">Contact & Submissions</Link></li>
              <li><Link to="/privacy" className="hover:text-[var(--text-primary)] transition-colors">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-[var(--text-primary)] transition-colors">Terms of Service</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[var(--border-hairline)] py-5 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          <span>© {new Date().getFullYear()} PANELITH. Catalog records verified via AniList &amp; MangaDex.</span>
          <span>Find stories worth getting lost in.</span>
        </div>
      </footer>
    </div>
  );
}
