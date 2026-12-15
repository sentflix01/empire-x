# 01 — Project understanding

> Audit date 2026-12-09 · commit `e8bb684` (branch `claude/wonderful-carson-woxo7f`, same as `main` at audit time) · read-only.
> Section 0 of the audit prompt was left blank, so the context below is **inferred from the code** and the repo's own decision log. Conflicts with the prompt's example context are listed in §6.

## 1. What this app is and how it works today

**Nodbusiness** (repository `empire-x`) is a web platform for small and local merchants in Ethiopia. A merchant creates a **business** and one or more public **showrooms** (storefront pages), lists **products** or **rooms** (for bookings), and receives **direct orders** from buyers, including guests who order through a private link. The buyer **pays the seller directly** (cash on delivery or an off-platform transfer) and reports the payment; the seller confirms it. The platform **never holds customer funds**. That was decided on 2026-10-16 (`project-brain/DECISIONS.md:45-57`), and the old platform checkout, wallet and commission routes now answer `410 Gone` (`backend/middleware/platformCollectionRetired.ts`).

Nodbusiness earns money from **business subscriptions**: prepaid ETB plans through **Chapa** (live) and USD plans through **Stripe** (behind a feature flag) (`backend/lib/subscriptionPlans.ts`, `backend/routes/subscriptionsEtb.ts`, `backend/routes/subscriptions.ts`). A business that stops paying is deleted after a grace period (`backend/lib/businessDeletion.ts`).

Around the commerce core sits a **social layer**:
- personal profiles, follows and friends;
- a feed with posts, stories, polls, hashtags and bookmarks;
- direct and group **messaging** in real time over Socket.IO;
- notifications by web push and Telegram;
- search and people suggestions;
- a map of nearby businesses and people;
- an **AI assistant and page guide** (OpenAI, Gemini or Anthropic).

Admins get moderation, identity verification, feature flags and a DevOps console. A separate **Demo** environment lets visitors try the app against an isolated database (`backend/db/pool.ts`, `backend/middleware/demoEnvironment.ts`).

**Stage:** live in production (Vercel + Render + Supabase), with a 2026-11-11 internal re-audit verdict of **"GO WITH CONDITIONS"** (`note/2026-11-05-international-audit/REAUDIT-2026-11-11.md`). Several of those conditions are still open (see `00-EXECUTIVE-SUMMARY.md`).

**Team:** the commit history and docs point to a **solo founder/developer** working with AI coding assistants. Examples are `.claude/`, `.kiro/`, `.agents/`, `AGENTS.md`, and the people docs, which call the org chart a template (`docs/people/`). The strategy docs' "3 engineers, 1 designer" claim is not supported (NB-029).

**Category:** a **marketplace / storefront platform with a social network and messaging layer**. The root `package.json` calls it a "Global Superapp", but the code has no mini-app or wallet platform, so "super-app" is an aspiration, not the current category.

## 2. Inferred section-0 context

| Field | Value (inferred) | Evidence |
|---|---|---|
| App name | Nodbusiness | `package.json`, `README.md` |
| Category | Marketplace / merchant storefront + ordering, with social feed and messaging | Domain map below |
| Stage | Live with users, conditional launch | `REAUDIT-2026-11-11.md`; production hosts in `render.yaml`, `deploy.yml` |
| Markets & languages | Ethiopia first; English and Amharic (`am`), with French and Swahili locale files started; ETB and USD | `frontend-next/locales/{en,am,fr,sw}.json`, `language/README.md`, `lib/money.ts` |
| Team size | Solo developer + AI assistants (NEEDS VERIFICATION with the owner) | See §1 |
| Platforms | Responsive web app / PWA (Next.js). No native mobile app; no public third-party API (business API keys exist but do nothing, NB-034) | `frontend-next/`, `docs/architecture/MOBILE_STRATEGY.md` |

## 3. Tech stack

