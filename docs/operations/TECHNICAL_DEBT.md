# Nodbusiness — Technical Debt Register

> A living document. Track what needs to improve and why.
> Add items when you notice them. Resolve them intentionally, not reactively.
> Priority: High (fix before Phase 2) · Medium (fix in Phase 2) · Low (nice to have)
> **Last updated:** December 22, 2026 (TD-031 fixed, TD-038 added)

---

## High Priority

### TD-001: HttpOnly cookie refresh tokens
**Status:** ✅ Done (July 2026)
**Files changed:** `backend/routes/auth.js`, `backend/middleware/auth.js`, `backend/index.js` (all now `.ts`), `frontend-next/api/client.ts`
**What was done:**
- Access token shortened to 15 min, stored in memory only (not localStorage)
- Refresh token (7 days) set as HttpOnly cookie by backend on every login/refresh
- Added `POST /api/auth/refresh` — reads HttpOnly cookie, rotates refresh token, issues new access token
- Added `POST /api/auth/logout` — revokes refresh token, clears cookie
- Added `POST /api/auth/logout-all` — revokes refresh token + sets per-user `revoke_before` timestamp
- Frontend client: 401 interceptor silently calls `/refresh` once before redirecting to login
- `cookie-parser` installed and wired into Express

---

### TD-002: Wallet topup should be internal-only in production
**Status:** ✅ Done (July 2026)
**File:** `backend/routes/wallet.js` (now `wallet.ts`)
**What was done:** `POST /api/wallet/topup` now requires `requireAdmin` middleware. Direct topup is admin-only; user topups flow exclusively through Chapa (`/topup/chapa` → webhook verify).
**Superseded 2026-10-16:** all wallet top-ups (admin, Chapa and Stripe) are retired and return 410 `PLATFORM_COLLECTION_RETIRED` (`backend/routes/wallet.ts`); the platform holds no customer funds.

---

