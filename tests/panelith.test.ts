import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { computeSimilarity, rankSimilarTitles } from '../src/lib/similarity.ts';
import { isValidHttpOrEmpty, sanitizeHttpUrl, sanitizeMediaUrl } from '../src/lib/urlSafety.ts';
import type { ManhwaItem } from '../src/types/manhwa.ts';

function makeManhwa(overrides: Partial<ManhwaItem>): ManhwaItem {
  return {
    id: 'test_1',
    title: 'Sample Manhwa',
    alternativeTitles: [],
    synopsis: 'Sample synopsis',
    author: 'Author A',
    artist: 'Artist A',
    genres: ['Action', 'Fantasy'],
    themes: ['Regression', 'Revenge'],
    protagonistTypes: ['Intelligent', 'Ruthless'],
    protagonistGender: 'male',
    romanceLevel: 'none',
    publicationStatus: 'completed',
    chapterCount: 150,
    releaseYear: 2021,
    externalScore: 8.5,
    popularity: 45000,
    artStyle: 'Full Color Webtoon',
    readingMoods: ['Dark'],
    contentWarnings: [],
    coverImage: '/api/media/cover?url=https%3A%2F%2Fs4.anilist.co%2Fcover.jpg',
    bannerImage: '',
    officialLinks: [],
    officialUrl: 'https://www.webtoons.com/en/action/sample/list?title_no=1',
    officialPlatform: 'WEBTOON',
    sourceName: 'anilist',
    sourceId: '1',
    sourceUrl: 'https://anilist.co/manga/1',
    lastVerifiedAt: '2026-01-01T00:00:00.000Z',
    verificationStatus: 'verified',
    isPublished: true,
    ...overrides,
  };
}

test('urlSafety blocks dangerous schemes and preserves safe HTTP/media URLs', () => {
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeHttpUrl('vbscript:msgbox(1)'), '');
  assert.equal(sanitizeHttpUrl('https://anilist.co/manga/123'), 'https://anilist.co/manga/123');
  assert.equal(isValidHttpOrEmpty(''), true);
  assert.equal(isValidHttpOrEmpty('javascript:void(0)'), false);

  assert.equal(
    sanitizeMediaUrl('/api/media/cover?url=https%3A%2F%2Fs4.anilist.co%2Fimg.jpg'),
    '/api/media/cover?url=https%3A%2F%2Fs4.anilist.co%2Fimg.jpg'
  );
  assert.equal(sanitizeMediaUrl('/src/assets/emblem.png'), '/src/assets/emblem.png');
  assert.equal(sanitizeMediaUrl('data:image/svg+xml,<svg></svg>'), '');
});

test('similarity engine ranks matching genres, themes, and romance compatibility higher', () => {
  const source = makeManhwa({ id: 'src', title: 'Regression Strategist' });
  const closeMatch = makeManhwa({
    id: 'close',
    title: 'Calculated Returner',
    genres: ['Action', 'Fantasy'],
    themes: ['Regression', 'Revenge'],
    protagonistTypes: ['Intelligent'],
    romanceLevel: 'none',
    publicationStatus: 'completed',
  });
  const distantMatch = makeManhwa({
    id: 'distant',
    title: 'Campus Sweetheart',
    genres: ['Romance', 'Comedy'],
    themes: ['Slice of Life'],
    protagonistTypes: ['Cheerful'],
    romanceLevel: 'heavy',
    publicationStatus: 'ongoing',
  });

  const simClose = computeSimilarity(source, closeMatch);
  const simDistant = computeSimilarity(source, distantMatch);

  assert.ok(simClose.score > simDistant.score, 'Close thematic match must score higher');
  assert.ok(simClose.reasons.length > 0);
  assert.ok(simDistant.differences.some((d) => d.toLowerCase().includes('romance level')));

  const ranked = rankSimilarTitles(source, [source, distantMatch, closeMatch], 5);
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].manhwa.id, 'close');
  assert.equal(ranked[1].manhwa.id, 'distant');
});

test('firestore.rules enforces deny-by-default, server timestamps, URL schemes, and collection boundaries', () => {
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

  // Global deny-by-default
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);

  // URL scheme guards on user_profiles and manhwa
  assert.match(rules, /function isSafeHttpOrEmpty\(url\)/);
  assert.match(rules, /function isSafeMediaOrEmpty\(url\)/);
  assert.match(rules, /isSafeMediaOrEmpty\(data\.photoURL\)/);
  assert.match(rules, /isSafeHttpOrEmpty\(data\.officialUrl\)/);

  // New collections properly guarded
  for (const col of ['user_collections', 'admin_activity_logs', 'feedback_messages']) {
    assert.ok(rules.includes(`match /${col}/`), `Missing security rule block for ${col}`);
  }

  // Immutable createdAt & server request.time enforcement
  assert.ok(rules.includes('incoming().createdAt == existing().createdAt'));
  assert.ok(rules.includes('incoming().updatedAt == request.time'));

  // Client cannot self-grant admin_roles
  assert.match(rules, /match \/admin_roles\/\{userId\}[\s\S]*allow create: if isAdmin\(\)/);
});

test('blueprint entities cover all top-level Firestore collections', () => {
  const bp = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8'));
  const expectedCollections = [
    '/users/{userId}',
    '/user_profiles/{userId}',
    '/usernames/{usernameKey}',
    '/user_preferences/{userId}',
    '/manhwa/{manhwaId}',
    '/user_library/{entryId}',
    '/user_favorites/{favId}',
    '/user_bookmarks/{bmId}',
    '/followed_titles/{followId}',
    '/reading_history/{historyId}',
    '/notifications/{notifId}',
    '/reviews/{reviewId}',
    '/review_likes/{likeId}',
    '/ratings/{ratingId}',
    '/reports/{reportId}',
    '/saved_searches/{searchId}',
    '/recommendation_history/{recId}',
    '/admin_roles/{userId}',
    '/user_collections/{collectionId}',
    '/admin_activity_logs/{logId}',
    '/feedback_messages/{msgId}',
  ];
  for (const pathKey of expectedCollections) {
    assert.ok(bp.firestore[pathKey], `Missing blueprint collection mapping: ${pathKey}`);
  }
});
