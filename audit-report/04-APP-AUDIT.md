# 04 — Application audit

> Audit date 2026-12-09 · commit `e8bb684` · read-only static review plus local test runs (no server started, no hosted service touched). Finding IDs point to `06-FINDINGS-REGISTER.md`, which holds the full evidence and recommendation for each row.

## Scope

- **Backend:** `index.ts`, `socket.ts`, all 56 route files (394 endpoints, 14,138 lines), 73 `lib/`, 5 `services/`, 14 `middleware/`, `utils/`, `db/pool.ts`, `db/migrate-all.js`, index statements of all 95 migrations, scripts, `Dockerfile`.
- **Frontend:** `app/` (61 pages), `components/`, `lib/`, `store/`, `hooks/`, `views/`, `next.config.ts`, `proxy.ts`, tsconfigs, ESLint, Vitest and Playwright config.
- **CI/infra:** 7 workflows, `dependabot.yml`, `.gitleaks.toml`, `render.yaml`, `docker-compose.yml`.
- **About 720 source files** were scanned by script (271 backend, 451 frontend), and about 250 were read in depth across the three app reviewers.
- **Commands run:** backend `tsc` → 0 errors · frontend `tsc` and strict `tsc` → 0 errors · frontend lint → 0 errors, 3 warnings · backend Jest → 125 suites / 1,007 tests pass · frontend Vitest → 144 files / 972 tests pass · `npm audit --omit=dev` → backend 1 low, frontend 0 · git history secret scan on a full clone (NB-001) · GitHub API read of branch protection (NB-002).
- **Not done:** load tests, `test:db`, Playwright, runtime axe, anything against production. Findings that depend on production settings say `NEEDS VERIFICATION`.

## Scorecard (12 areas)

| # | Area | Score | Justification |
|---|---|---|---|
| 1 | Architecture | **5/10** | Modular monolith split by route file (`backend/index.ts:347-405` mount table), with request-scoped Real/Demo pools (`backend/db/pool.ts`) and a boot-time isolation check (`index.ts:442`). No service/repository layer: 695 inline SQL calls in `routes/` vs 129 in `lib/`+`services/` (NB-051); route-to-route and lib-to-route imports (NB-052). Two premium features are shells (NB-003, NB-034). Splittable later along route-file lines, but only after a service layer exists. Do **not** split into services now. |
| 2 | Code quality | **6/10** | Backend `strict: true` with 0 `tsc` errors; frontend 0 errors under `tsconfig.strict.json`; lint 0 errors / 3 warnings; low suppression count (41 backend + 177 frontend `any`, 2 `@ts-expect-error`). Held back by stale JS twins that change behaviour under `tsx` (NB-053), ~400 lines of retired checkout code in the busiest money file (NB-088), main frontend tsconfig still `strict: false` (NB-057) and dense one-line SQL (`routes/search.ts:92-158`). |
| 3 | Security | **6/10** | Strong deliberate controls: 15-min in-memory access token + HttpOnly rotating refresh cookie with Postgres-backed revocation (`routes/auth.ts:133-168`, `middleware/auth.ts:129-183`), admin MFA enforced (`middleware/auth.ts:339-350`), nonce CSP (`frontend-next/lib/csp.ts:26`), parameterised SQL, signed idempotent Stripe/Chapa webhooks, SSRF validator, 30+ sampled `:id` handlers all owner-checked. Scored 6, not 7, because of the Critical secrets in git history (NB-001) and missing branch protection (NB-002), plus mass assignment on businesses (NB-038), rate limits that collapse to one IP without `API_PROXY_SECRET` (NB-039) and an open AI proxy (NB-041). |
| 4 | Privacy | **6/10** | Self-service export and anonymising deletion with file cleanup (`lib/accountData.ts:131-260`), URL/header redaction in logs and Sentry (`lib/redact.ts`), private identity-document storage in code, no pre-consent tracking. Undermined by the exact-distance location oracle (NB-006), ID documents still public until an owner step (NB-007), admin hard-delete bypassing anonymisation (NB-004), private chat photos in the public bucket (NB-077), undisclosed AI classifier (NB-044) and no retention jobs (NB-089, NB-218). |
| 5 | Scalability & performance | **4/10** | Good base: hot-table indexes (`messages(conversation_id, created_at DESC)`, GIN full-text on posts/products), keyset cursors in orders and posts, Redis caching, opt-in Socket.IO Redis adapter (`socket.ts:226`). But the smart feed sorts the whole `posts` table per request (NB-013), the nearest-business feed ignores everything beyond the newest 300 (NB-014), no geo index, and cache invalidation, presence and limiters live in process memory (NB-082, NB-085) so a second instance would misbehave. |
| 6 | Reliability | **5/10** | Money paths use transactions and row locks (`services/orderInventory.ts:17-39`, `routes/directOrders.ts:454-468`, `lib/subscriptionPayments.ts:153-225`); webhook dedupe ledger (`routes/orders.ts:660`). Gaps: no timeout on Chapa calls (NB-046), no idempotency key on order creation (NB-047), COD row inserted outside the inventory transaction (NB-048), one `/health` for liveness and readiness (NB-049), advisory lock through the transaction pooler (NB-045), fire-and-forget emails with BullMQ off (NB-086). |
| 7 | Observability | **5/10** | Pino JSON logs with redaction, `X-Request-ID`, Sentry on both apps with a `request_id` tag (`lib/sentry.ts:51,113`), `error_events` and `telemetry_events` tables. Missing: request ID in application logs (NB-054), alerts evaluated only when an admin opens DevOps (NB-055), audit logging in 4 route files only (NB-056, NB-005), static Sentry release (NB-196), no RED metrics (NB-227), no tracing standard (no OpenTelemetry). |
| 8 | Testing | **8/10** | Measured: backend Jest **125 suites / 1,007 tests pass**, frontend Vitest **144 files / 972 tests pass**, plus 61 real-Postgres DB suites and 25 Playwright specs that run on every PR with a no-skip guard (`ci.yml`). Most critical paths are covered at two levels. Gaps: no coverage measurement (NB-094), no tests for moderation/ban/verification (NB-061), export tested only with mocks (NB-062), backend `npm test` runs a live-server script (NB-202). `test:db` and Playwright were not run in this audit (need a running stack). |
| 9 | API design | **5/10** | Consistent `/api/<resource>` naming, UUID params answer 404, retired money routes answer 410 with a code. Inconsistent: two error envelopes (301 `apiError.*` vs 785 raw responses — NB-050), three pagination styles (NB-226), versioning is a constant header with no deprecation path (NB-087), retired routes still mounted (NB-205). |
| 10 | Trust & Safety | **4/10** | Report (posts, comments, messages, users), block/mute/restrict (`routes/social.ts:74-112`), admin ban with socket kick (`admin.ts:137`), identity verification, text limits, per-user message limits. The enforcement loop is broken or thin: auto-flags never land (NB-008), resolving a report does nothing (NB-010), admin removals destroy evidence with no audit (NB-005), no appeals (NB-012), no age gate (NB-011), no media scanning (NB-093), products/showrooms cannot be reported (NB-059). |
| 11 | Accessibility & i18n | **6/10** | Skip link and landmarks fixed and tested; axe WCAG 2.2 AA runs in CI on 11 signed-in pages in both themes (`e2e/signed-in-a11y.spec.ts`); reflow/target-size/forced-colours spec; colour-token guard; i18next with approval-gated translation workbooks. Gaps: no `eslint-plugin-jsx-a11y` (NB-070), ~20 unnamed icon buttons (NB-071), placeholder-only labels (NB-072), endless animation excluded from axe (NB-073), only 25% of Amharic keys approved (NB-074), hand-built currency formatting (NB-234). RTL not needed yet (NB-243, Later). |
| 12 | DevOps | **5/10** | Strong pipeline hygiene: SHA-pinned actions, least-privilege tokens, checksum-verified gitleaks, `npm audit` gate, Dependabot, deploy chained to the exact green SHA with migrations first (`deploy.yml:113-170`). Scored 5 because production runs entirely on free tiers including Vercel Hobby (NB-009), `main` is unprotected (NB-002), no staging (NB-096), no restore drill (NB-066), a backup verifier that can `DROP SCHEMA` on Supabase (NB-067), and a spoofable CI skip guard (NB-063). |

