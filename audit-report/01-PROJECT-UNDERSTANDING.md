# 01 — Project understanding

Audit date 2026-12-06, commit `cdcab33` on `main`. Read-only audit. Section 0 of the audit brief (project context) was left blank, so this context is inferred from the code and docs, and every claim below points at the file it came from.

## What the app is

**Nodbusiness** is a social-commerce platform for small businesses, Ethiopia first. Businesses build a public **showroom** (no-code site), list products, post to a **social feed** and **stories**, chat with buyers, appear on a **nearby map**, collect **reviews**, and take **direct orders**: the buyer pays the seller directly (bank transfer or mobile money) and uploads a receipt; the seller confirms. The platform never holds order money.

- **Business model (since 2026-10-16):** 0% commission. Platform checkout, wallet top-up and commission routes are retired and answer 410 `PLATFORM_COLLECTION_RETIRED` (`backend/middleware/platformCollectionRetired.ts:12-16`). Revenue is business plans only: Normal / Premium / Pro at ETB 100 / 500 / 1,000 per month or USD 1 / 5 / 10, billed through Chapa (ETB) and Stripe (USD); Enterprise is custom (`backend/lib/subscriptionPlans.ts`). Publishing a showroom requires a paid plan (`backend/lib/businessSubscriptionPolicy.ts:71-75`).
- **Stage:** live demo on free tiers (Render free, Vercel Hobby, Supabase free, Upstash Redis), no paying customers, one founder. Languages: English, Amharic, French, Swahili (`frontend-next/locales/`, workbooks in `language/*.xlsx`).

## Tech stack

| Layer | Technology | Evidence |
|---|---|---|
| Frontend | Next.js 16 App Router, React, TypeScript, Tailwind, **Zustand** (client state) + TanStack React Query (server state), i18next | `frontend-next/package.json` (`zustand ^5.1.0` at line 96; no Redux package), `frontend-next/store/index.ts` |
| Backend | Node 22, Express, TypeScript, raw SQL via `pg` | `backend/package.json` (`engines.node >=22.12`), `backend/index.ts` |
| Database | PostgreSQL (Supabase in production), 97 tables, 93 `migrate*.js` files run in order by `db/migrate-all.js` with a ledger and advisory lock | `backend/db/`, `docs/architecture/ERD.md` |
| Cache / queues / realtime | Redis optional (ioredis; BullMQ queues; Socket.IO Redis adapter; shared rate-limit store); Socket.IO chat | `backend/lib/redis.ts`, `backend/lib/queue.ts`, `backend/socket.ts` |
| Payments | Stripe (USD plans), Chapa (ETB plans); direct seller payment for orders | `backend/routes/subscriptions.ts`, `subscriptionsEtb.ts`, `directOrders.ts` |
| Storage | Supabase Storage or Cloudflare R2 (public uploads, private receipts and ID documents) | `backend/middleware/upload.ts`, `backend/lib/privateReceipts.ts` |
| AI | OpenAI / Gemini / Anthropic with fallback; Cloudflare Workers AI content classifier | `backend/lib/ai.ts`, `backend/routes/posts.ts:170` |
| Observability | pino logs with redaction, Sentry, in-app DevOps console and telemetry | `backend/lib/logger.ts`, `backend/lib/sentry.ts`, `backend/routes/devops.ts` |
| Hosting / CI | Render (backend Docker), Vercel (frontend), Supabase; 7 GitHub Actions workflows (ci, deploy, docs-sync, e2e-messaging, scheduled-jobs every 15 min, supabase-keepalive, db-migrate-to-supabase) | `render.yaml`, `.github/workflows/` |