### TD-003: End-to-end test suite
**Status:** Done (corrected 2026-11-07, audit F-008) — Playwright specs in `frontend-next/e2e/` run in the blocking "E2E — …" CI jobs (journeys, and the landing hero in Chrome and in Safari's engine, in parallel since 2026-11-23) against a real backend and Postgres (audit F-032).  
**Problem:** Backend API E2E coverage exists (`backend/test/e2e.test.js`), but there were no browser E2E tests for critical frontend flows.  
**Fix:** Add Playwright tests for: registration → OTP → onboarding → create post → add product → checkout → view order.  
**Impact:** Prevents regressions on every deploy.

---

### TD-022: Persistent backup storage (R2 or Supabase)
**Status:** Code fixed 2026-12-04; needs the backup bucket configured on Render  
**Resolution:** Backups now go to a separate private bucket (`BACKUP_R2_BUCKET_NAME`). The script refuses the public uploads bucket, records local-only dumps as `not_durable` (so the stale-backup alert fires), prunes R2 by retention while keeping the newest 3, verifies the uploaded size, and claims each run so only one instance dumps. The fix described below was unsafe: it would have stored dumps in the public uploads bucket. Remaining step: create the bucket and set the variables (see `docs/operations/BACKUPS.md`).  
**Problem:** Daily backups run via `pg_dump` inside the Render container and save to `/app/backups/` (local disk). Render free tier has **no persistent disk** — all local files are lost on every redeploy.  
**Fix:** Configure Cloudflare R2 for backup storage: add `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` to Render env vars. The backup script already supports R2 — no code changes needed.  
**Impact:** Data loss if database needs recovery after a redeploy.

---

### TD-023: Upstash Redis free quota
**Status:** Monitoring — not critical yet (re-checked 2026-12-05)  
**Problem:** The Upstash free tier is 500K commands **per month** (the code comments in `backend/index.ts` assume this; confirm the current limit in the Upstash console). When the quota runs out, Redis-backed features degrade: BullMQ jobs run in-process, the sensitive auth rate limiters count per instance, the user cache is per instance and the Socket.IO adapter stops sharing rooms. **Token revocation keeps working** — it falls back to Postgres (`auth_security_state`, migrate60).  
**Fix:** Upgrade to Upstash pay-as-you-go ($0.20/100K commands) or switch to a fixed-cost Redis at scale.  
**Impact:** Only matters with more than one instance or heavy queue use; a single instance runs correctly without Redis.

---

### TD-024: Admin password change
**Status:** Code side done; one deployment action remains (below).  
**What was done:** The repository scripts no longer assign or print default admin credentials. `create-admin.js` now creates accounts only on a local development database with explicit unique passwords and refuses to change existing accounts.

**Deployment action:** Provision or reset a production admin through the hosting provider's secure database/authentication procedure. Never run local development account bootstrap scripts against hosted databases.

---

### TD-026: Rate limiting is per-instance only (in-memory)
**Status:** Fixed 2026-12-04  
**Resolution:** `backend/lib/rateLimitStore.ts` keeps counts in Redis (INCR + PEXPIRE in one MULTI, no Lua scripts, so no SCRIPT LOAD cost) and falls back to per-instance memory counting when Redis is missing, over quota or failing. `RATE_LIMIT_STORE` picks the scope: `auth` (default: sign-in, sign-up, password, MFA and coupon limiters), `all` (also the global `/api` limiter), or `memory`. The global limiter stays in memory by default to protect the Upstash free-tier quota. Tests: `backend/test/rateLimitStore.test.js`. Still open: limits are per client address, which many users can share behind mobile-carrier NAT.  
**File:** `backend/index.ts` — `buildRateLimitStore()` function  
**Problem:** `buildRateLimitStore()` always returns `undefined`, so `express-rate-limit` uses an in-memory store. Per-IP rate limits (login 20/15min, register 20/15min, forgot-password 5/15min, etc.) do NOT aggregate across multiple backend instances. A distributed brute-force attack hitting different instances could bypass the limits. Rate limiting is also entirely disabled in dev (`skip: () => isDev`).  
**Fix when needed:** Switch to `rate-limit-redis` store using the existing Upstash connection. The `buildRateLimitStore(prefix)` function signature is already abstracted for this — replace `return undefined` with `return new RedisStore({ prefix, sendCommand: (...args) => redis.call(...args) })`. Import and conditional on Redis availability.  
**Impact at current scale:** Not a problem on a single Render instance. Becomes a gap at horizontal scale or under targeted credential-stuffing.

---

### TD-025: Frontend test suite full-run parallelism flakes
**Status:** Open — cause not found (re-checked 2026-11-06, audit F-053)  
**Problem:** Now and then one test file fails in a full `vitest run` (two tests at once: `test/feed/PhotoViewer.test.tsx` PostCard tests in the audit, `test/showroom/sectionsLive.test.tsx` once on 2026-11-06) and passes when re-run. Only the test names were kept, not the error.  
**Checked:** `vitest.config.mts` already limits workers (`maxWorkers: 2`). Eight full runs on 2026-11-06 (four alone, four with two suites at once) all passed. With Testing Library's wait limit cut to 60 ms every test still passed, so slow async waits are not the cause. Neither file uses lazy imports.  
**Next time it fails:** keep the full error and stack from the CI log (Frontend unit tests job) and add it here before re-running. Do not add automatic retries: they would hide real failures.  
**Impact:** Occasional false-red CI runs; no real test regressions found.

### TD-004: TypeScript migration (backend)
**Status:** Done (corrected 2026-11-07, audit F-008) — the backend is TypeScript and `tsc --noEmit` runs in CI. Since 2026-11-08 the backend runs with `"strict": true`. Since 2026-11-09 the whole frontend is checked strictly (`frontend-next/tsconfig.strict.json`) with a ratchet: `npm run typecheck:strict` (in CI) fails when any file has more strict errors than `frontend-next/strict-baseline.json` records, and new files must have none; `-- --update` lowers the baseline after a fix and refuses to raise it. The feed, marketplace, messaging, Orders, Business Analytics, Profile, public showroom and coupon screens are clean. Remaining: 0 errors: every frontend file is strict-clean (the map screens since 2026-11-10, with the `@types/leaflet` dev dependency the owner approved). The ratchet now fails CI on any new strict error; some migrations and tests are still JavaScript. Since 2026-12-20 (audit NB-057) `frontend-next/tsconfig.json` itself has `"strict": true`, so the editor, `npx tsc --noEmit` and `next build` check app code and tests strictly; the ratchet (`tsconfig.strict.json`, app code only) is kept as a second gate.  
**File:** All `backend/` files  
**Problem:** Backend was JavaScript — no type checking, autocomplete is limited, refactoring is risky.  
**Fix:** Rename `.js` to `.ts`, add `tsconfig.json`, fix type errors incrementally. Add Prisma for type-safe DB queries.  
**Impact:** Developer experience, bug prevention at scale.

---

### TD-005: JWT revocation blocklist
**Status:** ✅ Done (July 2026)
**Files changed:** `backend/routes/auth.js`, `backend/middleware/auth.js` (now `.ts`)
**What was done:**
- All JWTs now include a `jti` (JWT ID) claim
- Revoked JTIs stored in Redis as `revoked:{jti}` with TTL matching token expiry
- Per-user `revoke_before:{userId}` timestamp stored on logout-all; tokens issued before it are rejected
- `requireAuth` checks both blocklist and `revoke_before` on every request (fails open when Redis unavailable)

---

### TD-006: Remove broad `@ts-nocheck` usage from frontend-next
**Status:** ✅ Done (July 2026)
**What was done:** Removed all 86 `@ts-nocheck` directives from source files. `npx tsc --noEmit` now shows zero errors in source files (one auto-generated `.next/dev/types/routes.d.ts` error is a Next.js dev artifact, not a source issue). `strict` mode is off and `strictNullChecks` is on — a good starting baseline for incremental type hardening.

---

### TD-007: Replace polling in entities.ts subscribe()
**Status:** Not started  
**File:** `frontend-next/lib/api/entities.ts`  
**Problem:** `subscribe()` uses `setInterval` for polling. For notifications, this is replaced by Socket.IO, but the pattern remains.  
**Fix:** Remove or deprecate `subscribe()` from EntityApi. All real-time updates should use Socket.IO events.  
**Impact:** Reduces unnecessary API calls, removes dead code.

---

### TD-008: Prisma ORM migration
**Status:** Not started (depends on TD-004)  
**File:** `backend/utils/crud.js` and all route files  
**Problem:** Raw SQL is hard to refactor safely and doesn't provide type safety.  
**Fix:** After TypeScript migration, add Prisma. Generate schema from existing DB. Replace `pool.query` calls progressively.  
**Impact:** Developer experience, safer database access.

---

### TD-009: Image optimization pipeline
**Status:** Not started  
**Problem:** Images uploaded to R2 are stored as-is (original size). Large images slow down the marketplace and profile pages.  
**Fix:** Add Cloudflare Workers image resize transform on R2 public URL. Or use `next/image` with R2 domain configured in `next.config.ts`.  
**Impact:** Page load performance, mobile experience.

### TD-027: Telegram notifications cannot be connected
**Status:** Not started — needs an owner decision (found 2026-11-09, audit F-052 follow-up 6)
**Problem:** Sending works (`notifyUser` in `backend/routes/telegram.ts`), but nothing links a person's Telegram chat to their account. `POST /api/telegram/connect` needs a chat id that people cannot see, there is no bot webhook for `/start`, and `GET /api/telegram/status` sends no bot link or bot name. The settings component (`frontend-next/components/settings/TelegramSettings.tsx`) is not shown on any page (checked 2026-11-10). It had an "Open Telegram Bot" button that opened `#` and would say "Connected to @undefined"; it now says connecting is not available yet, so it is safe to show once linking exists.
**Fix (to decide):** a one-time link code (`t.me/<bot>?start=<code>`, short expiry, single use) checked by a bot webhook with Telegram's secret-token header, then `status` returns `connect_url` and `bot_username`. Needs the bot name and webhook secret as environment settings.
**Impact:** Telegram alerts for orders and messages exist on the server, but nobody can turn them on and Settings does not offer them.


### TD-028: TypeScript 7 and uuid 12+ cannot be adopted yet
**Status:** Blocked by upstream (2026-11-12). Dependabot skips these majors (`.github/dependabot.yml`).
**Problem:** TypeScript 7 is the native (Go) compiler without the JavaScript API that typescript-eslint, ts-jest and Next.js type checking load; its update PRs (#93 frontend, #96 backend) failed in lint and could not pass. uuid 12+ ships only as an ES module, while the CommonJS backend and google-auth-library's `gaxios` `require()` it (the backend overrides uuid to its own version); PR #97 failed.
**Fix:** Revisit TypeScript 7 when typescript-eslint and ts-jest support it, then remove the ignore rule. For uuid, replace the two direct uses with Node's `crypto.randomUUID()` and drop the override once `gaxios` no longer needs uuid 11.
**Impact:** None today; both stay on supported releases (TypeScript 5.9/6.0, uuid 11).
---

### TD-029: ~~Backend runs on Node 20, which is past end of life~~ ✅ Node 22
**Status:** Resolved 2026-11-13 (owner: "yes upgrade to Node 22"). `backend/Dockerfile` (which Render builds), `docker-compose.yml` and every Node-20 `setup-node` in `.github/workflows/` now use Node 22 LTS; `backend/package.json` declares `engines.node >=22.12`. The frontend unit-test job stays on Node 24, which `@zxing/library` asks for. Follow-ups done 2026-11-13: google-auth-library 11 (unmocked token-verification test) and web-push 4 (loaded through `lib/webPush.ts`, which logs an error if it cannot load; tested in a plain Node process).
**Problem:** The backend image (`backend/Dockerfile`, `node:20-alpine`) and CI (`setup-node` 20) use Node 20, whose maintenance ended on 30 April 2026, so it no longer gets security fixes. Two dependency majors are waiting on a newer Node:
- google-auth-library 11 (and its `gaxios` 8, `gcp-metadata` 9) needs Node 22 or later. Its PR #215 was closed.
- web-push 4 is an ES module only. The backend loads it with `require()` inside a try/catch in `routes/push.ts`, so a load failure would turn push notifications off silently. Its PR #216 was closed. Node 22 loads ES modules with `require()`; adopt it together with a test that push loads.
**Fix:** Move the Dockerfile, every `setup-node` in `.github/workflows/`, and the Render runtime to Node 22 LTS (or 24) in one PR, with the full CI. Then re-open the two upgrades.
**Impact:** Security fixes for the runtime; unblocks the two upgrades.
---

### TD-030: External-data gateway re-resolves DNS after SSRF validation
**Status:** Open (found by the 2026-12-05 docs audit, DOC-222).
**Problem:** `validateUrl` (`backend/services/ssrfValidator.ts`) resolves the source hostname and checks every address, then `proxyGateway.ts` calls `fetch(url)`, which resolves the name again. A hostile DNS server with a short TTL can return a public address for the check and a private one for the fetch (DNS rebinding).
**Fix:** Connect to the validated address: pass an undici `Agent` with a `connect.lookup` that returns the addresses `validateUrl` approved (keeping SNI and the Host header), and add a test with a stubbed resolver that changes answers between calls.
**Impact:** SSRF into private ranges is possible for an attacker who controls a registered source's DNS. Redirects are already refused.
---

### TD-031: Order expiry jobs still live in route files
**Status:** ✅ Fixed 2026-12-22 (audit batch 32): both functions are in `backend/services/orderExpiry.ts`; the two exceptions are gone from the test
**Problem:** `lib/directOrderExpiry.ts` imported `expireStaleDirectOrders` from `routes/directOrders.ts` and `expireStaleCodOrders` from `routes/orders.ts`. Both use helpers private to those files (notifications, buyer emails, hold windows), so they were not moved with the other shared helpers in batch 18. They are the only allowed exceptions in `backend/__tests__/moduleLayers.test.ts`.
**Fix:** move both functions and the helpers they use into `lib/orderExpiry.ts`, re-export them from the route files, and delete the two `KNOWN` entries in the test.
**Impact:** maintainability only; behaviour is correct.

### TD-032: Store slices share `isLoading` and `error`
**Status:** Open (recorded 2026-12-21, audit NB-324)
**Problem:** `frontend-next/store/index.ts` combines the auth, cart, feed and notifications slices into one zustand store, and each slice defines `isLoading` and `error`. They are the same two fields, so one slice's loading state overwrites another's: the cart's `loading` can show the auth or feed value. Batch 20 added cart-only `cartLoaded` and `cartLoadError` so the Cart page no longer depends on them.
**Fix:** give each slice prefixed fields (`authLoading`, `feedLoading`, ...) and update their readers, or move server data to React Query (NB-090).
**Impact:** wrong loading indicators where a page reads a shared field; data is not affected.

### TD-033: framer-motion is loaded in full by 11 files
**Status:** Open (recorded 2026-12-21, audit NB-335)
**Problem:** `motion` and `AnimatePresence` are imported directly in the feed card, Home, Profile, Orders, Nearby map, chat and the website wizard, so every page that shows them downloads the whole animation library (about 34 KB gzipped). Batch 22 moved jspdf and recharts out of the first download and loads the feed card's profile overlay on demand; this one is larger.
**Fix:** wrap the app in `LazyMotion` with `domAnimation` (loaded with `features={() => import(...)}`) and change `motion.*` to `m.*`; or replace the simple fades with CSS transitions. Check the exit animations afterwards.
**Impact:** page weight on slow mobile networks; no behaviour change.

### TD-034: Images are resized on request, within the free Vercel quota
**Status:** Open (recorded 2026-12-21, audit NB-328)
**Problem:** product photos are stored as uploaded (up to 10 MB). Batch 24 sends them through the Next.js optimizer
with `sizes`, but Vercel Hobby includes 5,000 image transformations a month; past that, new images load at full size
(SafeImage falls back to the original). Supabase image transformations are a paid feature.
**Fix (free):** make 2–3 resized WebP copies at upload time in the backend with `sharp` (already a dependency), store
their URLs next to the original and serve them with `srcset`; keep the optimizer for older uploads.
**Paid option:** Vercel Pro (more transformations) or Supabase Pro image transformations; not bought.
**Impact:** data cost and LCP on mobile once the monthly quota is used up.

### TD-035: Some screens still have English written in the code
**Status:** Open (recorded 2026-12-21, audit NB-327)
**Problem:** batch 26 moved the appeal pages, community guidelines, parcel tracking and the class, tour and delivery
pages into the language files. Other files still hold English text (the list with counts is
`frontend-next/test/i18n/hardcodedEnglish.baseline.json`; admin and operations screens are part of it). The seller guide
(`frontend-next/lib/sellerGuide.ts`, `/guide`) is also English only: it is a draft awaiting legal review, and its 28 KB
would be added to the English text every page downloads.
**Fix:** move the text file by file, buyer-facing screens first; a test stops the number from growing. Translate the
guide after the legal review, in its own language file loaded only on `/guide`.
**Impact:** people who read Amharic see English on those screens.

### TD-036: Two switches on Privacy & Security do nothing
**Status:** Open. Owner decision 2026-12-21: keep the switches visible for now (recorded 2026-12-21, found in batch 27)
**Problem:** "Usage Analytics" and "Marketing Emails" (`frontend-next/views/PrivacyAndSecurity.tsx`) only change on
screen. They are not saved, the server never sees them, and they return to their first position on reload. Somebody who
turns one off believes they opted out. "Deactivate Account" only says it is coming soon.
**Fix (recommended):** hide the two switches until there is something behind them, or save them with the other privacy
settings and check them before any marketing email or usage measurement. The second is needed before marketing emails
are ever sent.
**Impact:** trust, and consent under data protection law; a lawyer should confirm.

### TD-037: Moderation gaps around stories
**Status:** Open (recorded 2026-12-21, found in batch 29)
**Problem:** a reply to a story (`story_comments`) cannot be reported on its own; people report the story or the person.
Story captions and replies are not read by the text check (Clef), and nothing checks photos or video.
**Fix:** add `story_comment` as a report target (one migration and the same table map in `backend/lib/moderation.ts`);
pass captions and replies through `screenText()` in `backend/routes/stories.ts`.
**Impact:** an abusive reply takes longer to describe and to remove.

### TD-038: Chat messages carry an internal search column
**Status:** Open (recorded 2026-12-22, found in batch 31)
**Problem:** the message answers and the `new_message` and `message_edited` events select the whole row, so they include
`search_vector`, the database's word index of the same text. Only members of the chat receive it, so nothing leaks, but
it makes every message larger.
**Fix:** name the columns in the message queries (`backend/routes/messages.ts`), then drop the field from
`ChatMessage` in `backend/scripts/api-schemas.js`, where it is marked deprecated.
**Impact:** wasted data on slow connections.

## Low Priority

### TD-010: ~~Remove `frontend/` (Vite)~~ ✅ DONE
**Status:** Resolved July 2026  
Removed the old Vite frontend folder entirely. `frontend-next/` is the only frontend.

---

### TD-011: Consolidate Sentry in frontend-next
**Status:** Fixed 2026-12-04; needs `NEXT_PUBLIC_SENTRY_DSN` set on Vercel  
**Resolution:** `@sentry/nextjs` was not installed, so frontend errors were never sent. It is now installed (pinned 11.15.0) and started from `instrumentation-client.ts` (browser, loaded when idle) and `instrumentation.ts` (server, edge, `onRequestError`). The error pages and `ErrorBoundary` report through `captureError`, and the signed-in user is identified by id only. IP, cookie, body and local-variable collection is off; no Session Replay. See `docs/operations/MONITORING.md` §4.  
**File:** `frontend-next/lib/sentry.ts`  
**Problem:** Sentry may not be fully wired into Next.js error boundaries and API routes.  
**Fix:** Follow the Next.js Sentry SDK setup guide: `sentry.client.config.ts`, `sentry.server.config.ts`, `instrumentation.ts`.  
**Impact:** Error tracking completeness.

---

### TD-012: Audit logging for financial transactions
**Status:** Partial (re-checked 2026-12-21)  
**Problem:** The `audit_logs` table exists (`backend/db/migrate36.js`) and `backend/lib/auditLogger.ts` writes to it. ~~Only from `routes/orders.ts` and `routes/wallet.ts`.~~ Since 2026-12-21 admin, moderation, appeal, identity-check and feature-flag actions are logged as well. Plan payments and direct-order payment confirmations are still not logged there, and the table is not append-only (no trigger or role preventing UPDATE/DELETE). Wallet and commission flows are retired since 2026-10-16.  
**Fix:** Call `auditLog()` from ~~admin,~~ subscription and direct-order confirmation routes; revoke UPDATE/DELETE on `audit_logs` for the application role.
**Update 2026-12-21 (audit NB-056):** the first half is done: every admin, moderation, flag and money state change writes an entry, and `backend/__tests__/adminAuditCoverage.test.ts` keeps it that way. Still open: the table is not append-only.  
**Impact:** Compliance, fraud investigation.

---

### TD-013: CSP headers
**Status:** ✅ Done (July 2026)
**Files changed:** `backend/index.js` (now `index.ts`), `frontend-next/next.config.ts`
**What was done:**
- Backend (API-only): strict CSP in production — `default-src 'none'`, allows only `connect-src 'self'`
- Frontend (Next.js): full CSP with `script-src`, `img-src`, `connect-src`, `frame-src` for Stripe. Since 6 Nov 2026 (audit F-016) `script-src` uses a per-request nonce with `'strict-dynamic'` and no `'unsafe-inline'` (it was allowed in production before); `unsafe-eval` only in dev for HMR. Set in `frontend-next/proxy.ts` via `lib/csp.ts`.

---

### TD-014: Story videos have no captions
**Status:** Open (recorded 2026-12-20, audit NB-070)
**Problem:** members upload story videos without a caption track, so the story viewer's `<video>` has none (WCAG 2.2
SC 1.2.1, 1.2.2). The lint exception is marked in `frontend-next/views/Stories.tsx`.
**Fix:** a caption (WebVTT) or text-alternative field on story upload, shown as a `<track kind="captions">`. A product
feature for the owner to schedule; free (no paid captioning service needed for uploader-written captions).

---

## Resolved ✅

| ID | Description | Resolved |
|---|---|---|
| TD-001 | HttpOnly cookie refresh tokens | July 2026 |
| TD-002 | Wallet topup admin-only in production | July 2026 |
| TD-005 | JWT revocation blocklist (Redis) | July 2026 |
| TD-006 | Remove `@ts-nocheck` from frontend | July 2026 |
| TD-013 | CSP headers (backend + frontend) | July 2026 |
| TD-014 | Token storage — memory only, not localStorage | September 2026 |
| TD-015 | `trust proxy 1` for Render/Railway IP headers | September 2026 |
| TD-016 | TLS validation on pg/redis/socket adapters | September 2026 |
| TD-017 | Upload hardening — SVG removed, MIME×extension cross-check | September 2026 |
| TD-018 | Redis error not caught in auth login/refresh routes (500 on quota exceeded) | September 22, 2026 |
| TD-019 | CI deploy gate — deploys now chained to CI pass, not raw push | September 2026 |
| TD-020 | Jest hung in CI — added `--forceExit` + 15min job timeout | September 22, 2026 |
| TD-021 | `showroom-digests.js` dynamic imports missing `.js` extension (Node ESM Docker fail) | September 22, 2026 |
| TD-0xx | `frontend-next/test/onboarding.test.tsx` queried `getByRole('img')` but `BrandLogoVideo` renders a `<div aria-label>` + `<video>`, not an `<img>` — test updated to `getByLabelText('Nodbusiness')` | October 2026 |
| TD-0xx | Missing ticker_type column in migrate7.js | July 2026 |
| TD-0xx | Wrong column in migrate8.js stories index | July 2026 |
| TD-0xx | updateRecord null not checked by callers | July 2026 |
| TD-0xx | Missing GET / route in reviews.js | July 2026 |
| TD-0xx | Feed query sorted by UUID instead of recency | July 2026 |
| TD-0xx | No table name validation in crud.js | July 2026 |
| TD-0xx | CORS blocking Next.js frontend (port 3000) | July 2026 |
| TD-0xx | Socket.IO CORS single origin | July 2026 |
| TD-0xx | CartProvider wrapping AuthProvider (wrong order) | July 2026 |
| TD-0xx | AppLayout duplicating auth.me() call | July 2026 |
| TD-0xx | 401 in AppLayout not redirecting to /login | July 2026 |
| TD-0xx | Missing wallet debit/refund routes | July 2026 |
| TD-0xx | Auth logout loop on page load | September 2026 |
| TD-0xx | mailer.js treating placeholder RESEND_API_KEY as real | September 2026 |
