# PANELITH Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Ownership**: Every personal collection (`users`, `user_profiles`, `user_preferences`, `user_library`, `user_favorites`, `user_bookmarks`, `followed_titles`, `reading_history`, `notifications`, `saved_searches`, `recommendation_history`, `ratings`, `review_likes`) MUST bind `userId` / `uid` to `request.auth.uid`.
2. **PII Isolation**: User email addresses and authentication provider metadata reside strictly in `/users/{userId}` and are readable only by `userId == request.auth.uid` or verified `isAdmin()`. `/user_profiles/{userId}` excludes email and exposes `get`/`list` only when `isPublic == true`, owner, or admin.
3. **Admin Escalation Prevention**: `/admin_roles/{userId}` writes are strictly locked to `isAdmin()`. `isBootstrappedAdmin()` requires `request.auth.token.email_verified == true`.
4. **Catalog Integrity**: Only `isAdmin()` can create, update, or archive `/manhwa`, `/title_aliases`, `/genres`, `/themes`, `/authors`, `/artists`, `/external_sources`, and `/title_source_records`. Unpublished manhwa (`isPublished == false`) are hidden from non-admins.
5. **Username Uniqueness**: `/usernames/{usernameKey}` binds lowercase `username == usernameKey` and `uid == request.auth.uid` on creation, preventing hijacking or duplicate claims.
6. **Temporal Integrity & Immutability**: `createdAt` MUST equal `request.time` on create and remain unchanged (`incoming().createdAt == existing().createdAt`) on update. `updatedAt` MUST equal `request.time`.
7. **Report State Locking**: Once a moderation report reaches a terminal status (`resolved` or `dismissed`), non-admin users cannot mutate it; only `isAdmin()` can transition report status and set `adminNote`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Library Create**: Authenticated user A submits `userId: "user_B"` to `/user_library/user_B_101`. Expected: `PERMISSION_DENIED`.
2. **Shadow Field Injection on Profile Update**: User A updates `/user_profiles/user_A` adding `{ isAdmin: true, role: "admin" }`. Expected: `PERMISSION_DENIED` (blocked by `hasOnly` + validation blueprint).
3. **Self-Admin Escalation**: User A attempts `setDoc` on `/admin_roles/user_A` with `{ role: "admin" }`. Expected: `PERMISSION_DENIED`.
4. **Email Spoofing Admin Bypass**: Attacker authenticates with `email: "rajutkurs@gmail.com"` but `email_verified: false` and tries to create `/manhwa/fake1`. Expected: `PERMISSION_DENIED`.
5. **PII Scraping**: User A calls `getDoc` on `/users/user_B` or lists `/users`. Expected: `PERMISSION_DENIED`.
6. **Private Profile Scraping**: User A calls `getDoc` on `/user_profiles/user_B` where `isPublic == false`. Expected: `PERMISSION_DENIED`.
7. **Unbounded Query Scraping**: User A runs `getDocs(collection(db, "user_library"))` without `where("userId", "==", "user_A")`. Expected: `PERMISSION_DENIED`.
8. **ID Poisoning**: Attacker creates `/user_library/invalid$id!with/slashes` or 500-char ID. Expected: `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: User A creates a review with `createdAt: new Date("2020-01-01")`. Expected: `PERMISSION_DENIED` (`createdAt != request.time`).
10. **Catalog Tampering**: Standard user A attempts `updateDoc` on `/manhwa/solo_leveling` to change `title` or `officialUrl`. Expected: `PERMISSION_DENIED`.
11. **Report Tampering / Status Shortcutting**: User A creates a report with `status: "resolved"` instead of `"open"`, or updates an already-resolved report. Expected: `PERMISSION_DENIED`.
12. **Array Exhaustion**: User A updates `/user_profiles/user_A` with `favoriteGenres` containing 100 entries. Expected: `PERMISSION_DENIED` (`.size() <= 15`).