| Layer | Technology | Evidence |
|---|---|---|
| Frontend | Next.js 16.4, React 19.3, TypeScript, Tailwind CSS, Radix UI / shadcn, i18next, TanStack Query (installed, barely used, NB-090), Leaflet maps (vendored), Sentry | `frontend-next/package.json` |
| Backend | Node.js ≥ 22.12, Express 5.3, TypeScript (`strict: true`), Socket.IO 4.8, `pg` 8.23, Pino, Zod-style validators, BullMQ (off by default) | `backend/package.json`, `backend/tsconfig.json` |
| Database | PostgreSQL on Supabase (Real) plus an optional separate Demo database; 95 numbered migrations with a checksum ledger | `backend/db/`, `backend/db/migrate-all.js:87-123` |
| Cache / rate limits | Upstash Redis (optional; falls back to in-memory) | `backend/lib/redis.ts`, `backend/lib/rateLimitStore.ts` |
| File storage | Supabase Storage (primary, ADR-017 to be confirmed), Cloudflare R2 (backups / optional), private bucket for identity documents | `backend/lib/storedFiles.ts`, `backend/lib/privateFiles.ts` |
| Payments | Chapa (ETB subscriptions, live), Stripe (USD subscriptions, flag) | `backend/lib/chapaClient.ts`, `backend/lib/stripeClient.ts` |
| Messaging out | Resend / SMTP email, web push (VAPID), Telegram Bot API | `backend/utils/mailer.ts`, `backend/lib/webPush.ts`, `backend/routes/telegram.ts` |
| AI | OpenAI, Gemini, Anthropic (fallback chain); Cloudflare Workers AI text classifier "Clef" (optional) | `backend/lib/ai.ts`, `backend/lib/clef.ts` |
| Hosting | Vercel (frontend, same-origin `/api` rewrite), Render (backend, Docker, **free plan**), Supabase (**free**) | `frontend-next/next.config.ts:22-24`, `render.yaml:41` |
| CI/CD | GitHub Actions: `ci.yml` (typecheck, migrations + DB tests, Jest, lint, tsc, build, Vitest, Playwright, gitleaks, npm audit), `deploy.yml` (gated on green CI), scheduled jobs every 15 min, docs-sync, keepalive | `.github/workflows/` |
| Tests | Jest 125 suites / 1,007 tests; 61 real-Postgres suites; Vitest 144 files / 972 tests; 25 Playwright specs | Run during this audit; `04-APP-AUDIT.md` |

## 4. Architecture (as built)

```mermaid
flowchart LR
  subgraph Client["Browser / installed PWA"]
    UI["Next.js 16 app<br/>(React 19, i18next)"]
  end
  subgraph Vercel["Vercel (Hobby plan)"]
    NX["Next.js server<br/>CSP nonce proxy, SSR"]
    RW["/api/* rewrite<br/>(same-origin REST)"]
  end
  subgraph Render["Render (free plan, 1 instance, sleeps)"]
    API["Express 5 API<br/>56 route modules, ~400 endpoints"]
    WS["Socket.IO<br/>chat, presence, live location"]
    JOBS["In-process timers (7)<br/>+ /api/internal jobs"]
  end
  subgraph Data["Data"]
    PGR[("Supabase Postgres<br/>Real")]
    PGD[("Postgres<br/>Demo (isolated)")]
    RED[("Upstash Redis<br/>(optional)")]
    STO[("Supabase Storage<br/>public + private buckets")]
    R2[("Cloudflare R2<br/>DB backups")]
  end
  subgraph Ext["Third parties"]
    CHAPA["Chapa (ETB)"]
    STRIPE["Stripe (USD)"]
    MAIL["Resend / SMTP"]
    TG["Telegram Bot API"]
    AI["OpenAI / Gemini / Anthropic"]
    CF["Cloudflare Workers AI<br/>(Clef classifier)"]
    SEN["Sentry"]
    GH["GitHub Actions<br/>cron every 15 min"]
  end
  UI --> NX
  UI -->|REST| RW --> API
  UI -->|WebSocket, direct| WS
  API --> PGR & PGD & RED & STO
  JOBS --> PGR
  JOBS -->|daily dump| R2
  API --> CHAPA & STRIPE & MAIL & TG & AI & CF & SEN
  CHAPA -->|webhook| API
  STRIPE -->|webhook| API
  GH -->|POST /api/internal/jobs| API
  NX --> SEN
```

*In words:* the browser loads the Next.js app from Vercel. REST calls go to the same origin and are rewritten by Vercel to the Express API on Render. Socket.IO connects straight to Render. The API reads and writes Supabase Postgres, choosing the Real or Demo database per request, plus Redis for cache and rate limits and Supabase Storage for files. Chapa and Stripe call back by webhook. Because the free Render instance sleeps, GitHub Actions wakes it every 15 minutes to run scheduled jobs. The diagram reflects the code. `docs/architecture/C4.md` omits the rewrite and the Demo database (NB-100, NB-023).

