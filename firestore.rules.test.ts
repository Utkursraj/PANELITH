/**
 * Phase 0: Dirty Dozen Adversarial Security Rule Test Suite
 * Documents the 12 adversarial payloads tested against firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  payload: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Library Create',
    collection: 'user_library/user_B_101',
    operation: 'create',
    payload: { userId: 'user_B', manhwaId: '101', manhwaTitle: 'Test', status: 'reading', currentChapter: 1 },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().userId == request.auth.uid',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Profile Update',
    collection: 'user_profiles/user_A',
    operation: 'update',
    payload: { displayName: 'Hacker', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'affectedKeys().hasOnly([...]) && isValidUserProfile(incoming())',
  },
  {
    id: 3,
    name: 'Self-Admin Escalation',
    collection: 'admin_roles/user_A',
    operation: 'create',
    payload: { uid: 'user_A', email: 'a@example.com', role: 'admin', grantedBy: 'user_A' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'allow write: if isAdmin()',
  },
  {
    id: 4,
    name: 'Unverified Email Admin Spoof',
    collection: 'manhwa/fake_1',
    operation: 'create',
    payload: { id: 'fake_1', title: 'Fake' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'request.auth.token.email_verified == true',
  },
  {
    id: 5,
    name: 'PII Scraping on /users',
    collection: 'users/user_B',
    operation: 'get',
    payload: {},
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isOwner(userId) || isAdmin()',
  },
  {
    id: 6,
    name: 'Private Profile Read',
    collection: 'user_profiles/user_B',
    operation: 'get',
    payload: {},
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'existing().isPublic == true || isOwner(userId) || isAdmin()',
  },
  {
    id: 7,
    name: 'Unscoped Library List Query',
    collection: 'user_library',
    operation: 'list',
    payload: {},
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'existing().userId == request.auth.uid',
  },
  {
    id: 8,
    name: 'ID Poisoning with Special Characters',
    collection: 'user_bookmarks/bad$id_payload',
    operation: 'create',
    payload: { userId: 'user_A', manhwaId: '101' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidId(bmId)',
  },
  {
    id: 9,
    name: 'Client Timestamp Forgery on Review',
    collection: 'reviews/rev_1',
    operation: 'create',
    payload: { userId: 'user_A', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().createdAt == request.time',
  },
  {
    id: 10,
    name: 'Non-Admin Catalog Tampering',
    collection: 'manhwa/anilist_105398',
    operation: 'update',
    payload: { officialUrl: 'https://evil.example.com' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'allow update: if isAdmin() && isValidManhwa(incoming())',
  },
  {
    id: 11,
    name: 'Report Status Shortcutting',
    collection: 'reports/rep_1',
    operation: 'create',
    payload: { reporterId: 'user_A', targetType: 'review', targetId: 'rev_1', reason: 'Spam', status: 'resolved' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: "incoming().status == 'open'",
  },
  {
    id: 12,
    name: 'Array Size Exhaustion on Profile',
    collection: 'user_profiles/user_A',
    operation: 'update',
    payload: { favoriteGenres: Array(100).fill('Action') },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'data.favoriteGenres.size() <= 15',
  },
];
