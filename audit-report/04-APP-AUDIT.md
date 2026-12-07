# 04 — Application audit

Second, independent pass, 2026-12-06, commit `cdcab33`. Read-only: nothing was run against production and no project file was changed. Every finding has an ID in `06-FINDINGS-REGISTER.md`, where the evidence, recommendation, effort and reference are given in full.

## Coverage

- **Three independent reviewers read the code in depth:** 57 files on identity, auth and admin; 59 on social, messaging and privacy; 54 on commerce, billing and operations (about 150 distinct files). None of them saw the first-pass report.
- **The lead re-read every Critical and High in the code** (notes in the audit working papers) and ran repo-wide scripts over all 1,125 tracked source files: 56 route modules and 386 one-line route calls (392 operations in the catalog), 146 env vars read by code, 97 tables, file sizes, `npm audit` on production dependencies (backend 1 low, frontend 0), and a secrets scan (placeholders only).
- **Live run on a fresh copy** (no-Docker path): `npm install`, 91 migrations, backend and frontend dev servers, register + OTP, plan checkout call, seeds, backend unit tests (125 suites / 1,005 tests pass), DB tests (56 suites / 444 tests pass once `DATABASE_URL` is exported), frontend unit tests (141 files / 948 tests pass), `tsc` clean. The backend `npm test` smoke test crashes (F-034).
- **Not covered:** load or penetration testing against the live site; `folder/` (reference only).

## Scorecard (12 areas, 1–10)

| # | Area | Pass 1 | Pass 2 | Why (pass 2) | Key IDs |
|---|---|---|---|---|---|
| 1 | Architecture & code quality | 5 | 6 | Shared modules are good (`lib/socialGraph.ts`, `lib/subscriptionPayments.ts`, `services/proxyGateway.ts`); privacy filters re-applied per route and forgotten; 800–1,400-line route files; 327 `: any`. | F-001, F-014 |
| 2 | Security (authn/authz, sessions, admin) | 6 | 5 | Strong token storage, OTP hashing, MFA encryption. But admin MFA is bypassed by 63 inline role checks, refresh rotation races and fails open, lockout can be abused, rate limits may be shared per Vercel IP. | F-011, F-012, F-013 |
| 3 | Privacy & data protection | 4 | 3 | Three Critical leaks (hashtags, post search, email in suggestions), plus trending, stories, bookmarks, location pinpointing, EXIF, tracking images. | F-001–F-003, F-014–F-018, F-022 |
| 4 | Trust & safety | 4 | 3 | Auto-flags never saved, queue cannot act, moderation status update always fails, bans hide nothing, no write limits, edit bypasses classifier. | F-019–F-021 |
| 5 | Payments, billing & orders | 5 | 5 | Chapa and direct orders are strong. Stripe path: deletion of payers, double checkout, shared webhook dedupe, unchecked session, no cancel on business delete, receipts cascade-deleted, wallet withdraw without ledger. | F-024–F-027, F-030, F-232, F-233 |
| 6 | Product–code integrity (sold vs built) | 4 | 3 | Pro plan sells custom domain, white-label, priority support, API keys and webhooks that do not exist; plan limits not enforced. | F-004, F-023, F-029 |
| 7 | Reliability | 6 | 6 | Idempotent jobs and good transactions; job lock through pooler unreliable; backups may fail on Render; non-atomic order expiry. | register Medium rows |
| 8 | Scalability & performance | 6 | 5 | Good indexes; feed OFFSET, unpaginated comments, arbitrary "nearby" rows, unbounded log tables. | register Medium rows |
| 9 | Observability & auditability | 5 | 4 | pino + Sentry with redaction; no audit trail for admin or security events. | F-010 |
| 10 | Testing | 7 | 6 | 2,400+ tests pass locally; the documented `npm test` crashes; no tests for the leaks and billing races. | F-034 |
| 11 | API design & consistency | 5 | 6 | Header versioning and clean 410 retirement; several error envelopes; OpenAPI without schemas. | F-061 |
| 12 | DevOps & delivery | 7 | 5 | CI-gated SHA deploys, pinned actions, gitleaks; `render.yaml` misses required vars and `API_PROXY_SECRET`; post-deploy check does not fail; no rollback. | F-013, F-031 |

**App readiness: 48 / 100** (pass 1: 54). Mean of the 12 areas is 4.8 with security, privacy and payments weighted double. The second pass found more privacy and admin-security problems, which is why the score fell.

## Findings by area

Severity: **C** Critical, **H** High, **M** Medium, **L** Low. One line each; full detail in the register.

