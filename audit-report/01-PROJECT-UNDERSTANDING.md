# 01 — Project understanding

Second, independent pass, 2026-12-06, commit `cdcab33` on `main` (unchanged since the first pass). Read-only audit. Section 0 of the audit brief (project context) was left blank, so this context is inferred from the code and docs, and every claim below points at the file it came from.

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

**Size:** about 26.1k lines of backend source and 63.5k of frontend source (1,125 tracked source files), 56 route modules with 392 API operations, 186 backend test files, 141 frontend unit test files, 25 Playwright specs. In the pass-2 live run, 2,397 automated tests passed locally (1,005 backend unit, 444 database, 948 frontend unit).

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

### Identity, auth, admin


| Domain | Entry points (method + path, file:line) | Tables | Services | Integrations | Status |
|---|---|---|---|---|---|
| Registration and email verification | POST /api/auth/register (backend/routes/auth.ts:240), POST /api/auth/verify-otp (auth.ts:335), POST /api/auth/resend-otp (auth.ts:427) | users, auth_security_state | lib/passwordPolicy.ts, lib/authSecurityStore.ts, utils/mailer.ts | Resend / SMTP | done |
| Password sign-in, lockout | POST /api/auth/login (auth.ts:667) | users, auth_security_state | authSecurityStore (lockout, counters) | email (lockout alert) | done (bugs below) |
| Emailed sign-in code | POST /api/auth/login-code (auth.ts:593), POST /api/auth/login-code/verify (auth.ts:621) | users (otp_code shared with registration OTP), auth_security_state | authSecurityStore | email | done |
| Google sign-in | POST /api/auth/google (auth.ts:849) | users | google-auth-library | Google Identity | done |
| Two-factor (TOTP + recovery) | POST /api/auth/mfa/verify (auth.ts:786); GET /status, POST /setup, /enable, /disable, /recovery-codes (backend/routes/mfa.ts:47-132) | user_mfa (migrate86), auth_security_state | lib/mfa.ts, lib/totp.ts, lib/adminMfa.ts, lib/featureFlags.ts | none | done |
| Sessions (JWT access + refresh cookie) | POST /api/auth/refresh (auth.ts:1265), POST /api/auth/logout (auth.ts:1354), POST /api/auth/logout-all (auth.ts:1394); requireAuth/optionalAuth/requireAdmin (backend/middleware/auth.ts:253, 306, 339) | auth_security_state, users | lib/authSecurityStore.ts, lib/redis.ts | Redis (optional) | partial (no reuse detection, race) |
| Password reset / change | POST /api/auth/forgot-password (auth.ts:1117), POST /api/auth/reset-password (auth.ts:1153), PUT /api/auth/change-password (auth.ts:1226), PUT /api/auth/update-name (auth.ts:1204) | users | passwordPolicy, authSecurityStore | email | done |
| Account export and deletion | GET /api/auth/me (auth.ts:1004), GET /api/auth/me/export (auth.ts:1049), DELETE /api/auth/me (auth.ts:1062) | users + 22 export tables, 26 delete tables (backend/lib/accountData.ts:15-68) | lib/accountData.ts, lib/storedFiles.ts | storage providers | done |
| Demo sessions | POST /api/auth/demo, /demo/exit, /demo/reset (auth.ts:464, 533, 553); /workspace, /onboarding-mode (auth.ts:571, 577) | demo_sessions, users (demo DB) | middleware/demoEnvironment.ts | demo DB, demo bucket | done; /workspace and /onboarding-mode retired (410) |
| Admin console | /api/admin/* (backend/routes/admin.ts:25-346): stats, users list, role, delete, ban/unban, verifications, posts, products, orders, reports, revenue, audit-logs | users, user_profiles, posts, products, orders, reports, audit_logs | auth middleware | none | partial (no audit writes) |
| Identity verification (KYC-lite) | POST /api/verification/documents (backend/routes/verification.ts:62), POST /request (:79), GET /status (:127), GET /my-request (:147), GET / admin (:157), GET /:id/documents (:174), PUT /:id/approve (:197), PUT /:id/reject (:212) | verification_requests, user_profiles, users | lib/privateFiles.ts | private Supabase bucket | done |
| Public uploads | POST /api/upload (backend/routes/upload.ts:74), POST /api/upload/multiple (upload.ts:121); static /uploads (backend/index.ts:287) | none | middleware/upload.ts | Supabase / R2 / local disk | done |
| Feature flags | GET /api/flags/* (backend/routes/flags.ts:10-63), PUT /api/flags/:name (flags.ts:65) | none (Redis or env) | lib/featureFlags.ts | Redis | done |
| Real-time auth | Socket.IO handshake middleware (backend/socket.ts:261-288) | users, conversations | verifyAccessToken | Redis adapter (optional) | partial (no Postgres revocation fallback) |
| Platform security config | helmet/CSP, CORS, origin guard, rate limits, trusted client IP (backend/index.ts:195-268), /health (index.ts:318), /metrics (index.ts:408) | none | lib/corsOrigins.ts, lib/trustedClientIp.ts, lib/rateLimitStore.ts, lib/redact.ts, lib/logger.ts, lib/sentry.ts | Render, Vercel | done |
| Frontend auth | in-memory token + nb_auth hint (frontend-next/lib/api/client.ts:22-61), silent refresh (client.ts:164-236), route guard (frontend-next/proxy.ts:26-92), AuthContext (frontend-next/lib/AuthContext.tsx), zustand authSlice (frontend-next/store/authSlice.ts) | none | none | none | done; authSlice is unused (stub) |
| Frontend CSP and headers | frontend-next/lib/csp.ts:142, frontend-next/next.config.ts:254 | none | none | none | done |


### Social, messaging, discovery, trust & safety


| Domain | Entry points (method + path, file:line) | Tables | Services | Integrations | Status |
|---|---|---|---|---|---|
| Posts and reactions | GET/POST /api/posts backend/routes/posts.ts:63,159; GET/PUT/DELETE /api/posts/:id :148,226,260; POST /:id/like :289; PUT/DELETE /:id/reaction :336,366; GET /:id/reactions :376; POST/DELETE /:id/hide :396,403; PUT /:id/settings :412 | posts, likes, post_hidden, post_hashtags, hashtags | lib/socialGraph.ts, lib/clef.ts, middleware/cache.ts | Cloudflare Workers AI (Clef, optional), web push, Socket.IO | Works; visibility enforced here but not in search/hashtags/trending; auto-flag broken |
| Comments | GET/POST /api/posts/:id/comments posts.ts:451,476; PUT/DELETE /:postId/comments/:commentId :546,531; comment reactions :559,577 | comments, comment_reactions, user_restricts | socialGraph.commentRefusal | push, socket | Works; no pagination; no classifier |
| Feed (business) | GET /api/feed/businesses backend/routes/feed.ts:49 | businesses, showrooms, follows, user_profiles | utils/crud listRecords, contactPrivacy, locationPrivacy | none | Works; only newest 300 considered |
| Hashtags | GET /api/hashtags/trending hashtags.ts:48; GET /api/hashtags/:name :68; GET /:name/posts :92 | hashtags, post_hashtags, posts | none | none | Privacy leak (see F1) |
| Trending | GET /api/trending trending.ts:54; GET /api/trending/warm :76 | posts, products, showrooms, user_profiles | lib/redis cached() | Redis | Ignores post visibility and "appear in search" |
| Polls | POST /api/polls/:postId/vote polls.ts:9; GET /:postId/results :44 | poll_votes, posts.poll_options (JSON) | none | none | Lost-update race; no visibility |
| Saves (bookmarks) | GET /api/saves saves.ts:9; POST /toggle :65; GET /my-products :87; GET /check/:targetId :107 | saves | none | none | No visibility check on save |
| Stories | GET /api/stories stories.ts:51; GET /user/:userId :66; POST / :81; POST /:id/view :93; POST /:id/reactions :102; GET/POST /:id/comments :116,124; DELETE /:id :141; cleanup db/cleanupStories.ts:51 | stories, story_views, story_reactions, story_comments | featureFlags (stories), socialGraph.notBlockedSql | none | Ignores "who sees my posts" |
| Social graph | /api/social relationship, mute, restrict, block, people, privacy social.ts:35-179; POST /api/profiles/follow/:targetUserId profiles.ts:345 | blocks, user_mutes, user_restricts, follows, user_profiles | lib/socialGraph.ts | none | Solid; follow has no approval |
| Friends and suggestions | GET /api/friends/mutual friends.ts:9; GET /api/suggestions/people suggestions.ts:10; POST /dismiss/:id :75 | follows, users, user_profiles, dismissed_suggestions | middleware/cache | none | Email leak, no blocks/search opt-out |
| Profiles (visibility) | GET /api/profiles/me, /by-user/:userId, /:id, / profiles.ts:157,165,193,212; PUT /me/upsert :281; PUT /:id :301 | user_profiles, users, businesses | contactPrivacy, businessSubscriptionPolicy | Redis cache | Column allowlist good; no block or searchable checks |
| Search | GET /api/search search.ts:51 | user_profiles, products, showrooms, businesses, posts | locationPrivacy | none | People filtered; posts not filtered |
| Maps and location | GET /api/maps/nearby maps.ts:119; GET /api/maps/nearby/product-search :39; POST /api/locations/update locations.ts:34; GET /api/locations/:businessId :108; socket join_business_tracking socket.ts:352 | user_profiles (lat/lon), businesses, products, live_locations | locationPrivacy | OpenStreetMap tiles (frontend) | Rounding present but radius filter defeats it |
| Messaging | 40+ routes in backend/routes/messages.ts:209-1405 (conversations, messages, edit/delete, presence, block, forward, inquiry, reactions, search, pins, saved, share-product) | conversations, conversation_participants, messages, message_hidden, message_reactions, pinned_messages, saved_messages, business_quick_replies | lib/messaging.ts, socialGraph, clef | Socket.IO, web push, Clef | Mostly well guarded; saved-message IDOR; admin read-all |
| Realtime | socket.ts:261-372 (auth, join_conversation, typing, tracking rooms); emitters :383-517 | conversation_participants, follows, blocks | lib/redis | Socket.IO Redis adapter (opt-in) | Membership checked on join; tracking room open |
| Notifications and push | /api/notifications notifications.ts:12-159; /api/push push.ts:54-81 | notifications, push_subscriptions | sendPushToUser | web-push (VAPID) | Works; push endpoint not restricted |
| Reports and moderation | POST /api/moderation/report moderation.ts:8; GET/PUT /api/moderation/reports :26,42; GET/PUT /api/admin/reports admin.ts:282,291; POST /api/admin/users/:id/ban :135 | reports, users (is_banned) | invalidateUserCache, forceDisconnectUser | none | Report intake only; no review-to-action loop |
| Admin moderation UI | frontend-next/views/Admin.tsx:420,509,830-861 | via API | none | none | Shows type, reason, reporter email; no target |
| Chat UI | frontend-next/components/messaging/MessageBubble.tsx:116-125; components/ui/SafeImage.tsx:50-66 | via API | none | any https image host | Loads sender-chosen image URLs directly |


### Commerce, billing, platform operations


| Domain | Entry points | Tables | Services/jobs | Integrations | Status |
|---|---|---|---|---|---|
| Business profiles | `backend/routes/businesses.ts` (CRUD, payment accounts, checkout-info) | businesses, business_payment_accounts, business_creation_blocks | utils/crud.ts | none | Live. Generic CRUD write is not allowlisted (see findings). |
| Websites (showrooms) | `backend/routes/showrooms.ts` | showrooms, showroom_draft_notices | lib/showroomInput.ts (allowlist), lib/businessSubscriptionPolicy.ts | none | Live. Publishing gated on paid plan and section tier. |
| External data sections | `routes/externalSources.ts`, public `routes/proxy.ts` | external_data_sources, field_mappings, external_health_records | services/proxyGateway.ts, ssrfValidator.ts, credentialEncryption.ts, rateLimiter.ts | owner-supplied HTTPS APIs | Live, Premium gate on create/update only. |
| Catalogue | `routes/products.ts`, `routes/variants.ts` | products, product_variants | services/orderInventory.ts | none | Live. Plan product limits not enforced. Variants not used by orders. |
| Cart / wishlist | `routes/cart.ts`, `routes/wishlists.ts` | cart_items, wishlists, price_alerts | none | none | Live. |
| Direct orders (pay seller) | `routes/directOrders.ts` (/, /requests, /bookings, link token, report/confirm/reject, set-price, receipt) | orders, order_inventory_reservations, room_types | lib/directOrderExpiry.ts, lib/privateReceipts.ts | email, private storage | Live. Core money-free order path. |
| Legacy orders | `routes/orders.ts` (COD create, PUT status, Stripe/Chapa checkout, webhook, Chapa verify) | orders, webhook_events, commissions, profile_owner_commissions | orderInventory | Stripe, Chapa | Checkout retired (410); webhook and verify still live for in-flight payments. |
| Returns / delivery | `routes/returns.ts`, `routes/delivery.ts` | return_requests, delivery_updates | none | none | Live; refunds agreed off-platform. |
| Reviews | `routes/reviews.ts`, `routes/businessReviews.ts` | reviews, business_reviews | none | none | Live; verified-purchase gate. |
| Coupons / referral | `routes/coupons.ts`, `routes/referral.ts` | coupons, point_transactions | none | none | Coupons created and validated but never applied to direct orders. Referral awards points. |
| Subscriptions USD | `routes/subscriptions.ts` (/plans, /my, /create, /cancel, /webhook) | business_subscriptions, webhook_events | lib/subscriptionPlans.ts, stripeClient.ts, middleware/tierLimit.ts | Stripe | Live behind `stripe_payments` flag. |
| Subscriptions ETB | `routes/subscriptionsEtb.ts` (/quote, /checkout, /webhook/chapa, /chapa/callback, /payments, receipts) | subscription_payments, business_subscriptions | lib/subscriptionPayments.ts, subscriptionBilling.ts, chapaClient.ts | Chapa | Live when CHAPA_SECRET_KEY and CHAPA_WEBHOOK_SECRET set. |
| Subscription lifecycle | `scripts/business-subscription-lifecycle.js`, `POST /api/internal/jobs/:name` | business_subscription_notices, businesses, products | in-process timer + GitHub cron | email | Live. Deletes businesses on day 10. |
| Wallet / commission | `routes/wallet.ts`, `routes/commission.ts` | wallets, wallet_transactions, commissions, audit_logs | atomicWalletOp | Stripe/Chapa (legacy) | Top-up/debit/refund retired (410). Withdraw still live. |
| Developer features | `routes/businessApiKeys.ts`, `routes/businessWebhooks.ts` | business_api_keys, business_webhooks | lib/queue.ts | outbound HTTPS | Keys and endpoints can be created; neither is ever used. |
| AI | `routes/ai.ts`, `lib/ai.ts` | none | Redis counters | OpenAI, Gemini, Anthropic | Live behind flags; per-user hourly limit only with Redis. |
| Ops | `routes/devops.ts`, `routes/internalJobs.ts`, `backend/index.ts` /health, `scripts/backup-database.js` | error_events, devops_items, app_settings | BullMQ (optional), backups, keep-alive | Render, Vercel, Supabase, R2, GitHub Actions | Free Render plan; jobs woken by GitHub cron. |


Not built (tables only, no routes or pages): tasks/gigs, jobs, events, courses (`backend/db/migrate.js:187`, `migrate2.js:120,154,190`), although several strategy docs call them built (F-040).

## Conflicts between docs, stated context and code

| # | What the docs say | What the code shows | Register |
|---|---|---|---|
| 1 | "Protected by 4 provisional patents"; "The Four Patented AI Systems" | All patents NOT FILED (`docs/patent/filings/FILING_TRACKER.md`); three of the four systems are not built | F-005, F-006, F-048 |
| 2 | Investor FAQ and projections: USD 29–99 plans, USD 35 ARPU, free tier | Live plans are USD 1 / 5 / 10 (ETB 100 / 500 / 1,000); publishing needs a paid plan | F-007, F-008, F-041, F-042 |
| 3 | Pro plan and Terms of Service: custom domain, white-label, priority support, API keys, webhooks | None is built or wired | F-004, F-023, F-059 |
| 4 | README: "Production-ready… full Stripe + Chapa payment integration" | Platform payments retired; Stripe and Chapa bill plans only; free-tier demo | F-057 |
| 5 | Strategy: tasks, jobs, events, courses "✅ Built"; v1.3 README: Redux | Tables only; the frontend uses Zustand | F-039, F-040 |
| 6 | Terms of Service: 30-day export after termination, termination after 7 days, auto-renewal | Deletion on day 10 without export; ETB plans never auto-renew | F-035 |
| 7 | Decision log: location shown to about 0.5 km | Filters use exact distance with any radius, so a person can be pinpointed | F-022 |
| 8 | Privacy setting "My followers" | Following is instant, so the setting protects nothing | F-017 |
| 9 | ONBOARDING: `npm test` is the smoke test; Docker is the recommended path | `npm test` crashes; Docker frontend port is wrong | F-034, F-051 |
| 10 | API design guideline: roles from `X-User-Role` header | The app ignores that header (only a test uses it); the guideline is wrong, not the app | F-043 |
| 11 | Legal identity: "Business registration pending" | The code can take plan payments; whether that is allowed before registration needs counsel | F-032 |

Owner decisions are listed, not decided, in `08-ROADMAP.md`.