## 5. Domains and their state

States: **done** (works end to end, with tests), **partial** (works but with a material gap), **stub** (UI or API exists, does nothing useful), **missing** (not built), **retired** (deliberately switched off).

The largest route files by line count are listed below; lines are long, so byte sizes are given too.

| Route file | Lines | Size |
|---|---|---|
| `auth.ts` | 1,415 | 62 KB |
| `messages.ts` | 1,407 | 82 KB |
| `orders.ts` | 813 | 55 KB |
| `products.ts` | 720 | 41 KB |
| `directOrders.ts` | 696 | 45 KB |
| `posts.ts` | 586 | 37 KB |
| `subscriptions.ts` | 501 | — |
| `devops.ts` | 459 | — |
| `showrooms.ts` | 431 | — |
| `businesses.ts` | 426 | — |

The largest frontend files are:

| Frontend file | Lines |
|---|---|
| `views/DevOps.tsx` | 1,733 |
| `components/feed/PostCard.tsx` | 1,388 |
| `views/ShowroomCreate.tsx` | 1,365 |
| `components/layout/AppLayout.tsx` | 1,313 |
| `components/PageGuide.tsx` | 1,238 |
| `components/showroom/SectionRenderer.tsx` | 1,169 |

Mount paths below come from `backend/index.ts:347-405`. Main tables were taken from the SQL in each file.