### Privacy & data protection (27)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-001 | C | Now | `backend/routes/hashtags.ts:68` | GET /api/hashtags/:name returns full posts to anyone, guests included, with no "who sees my posts", block, guest or announcement filter. |
| F-002 | C | Now | `backend/routes/search.ts:150` | Post search ignores "who sees my posts" and blocks. Any signed-in user can find "Only me" and followers-only posts, and posts of people who blocked them, by keyword. |
| F-003 | C | Now | `backend/routes/suggestions.ts:29` | People suggestions fall back to the account email as the display name. |
| F-011 | H | Now | `backend/routes/messages.ts:46` | Admin power used through inline `role === 'admin'` checks skips the admin MFA requirement. |
| F-014 | H | Now | `backend/routes/trending.ts:27` | Trending posts and suggested users ignore privacy. Followers-only and "Only me" posts can appear in trending for all members; people who turned off "Appear in search" are suggested. |
| F-015 | H | Now | `backend/routes/messages.ts:1299` | Save-a-message has no membership check. Anyone who has a message id can save it and then read its content through GET /api/messages/saved. |
| F-016 | H | Now | `backend/routes/saves.ts:65` | Bookmarking a post has no visibility check, and the bookmark list returns post content. |
| F-017 | H | Now | `backend/lib/socialGraph.ts:28` | "My followers" gives no real protection: follow is instant with no approval, so anyone can follow and then see followers-only posts and stories, comment, and message under "followers" policies. |
| F-018 | H | Now | `backend/routes/stories.ts:51` | Stories ignore "who sees my posts". Every signed-in user sees every story of a followers-only or "Only me" account; mutes are not applied either. |
| F-022 | H | Now | `backend/routes/maps.ts:166` | A person's position can be pinned down far below the 0.5 km rounding. |
| F-081 | M | Now | `backend/routes/profiles.ts:165` | Profile reads ignore blocks: someone you blocked (or who blocked you) can still open your full profile (bio, location text, headline, education). |
| F-082 | M | Now | `backend/routes/profiles.ts:212` | GET /api/profiles lists up to 500 profiles to any signed-in user, ignoring "Appear in search" and blocks, so opted-out people can be enumerated. |
| F-083 | M | Now | `backend/lib/messaging.ts:252` | Photo and file messages accept any https URL. The recipient's app loads it directly (unoptimized), so a sender can use a tracking image to learn a recipient's IP and when they open the chat, even in Requests. |
| F-084 | M | Now | `backend/routes/messages.ts:1139` | Message search ignores "delete for me" and "delete chat for me". |
| F-086 | M | Now | `backend/routes/push.ts:65` | Push subscriptions take any endpoint URL and never change owner on conflict. |
| F-087 | M | Now | `backend/routes/stories.ts:116` | Story replies are public to every viewer (not only the story owner), without block filtering between viewer and repliers. |
| F-089 | M | Now | `backend/routes/messages.ts:746` | Group admins can add anyone whose message policy is "everyone" straight into a group, with no request step, which allows group spam. |
| F-140 | M | Next | `backend/routes/feed.ts:34` | The business feed considers only the 300 newest businesses and sites, so "nearest first" misses older nearby businesses. |
| F-179 | L | Now | `backend/routes/messages.ts:195` | The business_id filter on the chat list is missing its "$", producing `c.business_id = 2`, which Postgres rejects (500). |
| F-180 | L | Now | `backend/socket.ts:352` | Any signed-in user can join any pro business's live-location room; there is no check of business visibility (private businesses) or of who may watch. |
| F-181 | L | Now | `backend/routes/posts.ts:512` | Reply notifications go to the parent comment's author even if that person blocked the replier. |
| F-182 | L | Now | `backend/routes/hashtags.ts:61` | Trending hashtag names and post counts include private and followers-only posts, which can reveal private tags. |
| F-183 | L | Now | `backend/routes/messages.ts:1230` | Any member, including ordinary members of a channel, can pin and unpin messages for everyone. |
| F-184 | L | Now | `backend/routes/posts.ts:478` | Comment length rules disagree: create allows 5,000 characters (global limit) while edit allows 2,000. |
| F-185 | L | Now | `backend/db/cleanupStories.js:1` | Old JavaScript copy of the stories cleanup job sits next to the TypeScript one; only the .ts file is used. |
| F-208 | L | Next | `frontend-next/components/map/HomeMapTab.tsx:375` | The map tab is not translated and has no ARIA labels, unlike the rest of the social views. |
| F-224 | L | Later | `backend/db/migrate2.js:1` | Duplicate indexes on posts(created_at), follows, likes and messages add write cost. |

