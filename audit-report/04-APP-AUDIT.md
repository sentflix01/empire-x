# 04 — Application audit

Audit date 2026-12-06, commit `cdcab33`. Read-only static review: nothing was run against production, and no project file was changed. Every finding below has an ID in `06-FINDINGS-REGISTER.md`, where the evidence, recommendation, effort and reference are given in full.

## Coverage

- **Read in depth:** about 150 source files — 48 in identity, social, messaging and trust & safety; about 80 in commerce, billing and platform operations; plus about 25 re-read by the lead to re-verify every Critical and High finding.
- **Scanned by script across all 1,125 tracked source files:** route inventory (386 one-line `router.<verb>(` calls; 392 operations in the generated catalog), env vars (136 read by code), SQL tables (97) against the ERD, file sizes, `: any` count (141), TODO/FIXME (0), `@ts-nocheck` (0), and a secrets scan of committed env templates and setup guides (placeholders only).
- **Not covered:** runtime load testing, penetration testing against the live site, and the infrastructure blueprint in `folder/` (reference only).

## Scorecard (12 areas, 1–10)

| # | Area | Score | Why | Key IDs |
|---|---|---|---|---|
| 1 | Architecture & code quality | 5 | Good shared modules (`lib/socialGraph.ts`, `lib/subscriptionPayments.ts`, `services/proxyGateway.ts`), but privacy filters are re-applied per route and some routes forget them; route files of 800–1,400 lines mix HTTP, rules and jobs; 141 `: any`. | F-001, F-119, F-124, F-173 |
| 2 | Security (authn/authz) | 6 | Strong auth core: access token in memory, HttpOnly refresh cookie on `/api/auth` with Origin checks, salted OTP hashes, MFA with replay guard, pre-hijack defence. Gaps: mass assignment, saved-message BOLA, refresh reuse not detected, email-only lockout. | F-009, F-040, F-041, F-046, F-047 |
| 3 | Privacy & data protection | 4 | One unauthenticated private-post leak, post-search leak, location pinpointing, EXIF kept on public uploads, tracking images in chat, export/delete miss tables. | F-001, F-003, F-004, F-048, F-049, F-050 |
| 4 | Trust & safety | 4 | Block, mute, restrict and hide work. The moderation queue cannot act on reports, auto-flags never land, bans do not hide content, no per-user write limits. | F-005, F-006, F-043, F-057, F-058 |
| 5 | Payments & billing integrity | 5 | Chapa path is exemplary; direct orders are careful (hashed guest tokens, stock reservation, room locking, receipt checks). The Stripe path can double-bill, skip activation, or delete a paying business. | F-007, F-008, F-010, F-011, F-065 |
| 6 | Product–code integrity (features sold vs built) | 4 | Pro plan sells webhooks, API keys, custom domain and white-label that do not work; coupons and points cannot be used; plan limits not enforced. | F-012, F-065, F-077, F-116, F-123 |
| 7 | Reliability | 6 | Idempotent jobs, graceful shutdown, transactions on most writes. Job lock leaks through the transaction pooler; non-atomic order expiry; refresh revoke fails open. | F-066, F-069, F-070, F-073 |
| 8 | Scalability & performance | 6 | Good indexes on messages, notifications and orders; ranked feed with deep OFFSET, all-at-once comments, arbitrary-row "nearby", unbounded log tables. | F-059, F-113, F-114, F-115, F-118 |
| 9 | Observability & auditability | 5 | pino with redaction, Sentry scrubbing, request ids, health checks. No audit log for admin or payment actions; auto-flag failures only warn. | F-042, F-068, F-005 |
| 10 | Testing | 7 | 186 backend, 135 frontend unit and 25 e2e test files; database-backed tests for direct orders, bookings and ETB billing. No tests for the leaks and billing races found here. | F-062 |
| 11 | API design & consistency | 5 | `API-Version` header and clean 410 retirement; three error envelopes; OpenAPI has no schemas; mixed pagination. | F-061, F-122, F-039 |
| 12 | DevOps & delivery | 7 | CI-gated deploy of the exact tested SHA, actions pinned by SHA, gitleaks, blocking `npm audit`, private backups. `render.yaml` misses required vars; dev deps in the image; weak post-deploy check. | F-075, F-176, F-177 |