**Size:** about 26.1k lines of backend source and 63.5k of frontend source (1,125 tracked source files), 56 route modules with 392 API operations, 186 backend test files, 135 frontend unit test files, 25 Playwright specs.

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    B[Browser / PWA<br/>Next.js 16 on Vercel]
  end
  subgraph Render["Render (Docker, Node 22)"]
    API[Express API<br/>56 route modules]
    WS[Socket.IO chat<br/>+ presence]
    JOBS[In-process timers<br/>+ /api/internal/jobs]
  end
  subgraph Data
    PG[(Supabase Postgres<br/>97 tables)]
    RD[(Upstash Redis<br/>optional: cache, rate limits,<br/>BullMQ, socket adapter)]
    ST[(Supabase Storage / R2<br/>public uploads,<br/>private receipts & IDs)]
  end
  subgraph External
    STRIPE[Stripe<br/>USD plans]
    CHAPA[Chapa<br/>ETB plans]
    AI[LLM providers<br/>+ Cloudflare classifier]
    MAIL[Resend / SMTP]
    SENTRY[Sentry]
    OWNER[Business-owner APIs<br/>via SSRF-guarded proxy]
  end
  GH[GitHub Actions<br/>CI, deploy, scheduled jobs] -->|"deploy tested SHA, migrate"| API
  GH -->|"every 15 min, JOBS_SECRET"| JOBS
  B -->|"HTTPS, JWT in memory, refresh cookie"| API
  B <-->|WebSocket| WS
  API --> PG
  API --> RD
  WS --> RD
  API --> ST
  API -->|"checkout + webhooks"| STRIPE
  API -->|"checkout + webhooks + verify"| CHAPA
  API --> AI
  API --> MAIL
  API --> SENTRY
  API --> OWNER
  B -.->|"buyer pays seller directly (bank or mobile money), uploads receipt"| API