### Trust & safety (10)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-019 | H | Now | `backend/routes/posts.ts:183` | Automatic moderation never records anything. The Clef "flag" path inserts a report without target_id, which is NOT NULL, so every insert fails and is only logged as a warning. |
| F-020 | H | Now | `backend/routes/moderation.ts:8` | The report flow stops at intake. No de-duplication, no per-user report limit, no check that the target exists, no link or preview of the reported content for admins, no "remove content" or "ban" action from a report, no notice ... |
| F-021 | H | Now | `backend/lib/socialGraph.ts:32` | Banning a user does not hide their content. Posts, comments, stories, profiles, search results, trending and suggestions of banned users stay visible; only login and new chats are blocked. |
| F-078 | M | Now | `backend/routes/moderation.ts:48` | PUT /api/moderation/reports/:id always fails: it writes resolution_note, a column the reports table does not have. |
| F-079 | M | Now | `backend/routes/posts.ts:226` | Moderation can be bypassed by editing. The classifier runs on new posts and new text messages only; post edits, comment create and edit, message edits, image or file messages and story captions are never classified. |
| F-080 | M | Now | `backend/index.ts:256` | No per-user write limits for posts, comments, reactions, follows, stories, poll votes or reports. |
| F-085 | M | Now | `frontend-next/views/ServiceAgreement.tsx:101` | When Clef is configured, post text and private message text are sent to Cloudflare Workers AI, but the privacy section does not list this. |
| F-088 | M | Now | `backend/routes/polls.ts:37` | Poll votes can be lost and polls of private posts can be read. |
| F-090 | M | Now | `backend/routes/messages.ts:677` | "Delete for everyone" hard-deletes the row, so a reported message disappears and admins lose the evidence; a sender can report-proof abuse by deleting within 24 hours. |
| F-092 | M | Now | `backend/routes/friends.ts:22` | Mutual-friends list ignores blocks, "appear in search" and bans, and self-joins follows through every account the user follows; following one big account makes this query scan all its followers. |

### Security (authn/authz, sessions, admin) (25)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-009 | H | Now | `backend/routes/admin.ts:129` | Admin "delete user" hard-deletes the users row. orders.buyer_id and orders.seller_id are ON DELETE CASCADE, so the counterparties lose their order history and the accounting record is destroyed. |
| F-012 | H | Now | `backend/routes/auth.ts:1309-1348` | Refresh rotation is check-then-revoke and fails open. Two parallel refreshes with the same cookie both pass the revocation check and both get new tokens. |
| F-066 | M | Now | `backend/routes/auth.ts:721` | Account lockout sends a "Reset your password" email whose link carries the literal token "lockout-alert". |
| F-069 | M | Now | `backend/routes/auth.ts:713-719` | Lockout can be abused. Anyone who knows an email can lock the account for 15 minutes with 5 wrong passwords, repeat forever, and also block the emailed-code path (it checks the same key). |
| F-070 | M | Now | `backend/routes/auth.ts:808-827` | MFA challenge lock and single-use checks are check-then-act. |
| F-071 | M | Now | `backend/routes/mfa.ts:132-141` | MFA management has no per-account attempt limit, and regenerating recovery codes needs only a TOTP code, no password. |
| F-072 | M | Now | `backend/routes/mfa.ts:96-125` | Turning MFA on or off does not end other sessions or notify the user (ASVS 5.0 V7: offer to end other sessions after an authentication factor change). |
| F-073 | M | Now | `backend/routes/auth.ts:1062-1076` | Account deletion and data export need no fresh authentication for Google-only or MFA accounts. |
| F-075 | M | Now | `backend/lib/mfa.ts:25-28` | MFA encryption key silently falls back to JWT_SECRET, and production does not require MFA_ENCRYPTION_KEY. |
| F-076 | M | Now | `backend/lib/corsOrigins.ts:22-29` | The wildcard origin matcher accepts patterns on shared public suffixes. |
| F-134 | M | Next | `backend/routes/auth.ts:1347-1348` | No absolute session lifetime. Each refresh issues a new 7-day refresh token, so a session can live forever (ASVS 5.0 V7.3 absolute timeout). |
| F-135 | M | Next | `backend/middleware/upload.ts:398` | Upload resource use is only bounded by the global limiter. With cloud storage, multer keeps files in memory: 10 files x 10 MB per request (100 MB RAM) on a free-tier instance, with no per-user quota or upload rate limit. |
| F-136 | M | Next | `backend/routes/upload.ts:86` | Public photos are stored as uploaded with EXIF metadata, including GPS location, camera and time. |
| F-137 | M | Next | `frontend-next/next.config.ts:244` | Next.js image optimizer accepts any https host, so /_next/image works as an open image proxy and cost amplifier (API4). |
| F-197 | L | Next | `backend/routes/admin.ts:135-159` | Ban and delete write revoke_before only to Redis, not to the Postgres store used everywhere else; ban has no last-admin protection, so an admin can ban all other admins. |
| F-198 | L | Next | `backend/routes/admin.ts:182` | Admin list endpoints have unbounded or unvalidated inputs: /verifications limit is not capped; report status accepts any string; role and id params are not UUID-checked (500s). |
| F-199 | L | Next | `backend/routes/admin.ts:227` | Admin lists return SELECT * for posts, products and orders, exposing every column (buyer phone, email, address) beyond what the list needs. |
| F-200 | L | Next | `backend/lib/authSecurityStore.ts:77-80` | revoke-all uses whole seconds and `iat < before`, so a token issued in the same second survives. |
| F-201 | L | Next | `backend/middleware/auth.ts:34-36` | Role change, ban and MFA state are cached up to 30 s per pod and 60 s in Redis; invalidateUserCache clears only the local pod, so other pods keep stale admin role or MFA state. |
| F-202 | L | Next | `backend/index.ts:113` | Startup checks do not validate JWT_SECRET strength, and jwt.verify does not pin algorithms or check issuer/audience. |
| F-205 | L | Next | `backend/lib/accountData.ts:41-68` | Account deletion keeps user_mfa (encrypted TOTP secret and recovery hashes) and auth_security_state rows keyed by the old email. |
| F-206 | L | Next | `backend/lib/privateFiles.ts:43-49` | The private bucket for identity documents is only checked to differ by name from the public bucket; startup does not confirm it is actually private, as is done for the Demo bucket. |
| F-219 | L | Later | `backend/index.ts:254` | All rate limits are switched off whenever NODE_ENV is not production, so any staging or preview backend without that value has no brute-force protection. |
| F-221 | L | Later | `frontend-next/lib/csp.ts:158` | connect-src allows any *.supabase.co and *.supabase.in project and img-src allows any https host, giving an exfiltration path if script injection ever succeeds. |
| F-223 | L | Later | `backend/routes/auth.ts:254` | Register and reset-password call newPasswordProblem before type checks and outside try; a non-string password (array or object) throws and becomes a 500. |