**App readiness score: 54 / 100** (mean of the 12 areas × 10). It would rise to about 60 once NB-001 and NB-002 are closed, and to about 68 once the other "Now" Highs are done.

## Findings by area

Each table lists every APP finding in the area. Effort: S < 1 day, M 1–5 days, L > 1 week.

### 1. Architecture — 5 findings

| ID | Severity | Stage | Action | File:Line | Issue | Effort |
|---|---|---|---|---|---|---|
| NB-003 | High | Now | FIX | backend/routes/businessWebhooks.ts:28 | Business webhooks can be registered (Premium+) but are never sent. No route triggers a delivery. The architecture reviewer reported the same. | M |
| NB-034 | Medium | Now | UPDATE | backend/routes/businessApiKeys.ts:68 | Business API keys are sold as a Premium+ feature but no route accepts them, so they grant nothing. The architecture reviewer reported the same (businessApiKeys.ts:131-136). | M |
| NB-051 | Medium | Now | UPDATE | backend (architecture) — routes/*.ts | There is no service or repository layer. 695 SQL calls live in route handlers; `messages.ts` (1,407 lines, 79 queries) and `auth.ts` (1,415 lines) are the largest. Business rules cannot be reused from jobs, sockets or a future … | L |
| NB-052 | Medium | Now | FIX | backend/lib/directOrderExpiry.ts:9; routes/orders.ts:17-20; routes/posts.ts:16-18 | There are route-to-route imports, and one lib-to-route import (an inverted dependency). `routes/push` is imported by 8 routes. This creates hidden cycles and makes splitting harder. | S |
| NB-198 | Low | Now | DELETE | frontend-next/lib/api/apiClient.ts | Compatibility shim imported by 0 files. | S |

### 2. Code quality — 6 findings

| ID | Severity | Stage | Action | File:Line | Issue | Effort |
|---|---|---|---|---|---|---|
| NB-053 | Medium | Now | DELETE | backend/utils/mailer.js; backend/db/cleanupStories.js; … | Stale JS twins of TS modules. Under `tsx` (dev and the `start` script), `showroom-digests.js` imports `../utils/mailer.js` explicitly, so dev runs the old JS mailer while production (compiled) runs `mailer.ts`. Behaviour differs … | S |
| NB-057 | Medium | Now | UPDATE | frontend-next/tsconfig.json:11 | The app already has 0 strict errors (`strict-baseline.json` = `{}`; my strict run passed), but the main config still says `"strict": false`. The IDE, `next build` and `npx tsc` do not enforce strictness, so it relies on a … | S |
| NB-088 | Medium | Next | DELETE | backend/routes/orders.ts:336-650,684-800 | About 400 lines of retired Stripe/Chapa platform checkout (answers 410) plus coupon logic stay in the busiest money file. They are kept only for in-flight webhooks. Coupons (`routes/coupons.ts`, `views/CouponsManage.tsx`) can no … | M |
| NB-090 | Medium | Next | UPDATE | frontend-next/app/providers.tsx:51; views/*.tsx | React Query is installed and provided but used by 1 component (`PeopleYouMayKnow.tsx`). 114 files call the axios client directly in `useEffect` with hand-made loading state (the source of the 3 exhaustive-deps warnings). That … | M |
| NB-195 | Low | Now | DELETE | backend/routes/internalJobs.ts:27-41 | The one-time data patches `migrate83-85` are still callable as jobs, although they now run once through the ledger (F-009). | S |
| NB-232 | Low | Next | UPDATE | backend/.env.example:166 | The R2 public URL example is `pub-xxxx.r2.dev`. That host is rate-limited and not meant for production; a custom domain is needed for CDN caching. | S |

### 3. Security — 24 findings

| ID | Severity | Stage | Action | File:Line | Issue | Effort |
|---|---|---|---|---|---|---|
| NB-001 | Critical | Now | FIX | git history: commit 7763a2b7 (2026-09-22) added, 620648ac (2026-10-15) removed — … | Real-format secret values were committed and remain in git history: `JWT_SECRET=ab67` (128 hex), `EXTERNAL_API_ENCRYPTION_KEY=2bbd` (64 hex), `OTP_SALT=22d2` (64 hex), `VAPID_PRIVATE_KEY=oCgw`. The docs only say "rotate if used"; … | S |
| NB-038 | Medium | Now | FIX | `backend/routes/businesses.ts:105,136`; `backend/utils/crud.ts:92-99,210-226` | Mass assignment on businesses. Create/update strip only `id, created_at, updated_at, owner_id`; every other column is writable, incl. `average_rating`, `review_count` (`migrate89.js:30-31`) and `legacy_migrated_at`. An owner can … | S |
| NB-039 | Medium | Now | FIX | `backend/index.ts:67-69,256-269`; `backend/lib/trustedClientIp.ts:25-35`; `render.yaml` … | Rate limits key on Vercel's egress IP unless `API_PROXY_SECRET` is set. Browser traffic goes Vercel rewrite → Render; with `trust proxy 1`, `req.ip` is Vercel's address. Then `/api/auth/login` (20/15 min), OTP, forgot-password … | S |
| NB-040 | Medium | Now | FIX | `backend/routes/ai.ts:24-50`; `render.yaml:101-104` | AI per-user quota fails open without Redis, and Redis is "optional" in `render.yaml`. Any signed-in user can then call `/api/ai/chat` and `/api/ai/generate` until the 500/15-min global IP limit (which is itself shared, see above). | S |
| NB-041 | Medium | Now | FIX | `backend/routes/ai.ts:57-72` | `POST /api/ai/generate` is an open general-purpose LLM proxy with client-controlled `max_tokens` (no cap) and `temperature`; the web app no longer uses it (only `/generate-description`). | S |
| NB-042 | Medium | Now | FIX | `backend/routes/auth.ts:593-660` | Sign-in-code brute force by re-issuing codes. Each new `/login-code` clears the 5-try counter (`:609`), failures never touch the password lockout, and there is no per-account cap on codes issued. With many IPs (or with the … | S |
| NB-043 | Medium | Now | FIX | `backend/lib/ai.ts:150-153`; `backend/lib/sentry.ts:51` | Gemini API key is sent as a URL query parameter; with backend tracing at 20% the outgoing-request span URL/query may be recorded in Sentry, and `scrubSentryEvent` does not touch span data. NEEDS VERIFICATION (inspect a Gemini … | S |
| NB-058 | Medium | Now | FIX | frontend-next/next.config.ts:66 | `images.remotePatterns` allows `hostname: ""`, so the Vercel image optimizer will fetch and transform images from any host. That is an image-proxy cost and abuse vector, and the specific entries above it are redundant. The … | S |
| NB-078 | Medium | Next | FIX | `backend/routes/auth.ts:269-296` | Registration reveals whether an email has an account (409 "already exists", 403 "suspended") while login and forgot-password are carefully non-enumerating. | S |
| NB-079 | Medium | Next | FIX | `backend/routes/auth.ts:1287-1351` | Refresh-token rotation has no reuse detection or absolute lifetime. A replayed (already rotated) refresh token gets 401 but does not revoke the family; check-then-revoke is not atomic, so two concurrent uses both succeed; each … | M |
| NB-080 | Medium | Next | FIX | `backend/services/ssrfValidator.ts:109-125`; … | DNS-rebinding TOCTOU and unbounded body in the external-source proxy. The URL is resolved and checked, then `fetch` resolves again; a short-TTL domain can switch to an internal address. `response.json()` reads any size. Also … | M |
| NB-206 | Low | Next | FIX | `backend/routes/devops.ts:192-204`; `backend/index.ts:256-269` | Unauthenticated `/api/devops/errors/report` writes to `error_events` with client-chosen `message`, `stack`, `level`, `context`; comment claims a dedicated rate limit that does not exist in `index.ts`. Lets anyone flood the admin … | S |
| NB-209 | Low | Next | FIX | `backend/routes/orders.ts:779-795` | Legacy order Chapa verify marks orders paid without checking amount/currency (subscription path does check). Platform checkout is retired (`platformCheckoutRetired`), so only pre-existing `chapa_tx_ref` orders are affected. | S |
| NB-210 | Low | Next | FIX | `backend/lib/corsOrigins.ts:21-29`; `backend/__tests__/corsOrigins.test.ts:27` | Wildcard origins on `vercel.app` are attacker-registrable. The test shows `https://nodbusiness-*.vercel.app`; anyone can create a Vercel project named `nodbusiness-x`, gaining credentialed CORS + the cookie-route origin guard. … | S |
| NB-211 | Low | Next | FIX | `backend/routes/auth.ts:1354-1392` | Single logout does not revoke the access token (valid up to 15 min) — only the refresh jti. | S |
| NB-212 | Low | Next | FIX | `backend/routes/mfa.ts:86-104` | Turning MFA on does not end other sessions, so a session stolen before enabling MFA stays valid for up to 7 days. | S |
| NB-213 | Low | Next | FIX | `backend/routes/auth.ts:719-721` | Lockout alert sends a broken reset email — `sendPasswordResetEmail(user.email, 'lockout-alert')` passes `'lockout-alert'` as the reset token, so the link never works. Also logs the email in clear (`:719`). | S |
| NB-214 | Low | Next | FIX | `backend/routes/telegram.ts:27`; `backend/routes/orders.ts:313-314,796` | Seller-controlled product titles are inserted unescaped into Telegram `parse_mode: 'HTML'` messages sent to buyers → link/markup injection in notifications. | S |
| NB-215 | Low | Next | FIX | `backend/index.ts:318-345`; `backend/routes/ai.ts:53-55` | Unauthenticated health/status endpoints disclose version, AI provider, storage provider, email mode, Redis state. | S |
| NB-219 | Low | Next | FIX | `backend/middleware/upload.ts:118-120` | Video uploads skip the content-signature check and are stored public with the client-declared type. | S |
| NB-220 | Low | Next | FIX | `backend/index.ts:113-119` | `JWT_SECRET` strength is not checked (only presence); `docker-compose.yml:61` ships a guessable dev value. Render generates a strong one. | S |
| NB-221 | Low | Next | FIX | `backend/routes/upload.ts:105-150`; `backend/index.ts:256-269` | No per-user upload quota: 10 MB × 10 files per request, limited only by the shared global limiter. | S |
| NB-223 | Low | Next | UPDATE | `backend/package-lock.json` (minimatch 11.0.6–11.0.9) | `npm audit --omit=dev`: 1 low (minimatch cache-key bypass), fix available; frontend 0. | S |
| NB-240 | Low | Later | FIX | `backend/lib/passwordPolicy.ts:12`; `routes/auth.ts:279` | bcrypt silently ignores bytes after 72, but the policy allows 128 characters. | S |

### 4. Privacy — 14 findings

| ID | Severity | Stage | Action | File:Line | Issue | Effort |
|---|---|---|---|---|---|---|
| NB-004 | High | Now | FIX | backend/routes/admin.ts:109-133 | Admin "delete user" hard-deletes the `users` row. This bypasses the anonymisation policy and file erasure, and cascades to delete the other party's orders. Re-checked. Also reported by the security reviewer. | S |
| NB-006 | High | Now | FIX | `backend/routes/maps.ts:124,137,144,166`; `backend/routes/search.ts:61-62,40,97-100` | Exact-distance radius filter is a location oracle. Responses round distance to 0.5 km and coordinates to ~1 km, but the `radius`/`radius_km` filter (any positive value, e.g. 0.01) and the nearest-first sort use exact distance. … | S |
| NB-007 | High | Now | UPDATE | `render.yaml:52-167`; `backend/.env.production.example`; … | Prior F-013: fixed in code, owner step still open and undocumented in the deploy config. `PRIVATE_SUPABASE_BUCKET` is not listed in `render.yaml` or `.env.production.example`; without it production verification uploads fail with … | S |
| NB-037 | Medium | Now | UPDATE | backend/lib/accountData.ts:15-38,41-68 | Export and deletion miss tables. Not exported: business_reviews, comment/message reactions, job_applications, reports filed, subscription_payments, blocks/mutes, live_locations. Not deleted: business_reviews text, … | M |
| NB-044 | Medium | Now | UPDATE | `backend/lib/clef.ts:1-22,123`; `backend/routes/messages.ts:74`; … | Undisclosed processor: post and direct-message text is sent to Cloudflare Workers AI for spam/policy classification when `CLOUDFLARE_AI_TOKEN` is set; the data-sharing list names Cloudflare only as "network in front of the API". … | S |
| NB-077 | Medium | Next | FIX | `frontend-next/views/ChatRoom.tsx:376-377`; `backend/middleware/upload.ts:259,287,336-341` | Private chat photos go to the public media bucket via the general `/api/upload`, with public, non-expiring, `max-age=31536000` URLs — same class as F-013, lower sensitivity. | M |
| NB-089 | Medium | Next | ADD | backend (no retention jobs) | `telemetry_events`, `error_events`, `notifications`, `webhook_events` and `audit_logs` have no pruning job. Supabase free and pro storage fills, and devops queries slow down. | S |
| NB-193 | Low | Now | UPDATE | `frontend-next/lib/clearUserLocalData.ts:11`; `components/messaging/Composer.tsx:16-19` | Prior F-069 partly fixed: AI history is cleared on logout, unsent chat drafts (`nodbusiness:chat-draft:*`) are not; builder drafts kept by product choice. | S |
| NB-207 | Low | Next | FIX | `backend/socket.ts:352-365`; `backend/routes/locations.ts:103-125` | Live-location of private businesses visible to any signed-in user. The guest check (`notPrivateBusinessSql`) is skipped for signed-in users, and `join_business_tracking` checks only the tier, not visibility. | S |
| NB-208 | Low | Next | FIX | `backend/lib/messaging.ts:252-257` | Image/file messages accept any https URL → a sender can embed a tracking pixel that reveals the recipient's IP and read time, or a phishing "file". | S |
| NB-216 | Low | Next | UPDATE | `backend/lib/accountData.ts:15-38,84-108` | Export is incomplete and over-shares internals: omits `subscription_payments`, `business_payment_accounts`, `live_locations`, `story_comments`, `business_reviews`, newsletter sign-ups; includes `access_token_hash`/`receipt_key` … | S |
| NB-217 | Low | Next | UPDATE | `backend/lib/accountData.ts:131-144` | Prior F-014 mostly fixed; files on products, showrooms and business logos/covers are kept after account deletion (seller presence is unlisted, not deleted) and remain at public URLs. | S |
| NB-218 | Low | Next | ADD | `backend/lib/errorCollector.ts:73-102`; `backend/lib/auditLogger.ts:22-36` | No retention job for `error_events` (IP, user agent, user_id) or `audit_logs`. Jobs exist only for stories, auth state, direct orders, subscriptions, business deletions (`routes/internalJobs.ts:34-43`). | S |
| NB-224 | Low | Next | UPDATE | `frontend-next/views/ServiceAgreement.tsx:108,111` | Disclosure understates what reaches AI and Sentry: the AI guide also sends the user's own businesses, products, sales and purchases (`lib/aiWorkspaceContext.ts:6-19`); browser Sentry also runs (`instrumentation-client.ts`), not … | S |

### 5. Scalability & performance — 12 findings

| ID | Severity | Stage | Action | File:Line | Issue | Effort |
|---|---|---|---|---|---|---|
| NB-013 | High | Next | FIX | backend/routes/posts.ts:82-93 | The "smart feed" scores and sorts every post older than the snapshot, with no time window, on every request. Pages after the first use OFFSET. This becomes a full scan + sort that grows with the posts table. Stage: breaks at tens … | M |
| NB-014 | High | Next | FIX | backend/routes/feed.ts:34,68-71,105-112 | The Business feed sorted "nearest" only considers the newest 300 businesses and 300 sites, then sorts by distance in JS. An older business 1 km away never appears once there are more than 300. Each request loads 600 full rows. … | M |
| NB-081 | Medium | Next | FIX | backend/index.ts:446-452 | Seven in-process schedulers (stories, workers, backup, digests, subscription lifecycle, direct-order expiry, business deletions) start on every instance with no lock. With 2+ instances they could double-run backups … | S |
| NB-082 | Medium | Next | FIX | backend/middleware/cache.ts:27,145-150 | The cache invalidation registry (`_liveKeys`) lives in process memory. Other instances, and this instance after a restart, never delete keys they did not write, so stale lists are served until TTL (60–90 s). | S |
| NB-084 | Medium | Next | ADD | backend/routes/search.ts:127-142 | Site search computes `to_tsvector(...)` on showrooms per row at query time, and business search uses `ILIKE '%q%'` on 5 columns. Neither has an index, so both are sequential scans. | S |
| NB-085 | Medium | Next | UPDATE | backend/routes/messages.ts:34,37-44,811-841 | Presence (`memPresence`) and the per-user send/start rate limiters use process memory. With 2+ instances, presence differs per instance and limits multiply. | S |
| NB-199 | Low | Now | UPDATE | backend/db/pool.ts:93 | The pool size defaults to 5 per environment, with a 10 s statement timeout and a 15 s connect timeout. That is fine for one free instance, but it is not documented against Supavisor's client limit when scaling. | S |
| NB-225 | Low | Next | UPDATE | backend/socket.ts:217-247 | `connectionStateRecovery` is enabled. With `@socket.io/redis-adapter` (opt-in), recovery is not supported, so it silently stops working when you scale out. | S |
| NB-229 | Low | Next | UPDATE | backend/db/migrate*.js (index statements) | Many indexes are redundant. Examples: `idx_follows_followed` and `idx_follows_followed_id`; `idx_orders_buyer_id` (covered by `idx_orders_buyer`); three overlapping `messages(conversation_id…)` indexes; `idx_products_seller_id` … | S |
| NB-230 | Low | Next | UPDATE | backend/routes/posts.ts:78 | The feed social boost uses only the first 500 followed accounts, in arbitrary order. | S |
| NB-231 | Low | Next | UPDATE | backend/scripts/showroom-digests.js:20,82,107-110 | Digests process 200 showrooms per hourly tick ordered by `updated_at`, with one telemetry lookup plus a doctor run per showroom, in sequence. Long-idle showrooms starve. "Neon" quota checks are left over from an old provider. | S |
| NB-233 | Low | Next | UPDATE | frontend-next/proxy.ts:91-113; 53 of 61 pages are `'use client'` | A per-request nonce CSP plus a mostly client-rendered App Router means no page is statically cached. Every navigation is an SSR invocation plus a client fetch through the `/api` rewrite to Render. | L |

### 6. Reliability — 10 findings

| ID | Severity | Stage | Action | File:Line | Issue | Effort |
|---|---|---|---|---|---|---|
| NB-045 | Medium | Now | FIX | backend/routes/internalJobs.ts:67,75; render.yaml:58 | The job lock uses session-level `pg_try_advisory_lock`/`pg_advisory_unlock` through the Supabase transaction-mode pooler (6543). The unlock can land on a different backend, leaking the lock. Later runs then answer 409, and the … | S |
| NB-046 | Medium | Now | FIX | backend/lib/chapaClient.ts:88,124; backend/routes/orders.ts:82,89 | Chapa initialize and verify calls (the live ETB subscription payment path) have no timeout. A slow Chapa ties up request handlers and pool clients. `orders.ts` also keeps a second inline Chapa client. | S |
| NB-047 | Medium | Now | FIX | backend/routes/directOrders.ts:403; backend/routes/orders.ts:188 | Order creation has no idempotency key. A double tap or a retry on a flaky Ethiopian mobile network creates two orders and reserves stock twice until expiry. | S |
| NB-048 | Medium | Now | FIX | backend/routes/orders.ts:204-237 | The COD order row is inserted outside the inventory transaction, with a compensating `UPDATE … cancelled` in `catch`. A crash between the two steps leaves a pending order with no reservation. Direct orders do this correctly in … | S |
| NB-049 | Medium | Now | UPDATE | backend/index.ts:318-344; render.yaml:39 | One `/health` endpoint serves as both liveness and readiness and queries the DB. A Supabase blip makes Render mark the instance unhealthy and restart it, which adds to the outage. There is no `/ready`. It also discloses the AI, … | S |
| NB-083 | Medium | Next | UPDATE | backend/lib/redis.ts:120-125 | ioredis has no `commandTimeout`, and `maxRetriesPerRequest: 3`. When Upstash is slow or unreachable, every cached request and auth revocation lookup waits through reconnect retries instead of failing fast to the DB. | S |
| NB-086 | Medium | Next | FIX | backend/lib/queue.ts:17-20; backend/routes/directOrders.ts:486-490 | The durable queue (BullMQ) exists but is off by default, and almost nothing uses it. Order and OTP emails are `void` fire-and-forget calls with no retry or record, so a Resend blip silently loses the "your order" email holding … | M |
| NB-194 | Low | Now | FIX | backend/lib/redis.ts:171-188 | `cached()` calls `fn()` a second time when `fn()` itself throws, for example on a DB error. That doubles load during a DB incident. | S |
| NB-197 | Low | Now | FIX | backend/routes/saves.ts:72-78 | Bookmark toggle does a check-then-insert. A double tap races `UNIQUE(user_id,target_id)` and returns 500. | S |
| NB-228 | Low | Next | FIX | backend/index.ts:528-544 | Graceful shutdown does not close Socket.IO or stop interval timers. Open websockets keep `server.close` from finishing, so every deploy hits the 10 s forced `exit(1)`. | S |

### 7. Observability — 5 findings

| ID | Severity | Stage | Action | File:Line | Issue | Effort |
|---|---|---|---|---|---|---|
| NB-054 | Medium | Now | ADD | backend/middleware/requestId.ts:12; backend/lib/logger.ts | Application logs (`logger.error` in routes) do not carry the request ID; only the access log does. The client-supplied `X-Request-ID` is trusted with no length or format check. | S |
| NB-055 | Medium | Now | ADD | backend/routes/devops.ts:249-270; backend/lib/alerts.ts:1-8 | Alert thresholds (error spike, payment success, backup age) are only evaluated when an admin opens the DevOps page. Nothing pages anyone at 3 a.m. | S |
| NB-056 | Medium | Now | UPDATE | backend/lib/auditLogger.ts:19; routes/admin.ts, businesses.ts, orders.ts, wallet.ts | `auditLog()` is used in only 4 route files. Moderation decisions, feature-flag changes, devops actions, direct-order payment confirm/reject and subscription changes are not audited. | S |
| NB-196 | Low | Now | UPDATE | backend/lib/sentry.ts:50 | The Sentry release is the static `nodbusiness-backend@1.0.0`, so regressions cannot be tied to a deploy. | S |
| NB-227 | Low | Next | ADD | backend/index.ts:408-416 | `/metrics` returns only pool counts as JSON. There are no RED metrics (rate, errors, duration per route) and no queue or socket gauges. | M |

### 8. Testing — 5 findings

| ID | Severity | Stage | Action | File:Line | Issue | Effort |
|---|---|---|---|---|---|---|
| NB-061 | Medium | Now | ADD | backend/__tests__; backend/test | No tests for admin ban/unban, admin report resolution, the Clef flag/block paths, or verification approve/reject. These are the T&S-critical paths. | S |
| NB-062 | Medium | Now | ADD | backend/test/integration/accountDeletion.test.js:15 | Account export is tested only with `exportAccountData` mocked. The large multi-table SQL in `lib/accountData.ts` is not run against a real schema. | S |
| NB-094 | Medium | Next | ADD | backend/package.json:41-66; frontend-next/vitest.config.mts | No coverage measurement or threshold in Jest, the DB config or Vitest, so untested new code is invisible. | S |
| NB-202 | Low | Now | UPDATE | backend/package.json:26 | Backend `npm test` runs a live-server script (`test/e2e.test.js`) that needs a running backend, while the real suite is `test:unit`. Four more live scripts (1,348 lines) are excluded from Jest and never run in CI. | S |
| NB-236 | Low | Next | ADD | .github/workflows/e2e-messaging.yml:3-5 | The two-person messaging E2E (4 devices) is not a required check and runs only when certain paths change. Changes in shared code (auth, api client) can break it unseen. | S |

### 9. API design — 5 findings

| ID | Severity | Stage | Action | File:Line | Issue | Effort |
|---|---|---|---|---|---|---|
| NB-050 | Medium | Now | UPDATE | backend/routes (all); backend/lib/apiError.ts; backend/lib/response.ts | There are two error envelopes. 301 `apiError.*` calls produce `{error, code, request_id}`, while 785 raw `res.status(4xx/5xx).json({error})` calls have no code or request_id. `error` is sometimes a code (`'rate_limited'`, … | M |
| NB-087 | Medium | Next | UPDATE | backend/middleware/apiVersion.ts:7 | Versioning is a constant `API-Version: 1` header. There is no path or accept version, no deprecation or sunset headers, and no contract tests or OpenAPI drift check across 394 endpoints. The PWA and any future mobile app pin to … | M |
| NB-204 | Low | Next | UPDATE | backend/routes/docs.ts:6-28 | `GET /api/docs` advertises `docs_url: https://docs.nodbusiness.app` (no custom domain is live per API.md:12). It lists 13 of 56 modules including the retired wallet and does not serve openapi.json. | S |
| NB-205 | Low | Next | DELETE | backend/routes/orders.ts:650,779; wallet.ts:224 | The retired Stripe order webhook and the public Chapa order/wallet verify callbacks are still mounted and still change order and wallet state for old `tx_ref`s. | S |
| NB-226 | Low | Next | UPDATE | backend/routes/orders.ts:121; feed.ts:63-64,158; posts.ts:98 | There are three pagination styles: a `created_at` cursor (rows with equal timestamps get skipped), `offset/next_offset`, and a composite `snapshot\\|offset`. Response wrappers also differ (`{orders}`, `{posts}`, `{items}`, bare … | M |

### 10. Trust & Safety — 13 findings

| ID | Severity | Stage | Action | File:Line | Issue | Effort |
|---|---|---|---|---|---|---|
| NB-005 | High | Now | FIX | backend/routes/admin.ts:290-293,317-320 | Admin removal of posts and products is a hard `DELETE` with no audit log and no preserved copy. The T&S docs require evidence preservation (90 days to 1 year) and legal escalation. Re-checked. Merged with three overlapping … | M |
| NB-008 | High | Now | FIX | backend/routes/posts.ts:183; backend/routes/messages.ts:89 | Auto-flagged posts and messages never reach the report queue: the INSERT omits `target_id`, which is `NOT NULL`. | S |
| NB-010 | High | Now | ADD | backend/routes/moderation.ts:42-53; backend/routes/admin.ts:347-353; … | Resolving a report changes only its status. The queue shows no link to or preview of the target, has no take-down or ban action, and nobody is notified. | M |
| NB-011 | High | Now | ADD | docs/legal/TERMS_OF_SERVICE.md:52; frontend-next/views/Register.tsx:123 | There is no age gate or attestation at signup, although the Terms and Seller Agreement require 18+. | S |
| NB-012 | High | Now | ADD | backend/middleware/auth.ts:289; docs/trust-safety/MODERATION_POLICY.md:4-10 | There is no appeal path. A banned user gets "Contact support." with no support channel defined, and removed content is not explained. | M |
| NB-036 | Medium | Now | FIX | backend/routes/admin.ts:347-353 | The admin `PUT /reports/:id` accepts any status string, drops the resolution note and duplicates `/api/moderation/reports/:id`. | S |
| NB-059 | Medium | Now | ADD | frontend-next/lib/socialApi.ts:80; frontend-next/components/feed/ReportDialog.tsx | Products, showrooms, business profiles and business reviews cannot be reported from the UI. Reporting covers only posts, comments, messages, and users (from inside a chat). | S |
| NB-060 | Medium | Now | ADD | backend/routes/moderation.ts; backend/routes/admin.ts:338-353 | Two parallel report-moderation APIs with different validation. The admin `PUT /reports/:id` skips status validation (bad input gives a 500 from the CHECK constraint) and the note. | S |
| NB-091 | Medium | Next | FIX | backend/routes/moderation.ts:8-24; backend/db/migrate2.js:69-80 | Reports have no per-user limit and no dedupe (`ON CONFLICT DO NOTHING` has no unique key to hit), and `target_id` is not checked to exist. | S |
| NB-092 | Medium | Next | ADD | backend/index.ts:256-269; backend/routes/posts.ts:159,476 | Posts, comments, friend requests and follows have no per-user rate limit, and signup has no bot challenge. Spam is limited only by IP (500 per 15 min) and the optional Clef classifier. | S |
| NB-093 | Medium | Next | ADD | backend/lib/clef.ts:14-16; backend/middleware/upload.ts | No image or video safety scanning (nudity, CSAM hash matching) on uploads, and text classification is optional and fails open. | M |
| NB-201 | Low | Now | FIX | frontend-next/lib/socialApi.ts:38-46 | Report reasons have no category for child safety or self-harm, and the labels are hard-coded English. | S |
| NB-239 | Low | Next | ADD | frontend-next/views/Profile.tsx | Block, mute and report are not available on a profile page, only from post or comment menus and inside a chat. | S |

### 11. Accessibility & i18n — 10 findings

| ID | Severity | Stage | Action | File:Line | Issue | Effort |
|---|---|---|---|---|---|---|
| NB-070 | Medium | Now | ADD | frontend-next/eslint.config.mjs; frontend-next/package.json:28 | `eslint-plugin-jsx-a11y` is not enabled, and lint allows unlimited warnings, so unnamed buttons and unlabelled fields reach main. | S |
| NB-071 | Medium | Now | FIX | frontend-next/views/Stories.tsx:341; components/profile/AccountSettings.tsx:86; … | About 20 icon-only buttons have no accessible name: the story close, settings close, search clear, alert delete, inventory refresh and toast close buttons, among others. | S |
| NB-072 | Medium | Now | FIX | components/profile/AccountSettings.tsx:214-227,266; views/Orders.tsx:186-253; … | Password-change fields, the seller order-status select and the main search and post composer rely on placeholder text only, with no `<label>` or `aria-label`. | S |
| NB-073 | Medium | Now | FIX | frontend-next/app/globals.css:469,511; frontend-next/e2e/signed-in-a11y.spec.ts:51 | Prior F-061 is still open. The help and AI launchers flip forever (only reduced-motion stops them), and they are excluded from the axe gate. | S |
| NB-074 | Medium | Now | UPDATE | frontend-next/locales/am.json; language/README.md:9 | Prior F-062 changed. String extraction improved (112 of 332 files use `t()`, and Login, Register, Cart, Orders, Checkout, ProductDetail and Wallet are clean), but only 610 of 2,448 Amharic keys (25%) are approved, so Amharic … | M |
| NB-098 | Medium | Next | FIX | views/AccountSettings.tsx (13 literals), views/PrivacyAndSecurity.tsx (16), … | Account and privacy settings, the public storefront page and analytics are still hard-coded English (about 455 literal JSX strings across 276 files, by heuristic). The F-062 lint ratchet was never added. | M |
| NB-200 | Low | Now | FIX | frontend-next/app/layout.tsx:72,82 | `<html lang="en">` and the "Skip to main content" text are fixed in server HTML. The language changes only after hydration, so the first paint and no-JS readers get English. | S |
| NB-234 | Low | Next | FIX | frontend-next/lib/money.ts:11; lib/etbBilling.ts:81; lib/generateInvoice.ts:148; … | Currency is built by hand (`n.toLocaleString(undefined)` + " ETB") with a browser-default or hard-coded `en-US` locale. Relative times from date-fns (10 files) are always English. Dates use the browser time zone, except room … | S |
| NB-235 | Low | Next | ADD | frontend-next/e2e/signed-in-a11y.spec.ts:17 | The axe gate covers 11 signed-in pages plus the landing hero. Wallet, ProductDetail, ShowroomView (public), Marketplace, Register and Checkout are not scanned. | S |
| NB-243 | Low | Later | ADD | frontend-next/app/layout.tsx:72 | Not RTL-ready: no `dir` handling anywhere, and 447 physical left/right utilities against 34 logical ones. | M |

### 12. DevOps — 21 findings

| ID | Severity | Stage | Action | File:Line | Issue | Effort |
|---|---|---|---|---|---|---|
| NB-002 | High | Now | ADD | GitHub settings for main; docs/infrastructure/CI_CD_PIPELINE.md:113; CONTRIBUTING.md:29 | `main` has no branch protection (`GET /repos/sentflix01/empire-x/branches/main` returns `protected: false`), and rulesets are unavailable on this plan (API answers 403 "Upgrade to GitHub Pro or make this repository public"). The … | S |
| NB-009 | High | Now | FIX | render.yaml:41; docs/infrastructure/CURRENT_STATE.md:25-29 | Production runs on free tiers: Vercel Hobby (terms say non-commercial only), Render free (0.1 CPU, 512 MB, sleeps), Supabase free (no PITR, no guaranteed backups). Prior F-030 still open; the architecture reviewer reported the … | S |
| NB-035 | Medium | Now | ADD | backend/scripts/backup-database.js:396-420 | Daily backups and showroom digests run only from in-process hourly timers on a free Render instance that sleeps. The GH Actions scheduler does not trigger them. | S |
| NB-063 | Medium | Now | FIX | .github/workflows/ci.yml:45 | The skip guard lets a main push whose head commit's git author is named `nodbusiness-docs-bot` skip every job. The run concludes success, and deploy.yml then migrates and deploys it. The bot no longer exists: docs-sync commits as … | S |
| NB-064 | Medium | Now | FIX | .github/workflows/deploy.yml:229 | The Vercel CLI is installed unpinned (`npm install -g vercel`) in the production job that holds `VERCEL_TOKEN`. | S |
| NB-065 | Medium | Now | FIX | .github/workflows/deploy.yml:283-296 | The post-deploy health check does not block, starts 30 s after the Render hook returns (Render Docker builds take minutes), and so usually pings the old version. There is no automatic rollback. | S |
| NB-066 | Medium | Now | ADD | backend/scripts/verify-backup.js:14; docs/operations/BACKUPS.md | No restore drill is scheduled. `backup:verify` is manual and needs a local dump. RPO/RTO in DISASTER_RECOVERY.md has never been proven. | S |
| NB-067 | Medium | Now | FIX | backend/scripts/verify-backup.js:42-50 | The production guard only rejects URLs containing "production" or a Neon prod pattern. A Supabase URL passes, and the script then runs `DROP SCHEMA public CASCADE`. | S |
| NB-068 | Medium | Now | FIX | .github/workflows/db-migrate-to-supabase.yml:11-57 | The manual production migration has no `environment: production` approval, can be dispatched from any branch (unreviewed code against the production DB), skips the Demo DB, and still talks about Neon. | S |
| NB-069 | Medium | Now | FIX | .github/workflows/scheduled-jobs.yml:16 | A cron every 15 minutes on a private repo is about 2,880 runs a month (each billed at least 1 min). That alone exceeds the 2,000 free Actions minutes, before CI's e2e matrix. | S |
| NB-075 | Medium | Next | FIX | docker-compose.yml:88,92 | The frontend maps `"3002:3000"`, but `npm run dev` listens on 3002 inside the container, so nothing answers on localhost:3002. `version: '3.9'` is obsolete. | S |
| NB-076 | Medium | Next | FIX | package.json (root) `dev` | Root `npm run dev` uses `start "backend" cmd /k …`, which works only on Windows. | S |
| NB-095 | Medium | Next | ADD | docs/operations/DEPLOYMENT.md:115-140; backend/db/migrate*.js | Rollback is "redeploy old build or git revert", but migrations are forward-only (95 files) with no expand/contract rule, so a dashboard rollback after a breaking migration can fail. | S |
| NB-096 | Medium | Next | ADD | docs/operations/STAGING_PREVIEWS.md:15-35 | There is no staging environment. Vercel previews call the production API and cannot sign in. Demo mode is a tenant inside production. | M |
| NB-097 | Medium | Next | ADD | .github/workflows/* | No SAST (CodeQL or Semgrep), no SBOM, and no container image scan. Only `npm audit` and gitleaks run. | S |
| NB-203 | Low | Now | FIX | .github/workflows/supabase-keepalive.yml:32,44,52 | The secret is interpolated directly into the shell script (`${{ secrets.DATABASE_URL }}`), and failures are soft, so a paused database never alerts. It is also redundant with the in-process and cron-job.org pingers. | S |
| NB-222 | Low | Next | FIX | `.github/workflows/deploy.yml:235-270`; `.github/workflows/supabase-keepalive.yml:32,44`; … | Secrets passed on command lines / interpolated into scripts (`--token=${{ secrets.VERCEL_TOKEN }}`, `psql "${{ secrets.DATABASE_URL }}"`). Masked in logs, but visible to other processes on the runner and break on special … | S |
| NB-237 | Low | Next | FIX | .github/workflows/docs-sync.yml:21,44 | Workflow-level `contents: write` while `npm ci` runs third-party install scripts with the token persisted in `.git/config`. | S |
| NB-238 | Low | Next | FIX | backend/Dockerfile:2,13 | The base image is pinned by tag, not by digest, so builds are not reproducible. | S |
| NB-241 | Low | Later | FIX | `backend/Dockerfile:5,29` | Runtime image ships devDependencies (`npm ci` without `--omit=dev`, then copies `node_modules`). Larger attack surface. | S |
| NB-242 | Low | Later | FIX | `docker-compose.yml:20-21,36-37` | Local Postgres/Redis published on all interfaces with a fixed password / no auth. | S |
