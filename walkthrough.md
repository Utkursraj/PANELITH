# Security Summary

**Reviewed Files**: 36  
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Unsafe External URLs | `src/pages/ManhwaDetailPage.tsx`, `src/context/CatalogContext.tsx`, `src/context/AuthContext.tsx` | 21, 51, 315 | Profile image URLs, external reading URLs, and Firestore catalog links were written and rendered without blocking non-HTTP schemes such as `javascript:` or `data:`. | High | Fixed | Added `src/lib/urlSafety.ts` (`sanitizeHttpUrl`, `sanitizeMediaUrl`, `isValidHttpOrEmpty`) and enforced HTTPS/HTTP-only validation in React components, Firestore normalization, and `firestore.rules` (`isSafeHttpOrEmpty`, `isSafeMediaOrEmpty`). |
| Unverified External Sync Access | `server.ts` | 230–236 | `POST /api/sources/fetch` verified sign-in status but allowed unverified email/password accounts to trigger external provider queries. | Medium | Fixed | Added an explicit `req.user?.emailVerified` guard returning HTTP `403` when email verification is incomplete. |
| Username Swap Race Condition | `src/context/AuthContext.tsx` | 296–325 | Updating a handle deleted the previous `usernames/{old}` lock document before writing `usernames/{new}`, risking transient claim loss or failed rollback if the second write failed. | Medium | Fixed | Reordered the flow to verify availability, create the new claim document first, update `user_profiles`, and only then delete the old username claim. |
| Partial Account Deletion | `src/context/AuthContext.tsx` | 359–395 | Account deletion queried at most 100 docs per collection and skipped `reviews`, `review_likes`, `user_collections`, and `reports` (`reporterId`), leaving orphaned user records behind. | Medium | Fixed | Replaced single-shot deletes with paginated batch deletes (`deleteAllMatching` in chunks of 100) across all user-scoped collections including reviews, review likes, custom collections, and user reports. |
| Missing HTTP Hardening Headers | `server.ts` | 96–103 | Express responses exposed `X-Powered-By` and omitted baseline browser security headers. | Low | Fixed | Disabled `x-powered-by` and added `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `X-Permitted-Cross-Domain-Policies` middleware. |
| Open Rules for New Collections | `firestore.rules` | 377–415, 773–820 | Newly added `user_collections`, `admin_activity_logs`, and `feedback_messages` required strict schema, ownership, and timestamp guarantees. | High | Fixed | Added strict validation functions and least-privilege access rules requiring server `request.time` timestamps, owner checks for collections, admin-only reads for audit logs/feedback, and lint validation via ESLint security rules. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server/geminiService.ts`, `server.ts` | `GEMINI_API_KEY` stays strictly in server `process.env` and is never shipped to client bundles. |
| Image Proxy Allowlist | `server.ts` | `/api/media/cover` parses URLs strictly, requires `https:`, and blocks any hostname outside `s4.anilist.co`, `uploads.mangadex.org`, and `img.anili.st`. |
| Protected Backend Routes | `server.ts` | `/api/ai/finder`, `/api/ai/assistant`, and `/api/sources/fetch` validate Firebase ID tokens with `getAuth(adminApp).verifyIdToken(token)` and enforce per-user sliding-window rate limits. |
| Firestore Isolation & RBAC | `firestore.rules` | Global deny-by-default rule blocks unmatched paths; private `users` and `user_preferences` isolate emails and account flags to the owner or admin. |

---

## PoC Verification

### Unsafe External URL Schemes on Catalog & Profile Links

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe URL Handling in Links & Media |
| Impact | High |
| Affected File | `src/lib/urlSafety.ts` / `firestore.rules:47-53` |
| Test Scenario | Supplying `javascript:alert(1)` or `data:text/html,<script>alert(1)</script>` as `officialUrl` or `photoURL` |

#### How It Was Fixed
Created `sanitizeHttpUrl` and `sanitizeMediaUrl` to reject non-HTTP(S) schemes before rendering or saving, backed by regex constraints (`isSafeHttpOrEmpty`, `isSafeMediaOrEmpty`) in Firestore security rules.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Input `javascript:alert(1)` is passed to `sanitizeHttpUrl` or `AdminManhwaPage` save handler | Input enters URL validation |
| 2 | `new URL(trimmed)` parses protocol `javascript:`, which fails `protocol === 'https:' || protocol === 'http:'` | Rejected (`''` returned) |
| 3 | Even on direct Firestore writes, `isValidManhwa` / `isValidUserProfile` runs `isSafeHttpOrEmpty` / `isSafeMediaOrEmpty` | **Blocked & Handled Safely** |

#### Conclusion
**Fix Verified** — Non-HTTP(S) scripts cannot execute via external reading links or avatar URLs, and are also verified in `tests/panelith.test.ts`.

---

### Server-Side Media Proxy Host Restriction

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unallowlisted Outbound Fetch Request |
| Impact | High |
| Affected File | `server.ts:133-149` |
| Test Scenario | `GET /api/media/cover?url=http://169.254.169.254/latest/meta-data/` |

#### How It Was Fixed
`/api/media/cover` parses the query URL and enforces both `parsed.protocol === 'https:'` and membership in `ALLOWED_IMAGE_HOSTS`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request arrives at `GET /api/media/cover` with metadata-service IP URL | Parsed into `URL` object |
| 2 | Guard checks `parsed.protocol !== 'https:' || !ALLOWED_IMAGE_HOSTS.has(parsed.hostname)` at `server.ts:146` | Condition evaluates true |
| 3 | Server returns HTTP `403 Host not allowlisted` without opening an outbound socket | **Blocked Safely** |

#### Conclusion
**Fix Verified** — Requests targeting internal IPs or non-allowlisted hosts are rejected with `403` before any upstream `fetch` executes.

---

### Unauthenticated Access to AI & External Sync Routes

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Sign-In / Email Verification Check |
| Impact | Medium |
| Affected File | `server.ts:42-64` & `server.ts:230-235` |
| Test Scenario | `POST /api/ai/finder` and `POST /api/sources/fetch` without a Bearer token |

#### How It Was Fixed
`requireAuth` rejects requests missing a valid Firebase ID token with HTTP `401`, and `POST /api/sources/fetch` additionally requires `req.user.emailVerified` or returns `403`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unauthenticated `POST` arrives at `/api/ai/finder` or `/api/sources/fetch` | Enters `requireAuth` middleware |
| 2 | `authHeader` lacks `Bearer <token>` at `server.ts:48-51` | Middleware halts request |
| 3 | Server responds HTTP `401 Authentication required. Please sign in.` | **Blocked Safely** |

#### Conclusion
**Fix Verified** — Protected AI and external sync endpoints cannot be invoked without a verified Firebase session.