### Payments, billing & orders (26)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-023 | H | Now | `backend/routes/businessApiKeys.ts:136` | Business API keys and outbound webhooks are sellable but inert. |
| F-024 | H | Now | `backend/scripts/business-subscription-lifecycle.js:356-394` | A paying Stripe (USD) customer can be permanently deleted. The removal query only looks at `current_period_end` in our DB. |
| F-025 | H | Now | `backend/routes/subscriptions.ts:199-248` | Double Stripe checkout creates an orphan subscription. The "already active" check only looks at a completed subscription. |
| F-026 | H | Now | `backend/routes/businesses.ts:112-120` | Deleting a business does not cancel its Stripe subscription. |
| F-027 | H | Now | `backend/db/migrate63.js:22` | Paid subscription receipts are deleted with the business. `subscription_payments` cascades on business delete, so owner deletion and day-10 removal erase receipt numbers and payment history, and a late Chapa webhook then answer... |
| F-232 | H | Now | `backend/routes/orders.ts:659-663` | Order and subscription webhooks share one Stripe event-id table, so one endpoint can swallow the other's event (pass-1 finding, re-verified). |
| F-233 | H | Now | `backend/routes/subscriptions.ts:340-351` | Subscription webhook activates a plan without checking session mode or payment status and trusts metadata (pass-1 finding, re-verified). |
| F-030 | H | Now | `backend/routes/wallet.ts:130-142` | Wallet withdrawal is the one live money path and has no payout ledger. |
| F-031 | H | Now | `render.yaml:52-167` | The Render blueprint does not match startup checks. Production exits when no R2 or Supabase storage vars are set (`backend/index.ts:158-170`), but render.yaml lists them only as comments. |
| F-032 | H | Now | `backend/routes/subscriptionsEtb.ts (checkout)` | NEEDS VERIFICATION. The code can take plan payments in ETB and USD while the legal identity says "Business registration pending". |
| F-093 | M | Now | `backend/routes/internalJobs.ts:65-73` | Session advisory locks through a transaction pooler are unreliable. |
| F-094 | M | Now | `backend/routes/directOrders.ts:676-683` | Expiry is not atomic. Orders are set to expired in one statement and stock is released in another; if release fails it is only logged, and the reservation stays "reserved" forever (lost stock, no retry). |
| F-095 | M | Now | `backend/routes/directOrders.ts:679` | Orders where the buyer already reported payment (with receipt) expire after 7 days if the seller does not respond, and stock is released. |
| F-096 | M | Now | `backend/routes/orders.ts:300-302` | Order status updates (other than cancel) are not compare-and-set. |
| F-097 | M | Now | `backend/routes/delivery.ts:67-81` | Delivery updates fail for guest orders. The update row is inserted, then the buyer notification insert fails because `buyer_id` is null and `notifications.user_id` is NOT NULL, so the seller gets a 500 for a saved update. |
| F-098 | M | Now | `backend/routes/proxy.ts:17-41` | The public proxy fetches an owner's external API for any showroom id, whether the site is draft, private, expired or unpaid. |
| F-100 | M | Now | `backend/middleware/tierLimit.ts:72-77` | Owners with several businesses get an arbitrary business for tier checks. |
| F-101 | M | Now | `backend/routes/subscriptions.ts:339-498` | Stripe refunds and disputes for subscriptions are not handled. |
| F-102 | M | Now | `backend/routes/orders.ts:569-575` | Legacy Stripe refund handling still credits seller wallets and over-reverses on repeat partial refunds: it multiplies the already-reduced commission amount by the cumulative refund ratio. |
| F-105 | M | Now | `backend/lib/chapaClient.ts:271-273` | Chapa `callback_url` points at `http://localhost:3001` when `API_URL` is unset (not in render.yaml). |
| F-141 | M | Next | `backend/services/proxyGateway.ts:209-243` | SSRF check and fetch resolve DNS separately (rebinding window), and the upstream body is read with no size cap. |
| F-186 | L | Now | `backend/routes/subscriptions.ts:369-378` | `checkout.session.completed` does not set `billing_provider = 'stripe'`, so a business that moved from Chapa to Stripe still shows Chapa. |
| F-187 | L | Now | `backend/routes/showrooms.ts:327` | Database error text is returned to clients on showroom create. |
| F-209 | L | Next | `backend/routes/returns.ts:68` | Returns are only allowed from paid, processing or completed, not shipped or delivered (the usual time to return). |
| F-210 | L | Next | `backend/routes/variants.ts:63-66` | Variants are not used by orders (no variant stock or price applied), and PUT sets price and sku to null when omitted. |
| F-211 | L | Next | `backend/lib/queue.ts:383-395` | `product_count` and `storage_used_bytes` are shown by `/api/subscriptions/my` but only updated by `queueUsageRecalc`, which nothing calls. |

