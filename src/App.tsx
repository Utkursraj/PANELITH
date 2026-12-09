import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { CatalogProvider } from './context/CatalogContext';
import { UserDataProvider } from './context/UserDataContext';
import { Layout } from './components/Layout';
import { AdminRoute, ProtectedRoute } from './components/ProtectedRoute';

import { LandingPage } from './pages/LandingPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { SearchPage } from './pages/SearchPage';
import { ManhwaDetailPage } from './pages/ManhwaDetailPage';
import { RankingsPage } from './pages/RankingsPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { AboutPage, PrivacyPage, TermsPage } from './pages/LegalAndAboutPages';
import { OnboardingPage } from './pages/OnboardingPage';
import { HomeDashboardPage } from './pages/HomeDashboardPage';
import { AiFinderPage } from './pages/AiFinderPage';
import { SimilarPage } from './pages/SimilarPage';
import { ComparePage } from './pages/ComparePage';
import { LibraryPage } from './pages/LibraryPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { BookmarksPage } from './pages/BookmarksPage';
import { HistoryPage } from './pages/HistoryPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { CollectionsPage } from './pages/CollectionsPage';
import { PublicProfilePage } from './pages/PublicProfilePage';
import { ContactPage } from './pages/ContactPage';
import { NotFoundPage } from './pages/NotFoundPage';
import {
  AdminDataSourcesPage,
  AdminManhwaPage,
  AdminOverviewPage,
  AdminReportsPage,
  AdminUsersPage,
} from './pages/AdminPages';

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <CatalogProvider>
            <UserDataProvider>
              <Layout>
                <Routes>
                  {/* Public Routes */}
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/discover" element={<DiscoverPage />} />
                  <Route path="/search" element={<SearchPage />} />
                  <Route path="/manhwa/:id" element={<ManhwaDetailPage />} />
                  <Route path="/rankings" element={<RankingsPage defaultTab="top_rated" />} />
                  <Route path="/hidden-gems" element={<RankingsPage defaultTab="hidden_gems" />} />
                  <Route path="/collections/:id" element={<CollectionsPage />} />
                  <Route path="/u/:username" element={<PublicProfilePage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/signup" element={<SignupPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="/terms" element={<TermsPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />

                  {/* Authenticated Routes */}
                  <Route path="/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />
                  <Route path="/home" element={<ProtectedRoute><HomeDashboardPage /></ProtectedRoute>} />
                  <Route path="/ai-finder" element={<ProtectedRoute><AiFinderPage /></ProtectedRoute>} />
                  <Route path="/similar" element={<ProtectedRoute><SimilarPage /></ProtectedRoute>} />
                  <Route path="/compare" element={<ProtectedRoute><ComparePage /></ProtectedRoute>} />
                  <Route path="/library" element={<ProtectedRoute><LibraryPage /></ProtectedRoute>} />
                  <Route path="/collections" element={<ProtectedRoute><CollectionsPage /></ProtectedRoute>} />
                  <Route path="/favorites" element={<ProtectedRoute><FavoritesPage /></ProtectedRoute>} />
                  <Route path="/bookmarks" element={<ProtectedRoute><BookmarksPage /></ProtectedRoute>} />
                  <Route path="/history" element={<ProtectedRoute><HistoryPage /></ProtectedRoute>} />
                  <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
                  <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
                  <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

                  {/* Administrative Routes */}
                  <Route path="/admin" element={<AdminRoute><AdminOverviewPage /></AdminRoute>} />
                  <Route path="/admin/manhwa" element={<AdminRoute><AdminManhwaPage /></AdminRoute>} />
                  <Route path="/admin/users" element={<AdminRoute><AdminUsersPage /></AdminRoute>} />
                  <Route path="/admin/reports" element={<AdminRoute><AdminReportsPage /></AdminRoute>} />
                  <Route path="/admin/data-sources" element={<AdminRoute><AdminDataSourcesPage /></AdminRoute>} />

                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Layout>
            </UserDataProvider>
          </CatalogProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
