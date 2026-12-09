# Nodbusiness — Product Roadmap

> Launch roadmap for the local merchant showroom and order workflow. Profile-owner partnership rules are in [PROFILE_OWNER_PARTNERSHIPS.md](PROFILE_OWNER_PARTNERSHIPS.md); deferred feature plans are in [POST_LAUNCH_FEATURES.md](POST_LAUNCH_FEATURES.md).
> Last updated: 2026-12-05
>
> **Status corrections (2026-12-05):** the wallet and Stripe order/top-up payments were
> retired on 2026-10-16 (0% commission, direct orders). Several items below marked open are
> built: product variants (`routes/variants.ts`), returns (`returns.ts`), delivery tracking
> (`delivery.ts`), coupons, referrals, wishlists, 2FA (`mfa.ts`), the backend TypeScript
> migration. Business API keys and webhooks have tables and owner endpoints
> (`businessApiKeys.ts`, `businessWebhooks.ts`) but nothing sends a webhook or accepts a key, so creating
> them is off behind the `business_integrations` flag and plans list them as "coming soon" (2026-12-09).
> Chapa is live for plan billing only. Check UI completeness before announcing any of them.

---

## Guiding Principle

> Ship fast. Measure. Improve. Scale only what works.

---

## Phase 1 — MVP Launch (2026 Q1–Q2)
**Goal: First 1,000 paying users**

### Shipped ✅
- [x] User registration + OTP verification
- [x] Social feed (posts, images, likes, comments)
- [x] Stories (24hr)
- [x] Marketplace (list, buy, sell products)
- [x] Stripe payments (orders + wallet topup) — *retired 2026-10-16; Stripe now bills USD plans only*
- [x] Showroom Studio (27 templates)
- [x] Real-time chat (DM + groups)
- [x] Nearby map (products, businesses)
- [x] Push notifications + in-app notifications
- [x] Wallet (balance, topup, withdraw) — *retired 2026-10-16 (only read and withdraw remain)*
- [x] Basic admin panel
- [x] AI product description generator
- [x] Google OAuth (popup flow — no GIS script, COOP-safe, works in incognito)
- [x] HttpOnly refresh token cookie (TD-001)
- [x] JWT revocation blocklist via Redis (TD-005)
- [x] Silent token refresh on page load — logout loop fixed (September 2026)
- [x] **Personal / Business feed toggle** (September 2026)
  - Independent `homeFeedMode` (feed) and `profileViewMode` (profile) states
  - Personal/Business pills in sidebar under Home tab (feed mode) and Profile tab (profile mode)
  - Pills show only when their parent tab is active (accordion behaviour)
  - Business feed shows live showroom cards; Personal feed shows social posts
- [x] **Port migration** — frontend moved from 3000 → 3002 (September 2026)
- [x] **Redis quota resilience** — graceful no-op fallback when Upstash free-tier limit hit
- [x] **Bookmark system** — end-to-end (September 2026)
  - Double-click to save, double-click again to remove — fully independent per card
  - `GET /api/saves` enriched with JOIN to return title + thumbnail
  - Business showroom cards correctly save as `target_type='showroom'`
  - Bookmarks page shows real titles and thumbnails
  - Store hydrated on app boot so bookmark state is pre-loaded
- [x] **Settings popup** — sidebar footer consolidates Language, Theme, Demo/Real, Account Settings, Analytics, Admin Panel (September 2026)
- [x] **Showroom builder** — "Save / Bookmark Button" Pro section added; `inventory_catalog` and `live_location_tracking` sections now visible in builder UI (September 2026)

### Infrastructure
- [x] Render (backend) + Vercel (frontend) + Supabase (database)
- [x] Cloudflare R2 (file storage)
- [x] Resend (email)
- [x] Sentry + Pino (observability)
- [x] GitHub Actions CI/CD

---

## Phase 2 — Growth (2026 Q3–Q4)
**Goal: 10,000 active users, first significant GMV**

### Product
- [ ] Chapa payments (Ethiopian Birr, Telebirr, CBE Birr)
- [ ] Product variants (size, color, stock per variant) *(migrate5.js done — UI pending)*
- [ ] Return requests + refunds *(backend done — UI pending)*
- [ ] Delivery tracking timeline *(backend done — UI pending)*
- [ ] Order confirmation emails
- [ ] Price drop alerts (wishlist) *(backend done — UI pending)*
- [ ] Coupon codes *(backend done — UI pending)*
- [ ] Business analytics dashboard
- [ ] Referral program *(backend done — UI pending)*

### Engineering
- [ ] Redis + BullMQ activated (`REDIS_URL` configured in production)
- [ ] Better Uptime monitoring
- [ ] Cloudflare Web Analytics enabled (free, edge-based, no JS perf impact)
- [x] Playwright E2E tests for critical flows (TD-003)

---

## Phase 3 — Scale (2027)
**Goal: 100,000 users, expand to Kenya and Nigeria**

### Product
- [ ] Multi-language (Swahili, Hausa, Yoruba alongside Amharic + English)
- [ ] Multi-currency (KES, NGN alongside ETB)
- [ ] Community groups
- [ ] Live streaming (feature flag: `live_streaming`)
- [ ] Video posts (feature flag: `video_posts`)
- [ ] Personalized feed algorithm (feature flag: `personalized_feed`)
- [x] 2FA authentication (TOTP + recovery codes, `routes/mfa.ts`)
- [ ] Virtual gifts
- [ ] Promoted posts / ads system

### Engineering
- [x] TypeScript migration (backend) — TD-004
- [ ] Prisma ORM — TD-008
- [ ] Meilisearch for full-text search
- [ ] Read replicas (Supabase Pro plan)
- [ ] Separate BullMQ worker containers

---

## Phase 4 — Platform (2028–2029)
**Goal: 1,000,000 users, public API platform**

- [ ] Public REST API with API keys + developer portal
- [ ] Webhooks (OrderCreated, PaymentCompleted, etc.)
- [ ] Partner integrations (logistics, payments, identity)
- [ ] API versioning (`/api/v2/`)
- [ ] AWS ECS auto-scaling containers

---

## Phase 5 — Global Superapp (2030+)
**Goal: 10,000,000+ users, multi-continent**

- [ ] Android + iOS native apps (React Native)
- [ ] Offline mode (PWA + cached data)
- [ ] Financial services (lending, insurance)
- [ ] Nodbusiness Pay (proprietary payment network)
- [ ] Multi-region deployment

---

## CEO Dashboard Metrics (Track Weekly)

| Metric | Target |
|---|---|
| Daily Active Users (DAU) | +5% week-over-week |
| Monthly Active Users (MAU) | Growing |
| New registrations | Trending up |
| GMV (marketplace volume) | +10% month-over-month |
| Payment success rate | >95% |
| API uptime | >99.9% |
| Avg API response time | <200ms |
| Error rate (Sentry) | <0.1% of requests |