### Product–code integrity (sold vs built) (5)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-004 | C | Now | `backend/lib/subscriptionPlans.ts:185-195` | The Pro plan sold for money lists features that do not exist: custom domain, white-label option, priority support. |
| F-029 | H | Now | `backend/lib/subscriptionPlans.ts:60-65` | Plan limits are display-only. `TIER_LIMITS` (products, showrooms, storage) is never enforced; a Normal plan gets unlimited products (POST /api/products, scan-batch 200 at a time) and unlimited published sites. |
| F-033 | H | Now | `backend/lib/subscriptionPlans.ts:192` | Customers see the Pro features "Custom domain support" and "White-label option", which do not exist. |
| F-099 | M | Now | `backend/routes/ai.ts:66` | AI cost controls are weak. `/generate` passes client `max_tokens` with no cap. |
| F-142 | M | Next | `backend/services/proxyGateway.ts:108-116` | Unbounded tables with no retention: `external_health_records` gets a row per upstream fetch, `error_events` accepts unauthenticated client reports (`backend/routes/devops.ts:193-205`, 2 MB body, distinct messages make new rows)... |

### Observability & auditability (9)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-010 | H | Now | `backend/routes/admin.ts:86-304` | No audit trail for any admin action or security event. Role change, ban, unban, delete, verification grant/revoke, post/product delete, report update, ID-document viewing, flag changes, MFA on/off, login failures and account de... |
| F-013 | H | Now | `render.yaml:50-104` | API_PROXY_SECRET is not set in the deploy blueprint. Browser API calls go through the Vercel rewrite, so without it every visitor shares Vercel egress IPs as req.ip. |
| F-067 | M | Now | `backend/routes/auth.ts:427-456` | resend-otp issues a fresh OTP for verified accounts too, and verify-otp then issues a session. |
| F-068 | M | Now | `backend/routes/auth.ts:689-703` | Account enumeration on several paths. Login answers 403 "suspended" before checking the password, and 429 lockout only for real accounts. |
| F-074 | M | Now | `backend/socket.ts:101-103` | Socket handshake skips revocation when Redis is not configured, unlike HTTP which falls back to Postgres. |
| F-077 | M | Now | `frontend-next/lib/AuthContext.tsx:176-178` | Logout fires the server request and navigates immediately. A plain XHR is usually cancelled on navigation, so the HttpOnly refresh cookie is often left valid for up to 7 days on shared devices. |
| F-203 | L | Next | `backend/routes/auth.ts:719` | Email addresses are logged in clear text on lockout; logger redact list has no email key; several handlers log full error objects that may include pg detail with user data. |
| F-204 | L | Next | `backend/routes/flags.ts:65-72` | Flag updates accept any flag name and any rollout value, are not logged, and a security flag (two_factor_auth) can be switched off by one admin, which would stop new admins from setting up MFA they are required to have. |
| F-222 | L | Later | `frontend-next/store/authSlice.ts:1-78` | A second, unused auth implementation (zustand slice) duplicates AuthContext with different logout behaviour; it is only referenced from store/index.ts. |

