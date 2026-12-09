export type PublicationStatus = 'ongoing' | 'completed' | 'hiatus' | 'cancelled' | 'unknown';
export type RomanceLevel = 'none' | 'minimal' | 'moderate' | 'heavy' | 'unknown';
export type ProtagonistGender = 'male' | 'female' | 'ensemble' | 'unknown';
export type VerificationStatus = 'verified' | 'pending' | 'archived';
export type SourceName = 'anilist' | 'mangadex' | 'manual';

export interface OfficialLink {
  platform: string;
  url: string;
}

export interface ManhwaItem {
  id: string;
  title: string;
  alternativeTitles: string[];
  synopsis: string;
  author: string;
  artist: string;
  genres: string[];
  themes: string[];
  protagonistTypes: string[];
  protagonistGender: ProtagonistGender;
  romanceLevel: RomanceLevel;
  publicationStatus: PublicationStatus;
  chapterCount: number | null;
  releaseYear: number | null;
  externalScore: number | null;
  popularity: number | null;
  artStyle: string;
  readingMoods: string[];
  contentWarnings: string[];
  coverImage: string;
  bannerImage: string;
  officialLinks: OfficialLink[];
  officialUrl?: string;
  officialPlatform?: string;
  sourceName: SourceName;
  sourceId: string;
  sourceUrl: string;
  lastVerifiedAt: string;
  verificationStatus: VerificationStatus;
  isPublished: boolean;
}

export type LibraryStatus = 'reading' | 'completed' | 'plan_to_read' | 'on_hold' | 'dropped';

export interface UserAccount {
  uid: string;
  email: string;
  provider: 'google.com' | 'password' | 'unknown';
  emailVerified?: boolean;
  onboardingCompleted: boolean;
  onboardingSkipped?: boolean;
  accountStatus: 'active' | 'suspended' | 'deleted';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  photoURL?: string;
  bio?: string;
  favoriteGenres?: string[];
  favoriteManhwaIds?: string[];
  isPublic: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface UserPreferences {
  uid: string;
  favoriteGenres: string[];
  favoriteManhwaIds: string[];
  protagonistTypes: string[];
  preferredThemes: string[];
  romancePreference: 'no_romance' | 'minimal' | 'moderate' | 'heavy' | 'no_preference';
  publicationPreference: 'completed' | 'ongoing' | 'both';
  readingMoods: string[];
  themeMode: 'dark' | 'light' | 'system';
  inAppNotifications: boolean;
  emailNotifications: boolean;
  followedUpdatesNotifications: boolean;
  showReadingActivity: boolean;
  showReviews: boolean;
  updatedAt: unknown;
}

export interface UserLibraryEntry {
  id: string;
  userId: string;
  manhwaId: string;
  manhwaTitle: string;
  coverImage?: string;
  status: LibraryStatus;
  currentChapter: number;
  totalChapters: number | null;
  personalRating: number | null;
  notes?: string;
  isFavorite?: boolean;
  addedAt: unknown;
  completedAt?: string | null;
  updatedAt: unknown;
}

export interface UserFavorite {
  id: string;
  userId: string;
  manhwaId: string;
  manhwaTitle: string;
  coverImage?: string;
  genres?: string[];
  createdAt: unknown;
}

export interface UserBookmark {
  id: string;
  userId: string;
  manhwaId: string;
  manhwaTitle: string;
  coverImage?: string;
  note?: string;
  collectionTag?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface FollowedTitle {
  id: string;
  userId: string;
  manhwaId: string;
  manhwaTitle: string;
  coverImage?: string;
  lastKnownChapter: number | null;
  createdAt: unknown;
}

export interface ReadingHistoryEntry {
  id: string;
  userId: string;
  manhwaId: string;
  manhwaTitle: string;
  coverImage?: string;
  action: 'viewed' | 'chapter_updated' | 'status_changed';
  chapterNumber: number | null;
  createdAt: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: 'chapter_update' | 'followed_update' | 'recommendation' | 'security';
  title: string;
  message: string;
  manhwaId?: string;
  isRead: boolean;
  createdAt: unknown;
}

export interface ReviewItem {
  id: string;
  userId: string;
  authorName: string;
  authorPhoto?: string;
  manhwaId: string;
  manhwaTitle: string;
  rating: number;
  title: string;
  body: string;
  hasSpoilers: boolean;
  status: 'published' | 'hidden' | 'flagged';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ReportItem {
  id: string;
  reporterId: string;
  targetType: 'review' | 'manhwa' | 'user';
  targetId: string;
  manhwaId?: string;
  reason: string;
  details?: string;
  status: 'open' | 'reviewed' | 'resolved' | 'dismissed';
  adminNote?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ExternalSourceStatus {
  id: SourceName;
  name: string;
  baseUrl: string;
  status: 'healthy' | 'degraded' | 'offline';
  attribution: string;
  rateLimitNote: string;
  lastCheckedAt: string;
  cachedTitles: number;
  latencyMs: number | null;
}

export interface DiscoverFilters {
  query: string;
  genres: string[];
  excludeGenres: string[];
  themes: string[];
  excludeThemes: string[];
  protagonistTypes: string[];
  protagonistGender: ProtagonistGender | '';
  romanceLevel: RomanceLevel | '';
  excludeRomance: boolean;
  publicationStatus: PublicationStatus | '';
  minChapters: number | null;
  maxChapters: number | null;
  releaseYearMin: number | null;
  releaseYearMax: number | null;
  minRating: number | null;
  artStyle: string;
  readingMood: string;
  sortBy: 'popularity' | 'rating' | 'newest' | 'chapters' | 'title';
}

export interface AiFinderRecommendation {
  manhwa: ManhwaItem;
  matchScore: number;
  explanation: string;
  differencesNote?: string;
  confidence?: 'high' | 'medium' | 'low';
  matchedCriteria: string[];
  unknownFields: string[];
}

export interface AiFinderResponse {
  extractedIntent: {
    includeGenres: string[];
    excludeGenres: string[];
    includeThemes: string[];
    excludeThemes: string[];
    protagonistTraits: string[];
    excludeProtagonistTraits: string[];
    romancePreference: string;
    publicationStatus: string;
    readingMoods: string[];
    keywords: string[];
    hardConstraintsSummary: string;
  };
  recommendations: AiFinderRecommendation[];
  honestNote: string;
  totalCatalogEvaluated: number;
}

export interface UserCollection {
  id: string;
  userId: string;
  ownerUsername: string;
  ownerDisplayName: string;
  title: string;
  description: string;
  manhwaIds: string[];
  isPublic: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface AdminActivityLog {
  id: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  targetType: 'manhwa' | 'user' | 'report' | 'feedback' | 'review' | 'system';
  targetId: string;
  summary: string;
  createdAt: unknown;
}

export interface FeedbackMessage {
  id: string;
  userId?: string;
  name: string;
  email: string;
  category: 'bug' | 'metadata' | 'feature' | 'general';
  message: string;
  status: 'new' | 'reviewed' | 'resolved';
  createdAt: unknown;
}