**App readiness: 54 / 100.** Mean of the 12 areas is 5.3; security, privacy and payments are weighted double because they decide whether real users and money can be trusted to the app. With F-001 open, the app should not take real user content beyond the current demo.

## Findings by area

Severity: **C** Critical, **H** High, **M** Medium, **L** Low. One line each here; full detail in the register.

### Privacy & data protection (15)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-001 | C | Now | `backend/routes/hashtags.ts:68-75` | GET /api/hashtags/:name returns full posts with no guest rule, no "who sees my posts" check and no block filter. |
| F-003 | H | Now | `backend/routes/search.ts:150-159` | Post search ignores author visibility and blocks. Signed-in users can find and read followers-only/private posts and posts of people who blocked them. |
| F-004 | H | Now | `backend/routes/search.ts:40,62; backend/routes/maps.ts:166` | Location oracle on people. The radius filter uses the exact distance and accepts any radius > 0 (search: up to 200 km; maps: any). |
| F-044 | M | Now | `backend/routes/stories.ts:51-79` | Stories ignore "who sees my posts". Any signed-in user sees stories from followers-only/private accounts in the global list. |
| F-045 | M | Now | `backend/routes/stories.ts:116-120` | Story replies are readable by every viewer, not only the story owner and the replier. |
| F-048 | M | Now | `backend/lib/accountData.ts:15-68` | Deletion and export miss tables. Not deleted: user_mutes, user_restricts, post_hidden, message_hidden, message_reactions, saved_messages, pinned_messages, comment_reactions, reports (as reporter), business_reviews, user_mfa (ke... |
| F-049 | M | Now | `backend/middleware/upload.ts:96-110; backend/routes/upload.ts:46-66` | Uploaded photos keep EXIF (GPS, device). All uploads, including chat photos/files and avatars, are public URLs; deleting a message does not delete its file. |
| F-050 | M | Now | `backend/lib/messaging.ts:252-257; backend/routes/stories.ts:82-88; frontend-next/lib/csp.ts:34` | Chat image/file messages and story media accept any https URL. |
| F-051 | M | Now | `backend/routes/messages.ts:1141-1153, 1188-1197` | Message search ignores "delete for me" and "delete chat for me": hidden messages still come back in results. |
| F-053 | M | Now | `backend/routes/locations.ts:114-116; backend/socket.ts:352-365` | Live location of private businesses is visible to every signed-in user, and any user can join any pro business's live tracking socket room. |
| F-055 | M | Now | `backend/routes/profiles.ts:165-262` | Profile reads ignore blocks and "appear in search". Any signed-in user can list up to 500 profiles per call (sortable) and open profiles of people who blocked them. |
| F-056 | M | Now | `backend/routes/friends.ts:12-39; backend/routes/suggestions.ts:26-35` | "Mutual" and "suggested people" ignore blocks, `searchable=false` and banned users. |
| F-152 | L | Now | `backend/routes/auth.ts:295, 349` | Account enumeration: register answers 409 "An account with this email already exists"; verify-otp answers 404 "User not found". |
| F-153 | L | Now | `backend/routes/auth.ts:723` | Email address written to logs on lockout. logger redaction (lib/logger.ts:30-47) does not cover `email`. |
| F-162 | L | Now | `backend/routes/messages.ts:74; backend/lib/clef.ts:1-20` | Private message text is sent to Cloudflare Workers AI for classification. |

### Trust & safety (10)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-005 | H | Now | `backend/routes/posts.ts:184-189; backend/routes/messages.ts:89-94` | Auto-flagged content never reaches moderation. The Clef "flag" path inserts a report with no `target_id`, but `reports.target_id` is NOT NULL, so every insert fails and is only logged as a warning. |
| F-006 | H | Now | `frontend-next/views/Admin.tsx:838-858; backend/routes/admin.ts:282-297; backend/routes/moderation.ts:8-54` | Moderation queue is status-only. Admins see type, reason and reporter email but no target id, link or content, and there is no takedown/ban/hide action from a report. |
| F-009 | H | Now | `backend/routes/businesses.ts:84,102` | Business owners can set their own star rating and review count. |
| F-043 | M | Now | `backend/lib/socialGraph.ts:32-40` | Banning a user does not hide their content. Posts, comments and stories of banned (and deleted-anonymised, which are `is_banned=TRUE`) users stay visible. |
| F-057 | M | Now | `backend/index.ts:256; backend/routes/posts.ts:159,289,476; backend/routes/profiles.ts:345; backend/routes/moderation.ts:8; backend/routes/stories.ts:81` | No per-user rate limits for posts, comments, likes/reactions, follows, reports or stories. |
| F-058 | M | Now | `backend/routes/posts.ts:226-258; backend/routes/messages.ts:646-664` | Content moderation can be bypassed by editing: Clef runs on create only, not on post/message edit, and never on comments or story captions. |
| F-060 | M | Now | `backend/routes/admin.ts:107-133` | Admin "delete user" runs a hard `DELETE FROM users`, bypassing the anonymize path: no deletion blockers, no file cleanup, and FK cascades may remove accounting rows or fail. |
| F-157 | L | Now | `backend/routes/messages.ts:677` | "Delete for everyone" hard-deletes the row, so reported messages lose their evidence. |
| F-160 | L | Now | `backend/routes/admin.ts:291-297; backend/routes/moderation.ts:32` | Admin report update does not validate `status` (CHECK violation → 500); report list `limit` is unbounded. |
| F-161 | L | Now | `backend/routes/verification.ts:205` | Approving identity verification also sets `users.is_verified`, the email-verified flag used by login. |

### Payments, billing & orders (15)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-007 | H | Now | `backend/scripts/business-subscription-lifecycle.js:262-278` | Paying Stripe customers can have their business and all products permanently deleted. |
| F-008 | H | Now | `backend/routes/orders.ts:659-663` | Stripe order and subscription webhooks share one idempotency table. |
| F-010 | H | Now | `backend/routes/subscriptions.ts:199-211` | Double Stripe subscriptions. `/create` only refuses when the database already shows an active sub, but that row is written later by the webhook. |
| F-011 | H | Now | `backend/routes/subscriptions.ts:340-351` | The Stripe webhook never checks that `checkout.session.completed` is a paid subscription session. |
| F-066 | M | Now | `backend/routes/directOrders.ts:676-683` | Expiry marks orders expired, then releases stock in a separate transaction. |
| F-070 | M | Now | `backend/routes/delivery.ts:76-81` | Delivery updates fail with 500 for guest orders. The insert into `notifications` uses a NULL `buyer_id`, which `notifications.user_id NOT NULL` rejects. |
| F-071 | M | Now | `backend/routes/returns.ts:68` | Returns cannot be opened for orders in `shipped` or `delivered` status, which is when buyers normally return. |
| F-073 | M | Now | `backend/routes/orders.ts:515-577` | The legacy Stripe `charge.refunded` handler changes wallets and commissions through many separate queries with no transaction. |
| F-074 | M | Now | `backend/routes/wallet.ts:130-142` | Wallet withdrawal is still live, but it only debits the balance and sends one admin notification. |
| F-120 | M | Next | `backend/routes/orders.ts:147-149` | PUT `/api/orders/:id` lets either party edit buyer name, email, phone and delivery address at any time. |
| F-121 | M | Next | `backend/routes/subscriptionsEtb.ts:65` | ETB checkout has no feature-flag kill switch, while Stripe checkout has one (`requireFeatureFlag('stripe_payments')`). |
| F-174 | L | Next | `backend/routes/directOrders.ts:532-543` | The receipt is uploaded before the status update. On a 409, or when a new receipt replaces an old one, the stored object is orphaned and never deleted (it holds bank details). |
| F-175 | L | Next | `backend/routes/subscriptions.ts:11-14` | The header says `customer.subscription.updated` "syncs tier changes", but the handler never updates `tier`. |
| F-178 | L | Next | `frontend-next/views/Orders.tsx:562` | Order totals show as raw decimal strings ("1500000.00") because Postgres NUMERIC arrives as a string. |
| F-181 | L | Next | `backend/lib/chapaClient.ts:149` | NEEDS VERIFICATION: Chapa documents `Chapa-Signature` as an HMAC of the secret itself and `x-chapa-signature` as an HMAC of the body. |

### Product–code integrity (sold vs built) (7)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-012 | H | Now | `backend/routes/businessWebhooks.ts:28` | Webhooks and API keys are sold in the Pro plan but do nothing. |
| F-065 | M | Now | `backend/lib/subscriptionPlans.ts:59-64` | Plan count limits (sections, showrooms, products, storage) are published but never enforced. |
| F-077 | M | Now | `backend/lib/subscriptionPlans.ts:188` | The Pro plan advertises "Everything in Pro" (its own tier), "Custom domain support" and "White-label option". |
| F-116 | M | Next | `backend/routes/coupons.ts:9-36` | Sellers can create coupons, but no buyer flow applies them. Direct orders ignore coupon codes and `/use` returns 410. |
| F-117 | M | Next | `backend/routes/variants.ts:42-80` | Variants are a backend-only stub. No frontend calls `/api/variants`, orders never take a variant, and variant stock is never reserved. |
| F-123 | M | Next | `backend/routes/referral.ts:1` | Points are earned (50/20) but can never be spent. Docs promise redemption. |
| F-179 | L | Next | `backend/routes/businessWebhooks.ts:139-215` | PUT can re-enable a webhook or change its URL after a downgrade, bypassing the tier gate. |

### Security (authn/authz, input, abuse) (12)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-040 | M | Now | `backend/routes/messages.ts:1299-1346` | Saved messages skip the membership check (BOLA). Any user can save any message id and GET /saved returns its content, sender and conversation id. |
| F-041 | M | Now | `backend/socket.ts:103-105` | Socket handshake does not check revocation when Redis is absent (the stated production default, socket.ts:423). |
| F-046 | M | Now | `backend/routes/auth.ts:1338-1340` | Refresh rotation has no reuse detection and fails open: if revoking the old jti fails, the error is swallowed and a new pair is issued, so the old refresh token stays valid. |
| F-047 | M | Now | `backend/routes/auth.ts:700-718` | Lockout is keyed by email only: anyone can lock a victim out for 15 min with 5 wrong passwords, and each lockout sends the victim an email. |
| F-054 | M | Now | `backend/routes/push.ts:66-67` | Push subscription upsert keeps the old owner. If a second person signs in on the same browser, the endpoint stays tied to the first user, who keeps receiving the new pushes on that device — and the device keeps showing the firs... |
| F-063 | M | Now | `backend/routes/ai.ts:66` | Signed-in users can send any prompt to `/api/ai/generate` with any `max_tokens`. |
| F-064 | M | Now | `backend/middleware/tierLimit.ts:72-75` | For owners with several businesses, plan checks and `req.businessId` use an arbitrary business (`LIMIT 1` with no ORDER BY). |
| F-067 | M | Now | `backend/services/proxyGateway.ts:243-264` | The public proxy reads the owner's upstream response with no size limit and resolves DNS twice (validate, then fetch). |
| F-072 | M | Now | `backend/routes/devops.ts:192-204` | Anyone can write rows into `error_events` through the unauthenticated `/api/devops/errors/report`. |
| F-154 | L | Now | `backend/routes/auth.ts:813-830` | MFA challenge "single use" is check-then-set: two parallel requests with the same mfa_token and two valid codes (TOTP + recovery) can both get a session. |
| F-164 | L | Now | `backend/routes/showrooms.ts:328` | Database error text is sent to the client. |
| F-180 | L | Next | `backend/services/ssrfValidator.ts:77-87` | The IPv4 blocklist misses 198.18.0.0/15, 192.0.0.0/24, 224.0.0.0/4 and 240.0.0.0/4. |

### Reliability (6)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-052 | M | Now | `backend/routes/messages.ts:195` | `GET /api/messages/conversations?business_id=` always fails: the SQL compares to the number of params instead of a placeholder (`c.business_id = 2`), and `$2` is then unbound. |
| F-069 | M | Now | `backend/routes/internalJobs.ts:65-73` | The job lock uses session-level `pg_try_advisory_lock` over the Supabase transaction pooler (render.yaml says port 6543). |
| F-076 | M | Now | `backend/services/rateLimiter.ts:11-12` | Without Redis, external-data sections break for returning visitors. |
| F-155 | L | Now | `backend/socket.ts:126-153` | Presence follower cache is never invalidated (`invalidateFollowerCache` has no callers). |
| F-156 | L | Now | `backend/routes/messages.ts:110-126` | Sending a message is 3+ separate writes (insert, conversation update, participant update) outside a transaction. |
| F-159 | L | Now | `backend/routes/stories.ts:96-97, 110-111` | Story view_count increments on every view call even when the view row already exists; story reaction emoji is not validated (posts use `isReaction`). |

### Scalability & performance (6)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-059 | M | Now | `backend/routes/maps.ts:132-145` | Nearby products/businesses take an arbitrary `lim*3` rows from the whole table, then filter by distance in JS. |
| F-113 | M | Next | `backend/routes/messages.ts:197` | Chat list is capped at 100 conversations with no cursor. Heavy users (businesses with many customers) silently lose older chats. |
| F-114 | M | Next | `backend/routes/posts.ts:451-474` | Comments for a post are returned all at once with three correlated subqueries per row. |
| F-115 | M | Next | `backend/routes/posts.ts:79-92` | Ranked feed scores every post older than the snapshot and pages with OFFSET up to 10,000; no index can serve `ORDER BY <expression>`. |
| F-118 | M | Next | `backend/services/proxyGateway.ts:108-117` | Several tables grow without limit: one `external_health_records` row per proxy fetch, plus `webhook_events`, `error_events` and `telemetry_events`, with no retention job. |
| F-158 | L | Now | `backend/routes/messages.ts:1135` | Message search does not escape `%`/`_` in the ILIKE pattern, so `%` matches everything (heavier queries). |

### Observability & auditability (3)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-042 | M | Now | `backend/routes/admin.ts:86-175, 234-245, 291-305; backend/routes/messages.ts:64` | No audit trail for admin power: role change, ban/unban, hard delete, post/product delete, verify, report resolve, and admin reads of any private chat (allowed by DECISIONS.md:492) are not logged. |
| F-062 | M | Now | `backend/test (no files)` | No tests for: POST /api/auth/refresh rotation, /api/messages/saved authorization, /api/hashtags/:name visibility, post search visibility, Clef auto-flag insert, push subscribe, socket `join_business_tracking`. |
| F-068 | M | Now | `backend/routes/admin.ts:86-170` | (dup) Admin role changes, user deletion, bans, unbans, verifications and product/post deletions write no audit record. |

### Architecture, API, DevOps & i18n (10)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-061 | M | Now | `backend/routes/moderation.ts:11; backend/routes/messages.ts:47; backend/routes/posts.ts:338; backend/index.ts:254; backend/lib/apiError.ts:14-19` | (dup) Error envelope is inconsistent. Documented shape is `{error, code, request_id}`, but many routes send `{error}` only, or put a code in `error` and the text in `message`. |
| F-075 | M | Now | `render.yaml:52-167` | The Render blueprint omits variables that production requires or that the shipped features need. |
| F-119 | M | Next | `backend/routes/orders.ts:1-813` | Architecture: big route files mix HTTP, business rules and jobs. |
| F-122 | M | Next | `backend/lib/apiError.ts:9-20` | (dup) Error bodies are inconsistent. `apiError` sends `{error: message, code, request_id}`. |
| F-124 | M | Next | `frontend-next/views/DevOps.tsx:1` | Very large frontend modules (DevOps.tsx 1,733 lines, PostCard.tsx 1,388, ShowroomCreate.tsx 1,365, AppLayout.tsx 1,313, PageGuide.tsx 1,238) and 141 uses of `: any` make change risky. |
| F-163 | L | Now | `frontend-next/components/messaging/MessageBubble.tsx:137; frontend-next/views/Admin.tsx:50,836,843-848` | Hard-coded English in UI (i18n gap): "Not sent · Tap to retry" in chat; admin reports tab strings. |
| F-173 | L | Next | `backend/routes/messages.ts:857-901; backend/routes/social.ts:82-114; backend/routes/profiles.ts:179-191` | Duplicate implementations: block/unblock exists in messages.ts and social.ts; `/me/follows` and `/follows` are identical. |
| F-176 | L | Next | `backend/Dockerfile:28` | The production image copies the full `node_modules`, dev dependencies included (ts-jest, playwright types, and so on), so the image is larger with more CVE surface. |
| F-177 | L | Next | `.github/workflows/deploy.yml:295-322` | The post-deploy health check waits 30 s and pings `/health`. |
| F-182 | L | Next | `backend/lib/subscriptionPlans.ts:1` | "NodBusiness" spelling in code (36 places) vs the brand rule |
## Strengths worth keeping

### Identity, social, messaging

- backend/middleware/auth.ts:141-165 — revocation check falls back to Postgres when Redis is missing or failing instead of letting revoked tokens through; auth.ts:243-251 answers 503 (not 401) when the user lookup fails, so an outage does not sign people out.
- frontend-next/test/storeToken.test.ts:1-9 + backend/routes/auth.ts:146-157 — access token kept in memory only; refresh token is HttpOnly, Secure in prod, scoped to path /api/auth; backend/index.ts:244-246 guards every cookie-acting auth route with a trusted-origin check (locked by test/integration/cookieRouteOrigins.test.js).
- backend/routes/auth.ts:104-125 — OTPs from a CSPRNG, stored as salted SHA-256, compared in constant time; index.ts:150-157 refuses to boot in production without a 32+ char OTP_SALT.
- backend/routes/auth.ts:274-285 and 943-953 — account pre-hijack defence: an unverified registration is overwritten by the latest one, and a Google link wipes any password on an unverified local row (test: __tests__/authPreHijack.test.ts).
- backend/lib/mfa.ts:35-49, 106-110, 118-122 — TOTP secret AES-256-GCM with the user id as AAD; recovery codes HMAC'd; atomic SQL replay guard so one TOTP step can be used once.
- backend/lib/socialGraph.ts:20-40 — one place for block/mute/visibility SQL, reused by feed, comments and stories. Model for fixing the leaks below.
- backend/socket.ts:297-303 and 219-220 — rooms are joined only after a membership check, and recovered connections re-run auth middleware; socket.ts:462 really disconnects sockets on ban instead of trusting the client.
- backend/middleware/upload.ts:218 and 389 — stored extension comes from the verified MIME type, never the client file name (closes HTML-in-image stored XSS); magic-byte sniffing at upload.ts:96-110.
- backend/routes/verification.ts:14-24, 174-195 — ID documents stored privately; owner/admin get short-lived links; same 404 for "missing" and "not yours".
- backend/routes/auth.ts:1062-1114 — account deletion runs in a transaction and deletes files only after commit.
- backend/lib/textLimits.ts:14-60 + utils/crud.ts:72-90 — global per-field text limits and identifier validation in the generic CRUD helper.
- Index coverage for hot paths: messages(conversation_id, created_at DESC) (migrate files, e.g. "idx_messages_conversation_created"), conversation_participants(user_id, joined_at DESC) (migrate31.js:65), notifications unread partial index, trigram + FTS on messages (messages_trgm_idx / messages_fts_idx).
- frontend-next/components/messaging/MessageBubble.tsx:22-33 — chat links only http(s), `rel="noopener noreferrer nofollow"`; MessageList.tsx:114 uses `role="log"` for screen readers.


### Commerce, billing, platform

- Direct-order guest links store only a SHA-256 hash of a 32-byte random token (`backend/routes/directOrders.ts:64`, `:288`, `:501`) and the token is redacted from logs and Sentry (`backend/lib/redact.ts:13-14`, `backend/middleware/httpLogger.ts:18`).
- Room bookings lock the room type row before checking nightly availability, so two guests cannot take the last room (`backend/routes/directOrders.ts:354-359`).
- Stock is reserved with a conditional `UPDATE ... WHERE stock >= $2` inside the order transaction, with a reservation ledger (`backend/services/orderInventory.ts:23-37`, `backend/routes/directOrders.ts:453-470`).
- Receipts: type allowlist, 5 MB cap, magic-byte check, private bucket that refuses to be the public bucket, 120 s signed URLs (`backend/routes/directOrders.ts:58-62`, `:534`; `backend/middleware/upload.ts:93-130`; `backend/lib/privateReceipts.ts:28-29`, `:58`).
- Chapa subscription confirmation always re-verifies with Chapa, locks the payment and subscription rows, checks amount and currency, and is idempotent (`backend/lib/subscriptionPayments.ts:126-169`). Webhook HMAC uses `timingSafeEqual` (`backend/lib/chapaClient.ts:145-153`). Abandoned checkouts get a last check before expiring (`backend/lib/subscriptionPayments.ts:321-347`).
- Stripe webhooks verify signatures against real and demo secrets and claim the event id atomically, releasing the claim on failure (`backend/lib/stripeClient.ts:39-66`, `backend/routes/subscriptions.ts:309-321`, `backend/routes/orders.ts:659-671`).
- Retired money-in routes really answer 410 `PLATFORM_COLLECTION_RETIRED`, before auth runs: `backend/routes/wallet.ts:117,144,157,172,296`, `backend/routes/orders.ts:336,684`, `backend/middleware/platformCollectionRetired.ts:12-16`. Coupon `/use` is 410 too (`backend/routes/coupons.ts:75-79`).
- SSRF defence in depth: HTTPS only, all resolved addresses checked, revalidated at fetch time, `redirect: 'error'` (`backend/services/ssrfValidator.ts:109-125`, `backend/services/proxyGateway.ts:209-243`, `backend/lib/queue.ts:320-338`).
- External API credentials use AES-256-GCM with a per-showroom HKDF key and are never returned (`backend/services/credentialEncryption.ts:18-57`).
- Showroom writes go through a field allowlist and section cleaner (`backend/lib/showroomInput.ts:127-166`); publish re-checks plan entitlement on every section change (`backend/routes/showrooms.ts:367-385`).
- Internal jobs endpoint is off without a 32+ char secret and compares hashes in constant time (`backend/routes/internalJobs.ts:46-58`).
- Production refuses to start without JWT secret, OTP salt, Google client id or durable storage (`backend/index.ts:112-181`). Strict CSP/HSTS/frameguard in production (`backend/index.ts:195-218`). Credentialed CORS only for configured origins, plus Origin checks on cookie routes (`backend/lib/corsOrigins.ts`, `backend/index.ts:232-246`).
- Deploy runs only after green CI on main, deploys the exact tested SHA, runs migrations first, and Render auto-deploy is off (`.github/workflows/deploy.yml:26-55`, `:191-196`; `render.yaml:34`). CI pins actions by SHA, runs gitleaks, blocking `npm audit` and DB-backed tests (`.github/workflows/ci.yml:74`, `:102-108`, `:209-245`, `:420-451`).
- Backups go to a separate private R2 bucket with retention; a local-only dump is recorded as "not durable" so the alert keeps firing (`backend/scripts/backup-database.js:322-338`, `:193-209`).
- pino redaction and Sentry `sendDefaultPii: false` with a scrubber (`backend/lib/logger.ts` redact block, `backend/lib/sentry.ts:28-30`). Graceful shutdown closes queues, Redis and pools (`backend/index.ts:526-545`).
- Database-backed tests exist for direct orders, order requests, room bookings, order expiry and subscription payments (`backend/test/db/*.db.test.js`, `backend/test/integration/directOrders.test.js`).