### Platform operations & DevOps (5)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-028 | H | Now | `backend/routes/businesses.ts:102-108` | Mass assignment on business update. Only `id`, `created_at`, `updated_at`, `owner_id` are stripped, so an owner can set any column, including `average_rating` and `review_count` (fake 5-star rating shown to buyers) and `legacy_... |
| F-103 | M | Now | `backend/scripts/backup-database.js:62-80` | Backups probably fail on Render. The script rewrites the pooler URL to the direct `db.<ref>.supabase.co:5432` host, which is IPv6-only, and the comment says IPv6 to Supabase fails on Render. |
| F-104 | M | Now | `.github/workflows/deploy.yml:285-287` | Post-deploy health check is informational only, the Render hook response only means "accepted", and there is no rollback. |
| F-212 | L | Next | `backend/lib/subscriptionPlans.ts:4` | The header comment says "Three tiers" but lists four. |
| F-220 | L | Later | `backend/index.ts:318-343` | Public /health discloses version, AI provider, email provider and storage provider. |

### Scalability & performance (3)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-091 | M | Now | `backend/routes/maps.ts:134` | /api/maps/nearby fetches an arbitrary limit*3 products and businesses with no ORDER BY or area filter, then filters by distance in memory, so most nearby items are missed once data grows. |
| F-138 | M | Next | `backend/routes/posts.ts:462` | Comment list has no pagination and runs four correlated subqueries per comment; a popular post returns every comment in one response. |
| F-139 | M | Next | `backend/routes/posts.ts:92` | The ranked feed scores every visible post in the database on each request and pages with OFFSET up to 10,000. |

### Testing (2)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-034 | H | Now | `backend/test/e2e.test.js:71` | `npm test` in backend crashes before running anything: the smoke test requires `../db/pool`, which does not exist as JavaScript (only `db/pool.ts` and `db/poolJsShim.cjs`). |
| F-207 | L | Next | `backend/test/integration/auth.test.js:428` | No tests for refresh rotation and reuse, reset-password, change-password revocation, admin mutation routes (role, ban, delete), or parallel MFA attempts. |

### Architecture & code quality (1)

| ID | Sev | Stage | File:Line | Issue |
|---|---|---|---|---|
| F-143 | M | Next | `frontend-next/views/DevOps.tsx:1` | Very large modules (DevOps.tsx 1,733 lines; auth.ts 1,415; messages.ts 1,407; PostCard.tsx 1,388) make change risky. |
## Strengths worth keeping

### Identity, auth, admin