| Domain | Entry points (file → mount) | Main tables | Services / jobs | 3rd-party | Frontend pages | State | Evidence |
|---|---|---|---|---|---|---|---|
| Identity / auth | `auth.ts`→`/api/auth`, `mfa.ts`→`/api/auth/mfa`, `verification.ts`→`/api/verification` | users, demo_sessions, verification_requests | `lib/authSecurityStore.ts`, `adminMfa.ts`, `totp.ts`, `passwordPolicy.ts`; job `auth-state-cleanup` | Google OAuth, Resend/SMTP | `(auth)/login, register, forgot-password, reset-password, onboarding, auth/google/callback`, `choose-account` | done | Per-route rate limits at `index.ts:257-268`; refresh-cookie origin guard at `index.ts:244`. |
| Profiles | `profiles.ts`→`/api/profiles`, `profilePartnerships.ts`→`/api/profile-partnerships` | user_profiles, profile_partnerships, profile_owner_commissions/payouts | `lib/personProfile.ts` | — | `profile`, `profile/[id]`, `profile/edit`, `p/[username]` | done | — |
| Social graph / friends | `friends.ts`→`/api/friends`, `social.ts`→`/api/social` | follows, blocks, user_mutes, user_restricts | `lib/socialGraph.ts` | — | `friends` | done | — |
| Feed / posts / stories / hashtags / trending / polls | `posts.ts`→`/api/posts`, `feed.ts`→`/api/feed`, `stories.ts`, `hashtags.ts`, `trending.ts`, `polls.ts`, `saves.ts` | posts, comments, likes, stories, story_views, hashtags, post_hashtags, poll_votes, saves | `db/cleanupStories.ts` (timer + job), Redis `cached()` | — | `feed`, `explore`, `hashtag/[name]`, `bookmarks`; `views/Stories.tsx` | done (scaling issues) | Unbounded feed sort at `posts.ts:82-93`; 300-row cap at `feed.ts:34`. |
| Messaging / chat / groups / channels | `messages.ts`→`/api/messages`, `socket.ts` | conversations, conversation_participants, messages, message_reactions, saved_messages, business_quick_replies | `lib/messaging.ts`, `lib/clef.ts` (content check); Socket.IO | — | `messages`, `messages/[id]`, `messages/[id]/members` | DMs + groups **done**; channels **missing** | Only `'dm'`/`'group'` literals in `messages.ts`; no channel type or route. |
| Notifications / push | `notifications.ts`→`/api/notifications`, `push.ts`→`/api/push`, `telegram.ts` | notifications, push_subscriptions | `lib/webPush.ts`, socket `emitNotification` | Web Push (VAPID), Telegram | `notifications` | done | No retention job for notifications. |
| Search | `search.ts`→`/api/search` | user_profiles, products, posts, showrooms, businesses | FTS with ILIKE fallback | — | `search` | done (showroom and business search unindexed) | `search.ts:127-142` |
| Suggestions / matching | `suggestions.ts`→`/api/suggestions` | follows, dismissed_suggestions | `lib/suggestionScore.ts` | — | component `PeopleYouMayKnow.tsx` | done | — |
| Businesses / showrooms / catalog / products / variants | `businesses.ts`, `showrooms.ts`, `products.ts`, `variants.ts`, `businessRooms.ts`→`/api/businesses/:businessId/rooms`, `rooms.ts`, `wishlists.ts`→`/api/wishlists` + `/api/price-alerts`, `sharePreview.ts` | businesses, showrooms, products, product_variants, room_types, room_blocks, wishlists, price_alerts | `lib/showroomDoctor.ts`, `showroomInput.ts`, `productLookup.ts`, `barcode.ts`; job `business-deletions`; digests timer | Open product DBs (`lib/productLookup.ts`) | `businesses`, `business/create, edit, inventory, rooms`, `showroom/create, samples, templates`, `showrooms`, `showroom/[slug]`, `showrooms/[id]`, `products/[id], create, edit, scan`, `marketplace`, `scorecard` | done; variants **partial** | `variants.ts` is 82 lines; check frontend use. |
| Cart / checkout / orders / directOrders / returns / delivery | `cart.ts`, `orders.ts`→`/api/orders`, `directOrders.ts`→`/api/direct-orders`, `returns.ts`, `delivery.ts` | cart_items, orders, order_inventory_reservations, return_requests, delivery_updates | `services/orderInventory.ts`; `lib/directOrderExpiry.ts` (timer + job) | Resend (emails) | `cart`, `orders`, `orders/success, cancel`, `order/[token]` | direct/COD **done**; platform checkout **retired (410)**; delivery **partial** | `orders.ts:336,684` retired; `delivery.ts` is 85 lines (status updates only). |
| Payments / subscriptions / wallet / commission / coupons / referral | `subscriptionsEtb.ts` + `subscriptions.ts`→`/api/subscriptions`, `wallet.ts`, `commission.ts`, `coupons.ts`, `referral.ts` | subscription_payments, business_subscriptions, webhook_events, wallets, wallet_transactions, commissions, coupons, point_transactions | `lib/subscriptionPayments.ts`, `subscriptionBilling.ts`, `chapaClient.ts`, `stripeClient.ts`; job `subscription-lifecycle` | Chapa (ETB, live), Stripe (USD, behind a flag) | `business/subscription`, `…/return`, `…/receipt/[id]`, `wallet`, `coupons`, `referral` | Chapa subs **done**; Stripe **partial (flagged)**; wallet **retired** except withdraw; coupons **orphaned**; commission **read-only** | `wallet.ts:23` walletRetired; `grep -c coupon directOrders.ts` returns 0. |
| Reviews | `reviews.ts`→`/api/reviews`, `businessReviews.ts`→`/api/businesses/:businessId/reviews` | reviews, business_reviews | — | — | in product and showroom views | done | Verified-customer reviews are mentioned in `feed.ts:20`. |
| Moderation / trust & safety | `moderation.ts`→`/api/moderation` (3 endpoints) | reports, blocks | `lib/clef.ts` content classifier | AI provider (clef) | `admin` | **partial** | Report, list and resolve only. No audit log, no appeal flow, no queue SLAs. |
| Admin / devops | `admin.ts`→`/api/admin`, `devops.ts`→`/api/devops`, `flags.ts`→`/api/flags`, `internalJobs.ts`→`/api/internal` | users, reports, devops_items, error_events, telemetry_events, business_deletion_requests | `lib/alerts.ts`, `scorecard.ts`, `featureFlags.ts`, `errorCollector.ts` | Telegram (SEV1 page) | `admin`, `admin/devops` | done (alerts pull-only) | `devops.ts:254` |
| AI assistant / copilot | `ai.ts`→`/api/ai` | — (stateless) | `lib/ai.ts`, `copilot.ts`, `aiGuidePrompt.ts`, `aiWorkspaceContext.ts` | OpenAI, Gemini, Anthropic | `components/AiAssistant.tsx`, `PageGuide.tsx` | done | 503 + code when off; fallback provider. |
| Maps / locations | `maps.ts`→`/api/maps`, `locations.ts`→`/api/locations` | live_locations, businesses (lat/lon) | `lib/locationPrivacy.ts` | Leaflet tiles (vendored) | `nearby`, `components/map/HomeMapTab.tsx` | done (no geo index) | No GiST/earthdistance index in `db/`. |
| Telegram | `telegram.ts`→`/api/telegram` | users.telegram_chat_id | `notifyUser()` used by orders and devops | Telegram Bot API (fetch, no timeout) | settings | **partial** | The user supplies `chat_id` (`telegram.ts:44`); there is no bot `/start` linking webhook (prior TD-027). |
| External API (API keys, webhooks, external sources) | `businessApiKeys.ts`→`/api/business-api-keys`, `businessWebhooks.ts`→`/api/business-webhooks`, `externalSources.ts`→`/api/showrooms/:showroomId/external-sources`, `proxy.ts`→`/api/proxy` | business_api_keys, business_webhooks, external_data_sources, field_mappings, external_health_records | `services/proxyGateway.ts` (in-memory circuit breaker), `ssrfValidator.ts`, `credentialEncryption.ts`; `lib/queue.ts` deliverWebhook | Merchant APIs | business settings | API keys **stub**; webhooks **partial (never dispatched)**; external sources **done** | `businessApiKeys.ts:131-136`; `businessWebhooks.ts:28` |
| Analytics / telemetry | `devops.ts /telemetry`, `saves.ts` seller saves, `showrooms.ts` view events | telemetry_events, error_events | `lib/telemetry.ts` (`recordEvent`, 10 call sites) | Sentry (both apps) | `analytics` (`views/BusinessAnalytics.tsx`) | **partial** | No retention; no product-analytics funnel. |