```

Order money never touches the platform: the dotted line is the only payment path for orders. Stripe and Chapa are used only for business-plan billing.

## Domains and status

Status legend: **done** = built and wired end to end; **partial** = built with known gaps (see register IDs); **stub** = schema or API exists but no working user flow; **retired** = intentionally answers 410.

### Identity, social, messaging, trust & safety

| Domain | Entry points (method + path) | Tables (migration) | Services / jobs | Integrations | Status |
|---|---|---|---|---|---|
| Identity & auth | POST /api/auth/register, /verify-otp, /resend-otp, /login, /login-code, /login-code/verify, /mfa/verify, /google, /forgot-password, /reset-password, /refresh, /logout, /logout-all, /demo, /demo/exit, /demo/reset; GET /api/auth/me; PUT /update-name, /change-password; 410 stubs POST /workspace, /onboarding-mode (backend/routes/auth.ts:240-1394) | users, auth_security_state (lib/authSecurityStore.ts), demo_sessions | middleware/auth.ts (requireAuth/optionalAuth/requireAdmin, 2-layer user cache), lib/passwordPolicy.ts, utils/mailer | Google Identity (google-auth-library), Resend/SMTP, Redis (optional) | done |
| MFA | GET /api/auth/mfa/status; POST /setup, /enable, /disable, /recovery-codes (backend/routes/mfa.ts:47-146) | user_mfa (db/migrate86.js:15) | lib/mfa.ts, lib/totp.ts, lib/adminMfa.ts | none | done |
| Sessions | refresh cookie path /api/auth (auth.ts:146-157); socket handshake (socket.ts:261-288) | auth_security_state | revocation in Postgres + Redis | Redis | partial (no refresh reuse detection; socket revocation fail-open without Redis) |
| Profiles & privacy | GET /api/profiles, /me, /by-user/:userId, /:id, /me/follows, /follows; POST /, /follow/:targetUserId; PUT /me/upsert, /:id; PATCH /me/ticker (routes/profiles.ts:157-345); GET/PUT /api/social/privacy (social.ts:147-179) | user_profiles, follows | lib/contactPrivacy.ts, utils/crud.ts | Redis list cache | partial (privacy settings not applied to profile reads) |
| Social graph | GET /api/social/relationship/:userId, /people; PUT/DELETE /mute, /restrict, /block (social.ts:35-137); POST/DELETE/GET /api/messages/block/:targetId (messages.ts:885-901); GET /api/friends/mutual (friends.ts:9); GET /api/suggestions, POST /dismiss/:id | follows, blocks (migrate2), user_mutes, user_restricts, post_hidden, comment_reactions (migrate67), dismissed_suggestions (migrate12) | lib/socialGraph.ts | none | done (duplicated block logic) |
| Feed / posts / comments / likes | GET/POST /api/posts, GET/PUT/DELETE /:id, like, reaction(s), hide, settings, comments CRUD + reactions (posts.ts:63-577); GET /api/feed/businesses (feed.ts:49); GET /api/hashtags/trending, /:name, /:name/posts; POST /api/polls/:postId/vote; GET /api/trending; /api/saves | posts, comments, likes, hashtags, post_hashtags, poll_votes, saves | cacheMiddleware posts:list; Clef classifier | Cloudflare Workers AI (Clef) | partial (visibility leaks in hashtag/search) |
| Stories | GET /api/stories, /user/:userId; POST /, /:id/view, /:id/reactions, /:id/comments; GET /:id/comments; DELETE /:id (stories.ts:51-149) | stories, story_views, story_reactions, story_comments | db/cleanupStories.ts (startStoriesCleanup in index.ts:431; internal job routes/internalJobs.ts:19) | feature flag `stories` | partial |
| Messaging / chat | ~45 routes under /api/messages (messages.ts:209-1405): conversations, read/delivered, mute/archive/accept, find-or-create, business chats, quick replies, groups/channels & members, messages CRUD, forward, inquiry, reactions, search, pins, saved, share-product, presence | conversations, conversation_participants (migrate31), messages, message_hidden (migrate69), message_reactions (migrate70), pinned_messages, saved_messages (migrate72), business_quick_replies | lib/messaging.ts; socket.ts (join/leave/typing, presence fan-out, emitters) | Socket.IO, optional Redis adapter, web-push, Clef | done (some gaps) |
| Notifications / push | GET/POST /api/notifications, GET /unread-count, PUT /read-all, POST /mark-read, PUT /:id/read, DELETE /:id; GET /api/push/vapid-public-key, POST /subscribe, DELETE /unsubscribe | notifications, push_subscriptions | sendPushToUser (push.ts:27), BullMQ notifications worker (lib/queue.ts:441) | web-push (VAPID) | done |
| Search / discover / maps | GET /api/search (search.ts:51); GET /api/maps/nearby, /nearby/product-search (maps.ts:39,119); GET/POST /api/locations/:businessId, /update (locations.ts:33,106) | user_profiles, posts, products, showrooms, businesses, live_locations (migrate37) | lib/locationPrivacy.ts | Socket.IO tracking room | partial (exact-distance oracle; maps picks arbitrary rows) |
| Trust & safety | POST /api/moderation/report; GET/PUT /reports(/:id) (moderation.ts:8-54); GET/PUT /api/admin/reports, POST /users/:id/ban or /unban, PUT role, DELETE user, DELETE posts/products (admin.ts:86-297); verification (verification.ts:62-222) | reports (migrate2.js:69), verification_requests, audit_logs | Clef auto-flag (posts.ts:170, messages.ts:74) | Cloudflare | partial / stub-like queue (no target view, no takedown action) |
| Account deletion & export | GET /api/auth/me/export, DELETE /api/auth/me (auth.ts:1049-1114) | most user tables | lib/accountData.ts, lib/storedFiles.ts | storage providers | partial (tables missing) |
| Uploads / media | POST /api/upload, /api/upload/multiple (upload.ts:74,121); POST /api/verification/documents (private); /uploads static (index.ts:287) | none | middleware/upload.ts, lib/privateFiles.ts | Supabase Storage, Cloudflare R2, local disk | done (no EXIF strip, all public) |

### Commerce, billing, platform operations

| Domain | Entry points (method + path) | Tables (backend/db/migrate*.js) | Services / jobs | Integrations | Status |
|---|---|---|---|---|---|
| Businesses | GET/POST `/api/businesses`, GET/PUT/DELETE `/api/businesses/:id`, CRUD `/api/businesses/:id/payment-accounts[/:accountId]`, GET `/:id/checkout-info` | businesses, business_payment_accounts, business_creation_blocks | lib/businessSubscriptionPolicy.ts, lib/productBusiness.ts | none | done (but mass-assignment, see F-03) |
| Showrooms / builder | GET/POST `/api/showrooms`, GET `/slug/:slug`, PUT/DELETE `/:id`, PATCH `/:id/spotlight`, POST/GET `/:id/newsletter`, GET `/:id/doctor`, POST `/:id/recheck/:sectionKey`, GET `/sitemap-data` | showrooms, showroom_draft_notices, showroom_newsletter_signups | lib/showroomInput.ts, lib/showroomDoctor.ts, scripts/showroom-digests.js, lifecycle draft expiry | Supabase/R2 storage | done |
| External data binding | CRUD `/api/showrooms/:showroomId/external-sources`, GET `/health`; public GET `/api/proxy/:showroomId/:sectionKey` | external_data_sources, field_mappings, external_health_records | services/proxyGateway.ts, ssrfValidator.ts, credentialEncryption.ts, rateLimiter.ts | Owner's HTTPS APIs, Redis cache | done (needs Redis to work well) |
| Products / catalog | GET `/api/products`, `/mine`, `/:id`, `/lookup/:code`, POST `/`, `/import-image`, `/scan-batch`, `/bulk-import`, PUT/DELETE `/:id` | products, barcode_lookups | lib/productLookup.ts, lib/barcode.ts | barcode lookup APIs | done |
| Variants | GET/POST `/api/variants/product/:productId`, PUT/DELETE `/api/variants/:id` | product_variants | none | none | stub (no UI, not used by orders) |
| Inventory | via orders | order_inventory_reservations, products.stock | services/orderInventory.ts | none | done |
| Wishlists / price alerts | `/api/wishlists` GET/POST/DELETE, `/check/:productId`, `/price-alerts` GET/POST/DELETE (also mounted at `/api/price-alerts`) | wishlists, price_alerts | trigger inside PUT `/api/products/:id` | push, socket | done |
| Cart | GET `/api/cart`, POST `/add`, PUT/DELETE `/:itemId`, DELETE `/` | cart_items | none | none | partial (per-item buy only) |
| Direct orders (active sales flow) | GET `/api/direct-orders/checkout-info`, POST `/`, `/requests`, `/bookings`, GET `/link/:token`, POST `/link/:token/report-payment`, POST `/:id/report-payment`, `/:id/confirm-payment`, `/:id/reject-payment`, `/:id/set-price`, `/:id/decline-request`, GET `/link/:token/receipt`, `/:id/receipt` | orders, order_inventory_reservations, room_types, room_blocks, notifications | lib/directOrderExpiry.ts (15 min timer), POST `/api/internal/jobs/direct-order-expiry` | Supabase private receipts bucket, email (Resend/SMTP) | done |
| Legacy orders (COD + retired checkout) | GET `/api/orders`, `/session/:sessionId`, `/:id`, POST `/` (COD), PUT `/:id`, POST `/checkout/session` (410), `/checkout/chapa` (410), POST `/webhook` (Stripe), GET `/chapa/verify/:tx_ref`, `/chapa/status/:tx_ref`, `/chapa/sandbox` | orders, webhook_events, commissions, profile_owner_commissions(+_adjustments) | handleStripeEvent | Stripe, Chapa | partial (legacy) |
| Returns | GET `/api/returns`, `/seller`, POST `/`, PUT `/:id`, `/:id/approve`, `/:id/reject` | return_requests | none | none | partial (see F-15) |
| Delivery tracking | GET `/api/delivery/order/:orderId`, POST `/api/delivery` | delivery_updates | none | socket | partial (guest orders break, F-14) |
| Reviews | `/api/reviews` GET, `/product/:productId`, POST, DELETE `/:id`; `/api/businesses/:businessId/reviews` GET, `/mine`, POST, DELETE, PUT `/:reviewId/status` (admin) | reviews, business_reviews (+ businesses.average_rating/review_count) | recalculate() in businessReviews.ts | none | done (ratings forgeable, F-03) |
| Coupons | POST `/api/coupons`, GET `/mine`, POST `/validate`, POST `/use` (410), PATCH `/:id/toggle`, DELETE `/:id` | coupons | none | none | stub (no buyer flow applies a coupon) |
| Referrals | GET `/api/referral/my-code`, POST `/apply` and `/use` | users.referral_code/referred_by, point_transactions | none | none | done |
| Subscriptions ETB (Chapa) | GET `/api/subscriptions/quote`, POST `/checkout`, POST `/webhook/chapa`, GET `/chapa/callback`, GET `/payments`, `/payments/:ref/status`, `/payments/:id/receipt`, `/chapa/sandbox`, POST `/chapa/sandbox/pay` | subscription_payments, business_subscriptions, subscription_receipt_seq | lib/subscriptionPayments.ts, lib/subscriptionBilling.ts, scripts/business-subscription-lifecycle.js | Chapa | done |
| Subscriptions USD (Stripe) | GET `/api/subscriptions/plans`, `/my`, POST `/create`, `/cancel`, `/webhook` | business_subscriptions, webhook_events | handleSubscriptionEvent | Stripe | partial (F-04, F-05) |
| Tier limits | checkTierLimit middleware on webhooks, api keys, bulk import, live location, external sources | business_subscriptions (+ Redis `sub:*`) | middleware/tierLimit.ts, lib/subscriptionPlans.ts | Redis | partial (count limits unenforced, F-09) |
| Lifecycle | in-process timer + POST `/api/internal/jobs/subscription-lifecycle` | business_subscription_notices, business_creation_blocks | scripts/business-subscription-lifecycle.js | email | done (deletes data, F-01) |
| Retired wallet / commission | `/api/wallet` GET `/me`, POST `/topup` `/debit` `/refund` `/topup/chapa` `/topup/stripe` (all 410), POST `/withdraw` (live), GET `/topup/chapa/verify/:tx_ref` (live), `/topup/chapa/sandbox`; `/api/commission/my-commissions`, `/admin/summary` (read-only) | wallets, wallet_transactions, commissions | atomicWalletOp | Stripe, Chapa | retired (410 verified) |
| Business API keys | GET/POST/DELETE `/api/business-api-keys` | business_api_keys | validateApiKey() never called | none | stub (F-06) |
| Business webhooks | GET/POST/PUT/DELETE `/api/business-webhooks` | business_webhooks | lib/queue.ts webhookDelivery worker, never enqueued | BullMQ/Redis | stub (F-06) |
| Admin | `/api/admin/*` (stats, users role/ban/delete, verifications, posts, products, orders, reports, revenue, audit-logs) | users, audit_logs, reports, verification_requests | requireAdmin + admin MFA | none | done (no audit trail, F-12) |
| DevOps console | `/api/devops/*` (items, errors, versions, health-summary, telemetry, copilot, scorecard), public POST `/errors/report`; GET `/metrics` (admin) | devops_items, error_events, telemetry_events, app_settings | lib/errorCollector.ts, lib/alerts.ts, lib/telemetry.ts | AI provider | done |
| AI | GET `/api/ai/status`, POST `/generate`, `/generate-description`, `/chat`, `/chat/stream` | demo_session_ai_usage | lib/ai.ts (OpenAI/Gemini/Anthropic with fallback) | AI providers | done (cost controls weak, F-07) |
| Feature flags | GET `/api/flags`, `/:name`, public GET for 5 named flags, PUT `/:name` (admin) | Redis `ff:*`, env `FF_*` | lib/featureFlags.ts | Redis | done |
| Background jobs | POST `/api/internal/jobs/:name` (7 jobs); in-process: stories cleanup, backups, digests, lifecycle, order expiry; BullMQ: emails, notifications, ai, webhookDelivery, usageRecalc | app_settings, migration_ledger | lib/queue.ts, routes/internalJobs.ts, .github/workflows/scheduled-jobs.yml | Redis (optional), GitHub Actions | partial (F-13) |
| Backups | in-process daily (`startBackupSchedule`), `npm run backup`, `backup:verify` | app_settings keys `last_database_backup`, `database_backup_lock` | scripts/backup-database.js | pg_dump, Cloudflare R2 | done if bucket set |
| Health / metrics | GET `/health`, GET `/metrics` (admin) | none | index.ts | Postgres, Redis | done |
| Logging / Sentry | all requests | none | lib/logger.ts (pino), middleware/httpLogger.ts, lib/redact.ts, lib/sentry.ts | Sentry | done |
| Rate limiting / CORS / headers | global 500/15 min, per-route auth limiters, coupon validate | Redis or memory | lib/rateLimitStore.ts, lib/corsOrigins.ts, helmet | Redis | done |
| Deploy / CI | ci.yml, deploy.yml, scheduled-jobs.yml, supabase-keepalive.yml, docs-sync.yml, e2e-messaging.yml, db-migrate-to-supabase.yml | migration_ledger | backend/Dockerfile, render.yaml | Render, Vercel, Supabase | done |

Not built (tables only, no routes or pages): tasks/gigs, jobs, events, courses (`backend/db/migrate.js:187`, `migrate2.js:120,154,190`). These are listed as deferred in `docs/product/POST_LAUNCH_FEATURES.md` but some strategy docs call them built (F-024).

## Conflicts between docs, stated context and code

| # | What the docs or brief say | What the code shows | Register |
|---|---|---|---|
| 1 | Frontend uses Redux Toolkit (strategy v1.3 README; the audit's own working notes also assumed it) | Zustand + React Query; no Redux dependency | F-026 |
| 2 | README: "Production-ready… full Stripe + Chapa payment integration" | Platform payments retired; Stripe/Chapa bill plans only; free-tier demo | F-020 |
| 3 | Strategy and investor docs: "protected by 4 provisional patents" | `docs/patent/filings/FILING_TRACKER.md`: all NOT FILED | F-002 |
| 4 | Strategy: tasks, jobs, events, courses "✅ Built" | Tables only | F-024 |
| 5 | Terms of Service and plan copy: Pro includes custom domain, white-label, priority support, webhooks, API keys | None of these is wired; webhook delivery is never enqueued and no route accepts an API key | F-012, F-022, F-077 |
| 6 | Investor/GTM: "500 paying businesses → $25K MRR"; "free tier" | Highest public price is USD 10 (max $5K MRR for 500); publishing needs a paid plan | F-028, F-029 |
| 7 | DECISIONS: location shown to about 0.5 km | Output is rounded, but the radius filter uses exact distance with any radius > 0, which allows pinpointing | F-004 |
| 8 | Onboarding: Docker is the "recommended" path | Frontend port mapping is wrong; the page never loads | F-013 |
| 9 | Plan pages: product/showroom count limits | Limits are defined but never enforced | F-065 |
| 10 | Five docs disagree on the GitHub `DATABASE_URL` (pooler 6543 vs direct 5432) | Migrations take a session advisory lock, which is unsafe through the transaction pooler | F-016, F-069 |

No conflict needs a product decision before this report can stand, but #7 (how precise location may be) and #5 (build or withdraw Pro features) are owner decisions; they are flagged, not decided, in `08-ROADMAP.md`.