- Access tokens live in memory only; the refresh token is an HttpOnly cookie scoped to path /api/auth (backend/routes/auth.ts:161-168, frontend-next/lib/api/client.ts:22-61). The edge guard reads only a non-secret nb_auth hint (frontend-next/proxy.ts:46).
- Token type is enforced: refresh and MFA tokens cannot be used as Bearer (backend/middleware/auth.ts:211-213); demo tokens need a different secret and a matching demo session (auth.ts middleware:200-206).
- Revocation falls back to Postgres when Redis fails or is absent (backend/middleware/auth.ts:142, 161-165; backend/lib/authSecurityStore.ts:89-101). Lockout, OTP counters and revocations are durable in Postgres (authSecurityStore.ts:22-56).
- Infra failures during auth answer 503 AUTH_UNAVAILABLE instead of 401 (backend/middleware/auth.ts:243-251).
- OTPs use a CSPRNG and are stored as salted SHA-256 with constant-time compare (backend/routes/auth.ts:107-130); OTP_SALT is mandatory in production (backend/index.ts:149-156). Reset tokens are stored hashed (auth.ts:1135).
- Anti pre-hijacking: re-registering an unverified email replaces the password (auth.ts:274-286); Google link of an unverified account wipes its password (auth.ts:938-949); Google requires email_verified (auth.ts:916).
- TOTP secrets are AES-256-GCM encrypted with user-bound AAD (backend/lib/mfa.ts:35-50); recovery codes are HMAC-hashed and single-use with an atomic update (mfa.ts:113-123); TOTP replay is blocked atomically (mfa.ts:105-110).
- Admins must have MFA by default in production (backend/lib/adminMfa.ts:5-10, backend/middleware/auth.ts:345) and cannot disable it (backend/routes/mfa.ts:111).
- Password policy follows NIST: 8-128 chars, 17,950-entry blocklist, not the email; deploy fails if the list is missing (backend/lib/passwordPolicy.ts:34-49, backend/index.ts:158).
- Password change, reset and account deletion revoke all sessions (auth.ts:1255, 1193, 1100).
- CORS only trusts configured origins, wildcards limited to one host label (backend/lib/corsOrigins.ts:15-30); cookie routes have an Origin check (backend/index.ts:244-246) with a regression test (backend/test/integration/cookieRouteOrigins.test.js).
- Client IP for rate limits only trusted with a 32+ char shared secret and constant-time compare (backend/lib/trustedClientIp.ts:69-79; frontend-next/lib/clientIpForwarding.ts:12-24).
- Identity documents are private: refs only, owner-prefix check, 5-minute links, same 404 for missing and not-yours (backend/routes/verification.ts:53-59, 90-93, 174-195; backend/lib/privateFiles.ts:56-61 fails closed in production).
- Account deletion anonymizes, keeps the ledger, deletes files only after commit (backend/lib/accountData.ts:175-227; backend/routes/auth.ts:1062-1113) and protects the last admin (auth.ts:1080-1083).
- Profile writes use an explicit field allowlist, so is_verified and follower counts cannot be mass-assigned (backend/routes/profiles.ts:22-33, 108-112).
- Uploads: MIME allowlist, extension agreement, magic-byte check, random server-side names, no SVG (backend/middleware/upload.ts:32-75, 93-128, 386-389).
- Logs and Sentry are scrubbed: pino redact paths, URL token redaction, sendDefaultPii false (backend/lib/logger.ts:17-36, backend/lib/redact.ts, backend/lib/sentry.ts:28-30).
- Frontend CSP uses a per-request nonce with strict-dynamic, frame-ancestors none, object-src none (frontend-next/lib/csp.ts:148-170); safe return path handling blocks open redirects (frontend-next/lib/safeReturnPath.ts).
- Good test depth for MFA, login codes, auth store, CORS, redaction, pre-hijack, verification documents (backend/test/db/mfa.db.test.js, loginCode.db.test.js, authSecurityStore.db.test.js, backend/__tests__/corsOrigins.test.ts, authPreHijack.test.ts, verificationDocuments.test.ts).

### Social, messaging, privacy


- One shared rule module for blocks, "who sees my posts", mutes and hidden posts: backend/lib/socialGraph.ts:19-40, used by the main post list, single post, likes, reactions and comments (backend/routes/posts.ts:49-56,87,112,292,340,456,490).
- Blocks end follows both ways in a transaction: backend/routes/social.ts:82-105 and backend/routes/messages.ts:858-883.
- Restricted commenters are hidden from others but still see their own comments: backend/routes/posts.ts:458-461.
- Owners can hide like counts; the hidden state is honoured in the reactions summary and lists: backend/lib/socialGraph.ts:104-105, backend/routes/posts.ts:327-332,380.
- "Show my reactions" opt-out respected in the who-reacted list, with block filtering: backend/routes/posts.ts:383-388.
- Messaging membership is checked on every conversation route through one helper: backend/routes/messages.ts:59-66; send also re-checks membership and blocks via postRefusal (messages.ts:611,626; lib/messaging.ts:74-81).
- Server-only card types cannot be forged by clients: backend/lib/messaging.ts:26-34, backend/routes/messages.ts:614-616.
- Per-user rate limits on chat writes (send 30/min, start 20/min, react 60/min, search 30/min, pin, save): backend/routes/messages.ts:37-44,977,1077,1226-1227.
- Read receipts are only shown when both people allow them: backend/routes/messages.ts:177,248,281-289.
- Presence honours "nobody" and blocks: backend/routes/messages.ts:816-818,827-835.
- Socket room joins verify membership against the database: backend/socket.ts:157-186,297-303; typing events re-check blocks: socket.ts:321-337.
- Socket auth rejects refresh tokens, fails closed when Redis is unreachable, rejects banned users, and bans force-disconnect sockets: backend/socket.ts:97-122,272-281,455-463.
- People never get coordinates on maps; distances rounded up to 0.5 km; "appear in search" and blocks applied: backend/routes/maps.ts:146-177, backend/lib/locationPrivacy.ts:38-43.
- Business pins coarsened to about 1 km unless the address is public: backend/lib/locationPrivacy.ts:55-61, backend/lib/contactPrivacy.ts:26-33.
- Profile reads use an explicit public column allowlist (no phone, coordinates or email): backend/routes/profiles.ts:34-46.
- Guests are limited to public business content across posts, comments, stories, search and trending: backend/lib/siteVisibility.ts:51-85, backend/routes/posts.ts:152,453.
- Global text-length limits on every JSON body: backend/lib/textLimits.ts:15-63, backend/index.ts:278.
- Good DB-backed tests for social rules and messaging: backend/test/db/socialInteractions.db.test.js:39-217, messaging*.db.test.js, mapsPeoplePrivacy.db.test.js, searchPeoplePrivacy.db.test.js, storiesBlocks.db.test.js.