### Summary by state

| State | Domains |
|---|---|
| Done | Identity/auth (incl. MFA), profiles, social graph, feed/posts/stories (with scaling issues), DMs and groups, notifications/push, search, suggestions, businesses/showrooms/products, direct/COD orders, ETB subscriptions, reviews, admin/devops, AI assistant, maps |
| Partial | Moderation / trust & safety (NB-008, NB-010), delivery tracking, Telegram linking, analytics, business webhooks (never sent, NB-003), external data sources |
| Stub | Business API keys (NB-034) |
| Missing | Channels (broadcast), appeals, age gate, media safety scanning, product-analytics funnel |
| Retired | Platform checkout, wallet, commission, coupons on platform orders (410, by decision 2026-10-16) |

## 6. Conflicts between stated context and code

| # | Stated (where) | Code / evidence shows | Impact |
|---|---|---|---|
| 1 | Audit prompt §0 example: "Pakistan, Middle East; English, Urdu, Arabic" and Pakistan's PECA | Ethiopia first; English + Amharic (+ fr, sw started); ETB; no RTL language (`frontend-next/locales/`) | The audit uses **Ethiopia's Personal Data Protection Proclamation No. 1321/2024** (number still to be confirmed by counsel, NB-030) and Computer Crime Proclamation 958/2016, **not** PECA. RTL is rated **Later**, not Now. |
| 2 | Root `package.json`: "Global Superapp" | No mini-app platform, no wallet, no cross-service identity for third parties; platform never holds funds | Treated as a marketplace + social app. Super-app practices are N/A until a decision changes that. |
| 3 | `README.md:5`: "Production-ready. 75+ features built" (Sept 2026) | Re-audit verdict "GO WITH CONDITIONS"; production on free tiers; several Highs open | README status line should be dated and qualified (NB-174). |
| 4 | Investor/strategy docs: team of 3 engineers + 1 designer; $25K MRR from 500 businesses | Solo developer; plan prices USD 1/5/10 or ETB equivalents (`lib/subscriptionPlans.ts`) | Investor-facing numbers are not credible (NB-028, NB-029). |
| 5 | Plans sell "API access" and "webhooks" (`backend/lib/subscriptionPlans.ts:26-37`) | API keys grant nothing; webhooks are never sent | Paid features that do not work (NB-003, NB-034). |
| 6 | Docs say Render auto-deploys and `main` is protected | `render.yaml:34` `autoDeployTrigger: 'off'`; GitHub API: `main` `protected: false` | Ops docs mislead during incidents (NB-018, NB-002). |
| 7 | `folder/README.md` presents an AWS/Aurora/Cognito plan (~$40k/month) as "the plan" | Production is Vercel + Render + Supabase on free tiers; ADRs say otherwise | Needs an owner label: proposal vs adopted (NB-148). |