### Commerce, billing, operations


- Chapa payments are applied only after a server-side re-verification, under row locks, once, with currency and amount checks, and a "never lose money" fallback: `backend/lib/subscriptionPayments.ts:134`, `:153-158`, `:160-169`, `:181-189`.
- Late Chapa payments still count: abandoned checkouts get a final verify before expiry (`backend/lib/subscriptionPayments.ts:321-347`), and removal waits for pending payments (`backend/scripts/business-subscription-lifecycle.js:373-382`).
- Chapa webhook HMAC uses a timing-safe compare and requires a secret (`backend/lib/chapaClient.ts:345-353`); ETB checkout is off unless both key and webhook secret are set (`backend/lib/chapaClient.ts:264-269`).
- Stripe webhooks: signature verified against real/demo secrets (`backend/lib/stripeClient.ts:39-66`), atomic event claim with release on failure (`backend/routes/subscriptions.ts:309-321`, `backend/routes/orders.ts:659-671`), period end never moved backwards (`backend/routes/subscriptions.ts:410-418`, `:453-461`).
- Stripe price IDs are checked against the published plan before checkout (`backend/routes/subscriptions.ts:225-232`, `backend/lib/subscriptionPlans.ts:96-106`).
- Platform collection is retired with 410 on order checkout and wallet credit routes (`backend/routes/orders.ts:336`, `:684`; `backend/routes/wallet.ts:117`, `:144`, `:157`, `:172`, `:296`; `backend/middleware/platformCollectionRetired.ts:21-25`).
- Stock reservation is a conditional UPDATE inside the order transaction, so overselling cannot happen (`backend/services/orderInventory.ts:23-32`; `backend/routes/directOrders.ts:455-470` in the create path).
- Direct-order state changes use compare-and-set SQL (`backend/routes/directOrders.ts:573-575`, reject and set-price likewise); guest links store only a SHA-256 hash of a 256-bit token.
- Room bookings serialise on a `FOR UPDATE` lock of the room type before checking nights (`backend/routes/directOrders.ts:356`).
- Generic CRUD has a table allowlist and column sanitiser (`backend/utils/crud.ts:60-89`); products, showrooms and orders use per-route field allowlists (`backend/routes/products.ts:49-52`, `backend/lib/showroomInput.ts:52`, `backend/routes/orders.ts:146-148`, server-owned order columns at `:216-240`).
- SSRF validator blocks private, loopback, link-local, CGNAT, ULA, NAT64 and mapped addresses, and fetches use `redirect: 'error'` (`backend/services/ssrfValidator.ts:60-125`, `backend/services/proxyGateway.ts:243`, `backend/lib/queue.ts:326-338`). Owner API credentials are AES-256-GCM with per-tenant HKDF keys (`backend/services/credentialEncryption.ts:18-46`).
- Wallet balance changes lock the row and audit every mutation (`backend/routes/wallet.ts:46-97`).
- Job endpoint is off without a 32+ char secret and compares in constant time (`backend/routes/internalJobs.ts:43-58`).
- Deploy is gated on green CI for the same commit and runs migrations before the backend deploy (`.github/workflows/deploy.yml:27-44`, `:112-176`). Docker image is multi-stage, non-root, and fails the build on missing relative requires (`backend/Dockerfile:17-18`, `:45`, `:52`).
- Strong DB-backed test set for money paths: `backend/test/db/subscriptionPayments.db.test.js`, `stripeSubscriptions.db.test.js`, `directOrderExpiry.db.test.js`, `wallet.db.test.js`, `paymentRoutesHardening.db.test.js`, `backend/test/integration/internalJobs.test.js`.

