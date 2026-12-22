# Nodbusiness — North Star Vision & Metrics

> Every feature, every technical decision, every product choice should align with this document.
> If a proposed feature does not fit here, it probably does not belong in Nodbusiness.
> Last updated: 2026-12-22 (how each number is measured; claims that were not true are struck out: audit NB-187)

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| GMV | Gross Merchandise Value — total value of all transactions on the platform |
| MAU | Monthly Active Users |
| DAU | Daily Active Users |
| ARPU | Average Revenue Per User |
| ARPPU | Average Revenue Per Paying User |
| LTV | Lifetime Value |
| CAC | Customer Acquisition Cost |
| COD | Cash on Delivery |
| i18n | Internationalization |
| SDK | Software Development Kit |
| API | Application Programming Interface |

---

## Why Nodbusiness Exists

Local merchants often lack an easy way to create and manage a useful online storefront, while customers struggle to discover and buy from nearby businesses.

Nodbusiness helps merchants build a storefront through a visual, guided builder and connect it to discovery and ordering in one platform.

---

## Who It Is For

**Primary users:**
- Entrepreneurs and small business owners who want to sell products and services online
- Local customers who want to discover products and services and place orders

**Secondary users:**
- Businesses that want a showroom — a full digital storefront in minutes
- Creators who can introduce merchants to their audiences through time-bound, agreed commission partnerships
- ~~Developers building integrations on the Nodbusiness platform~~ (later: the public API is not started, see [ROADMAP.md](ROADMAP.md))

---

## The Problem We Solve

| Problem | Nodbusiness Solution |
|---------|-------------------|
| No easy way to sell products online | ~~Marketplace with global payment support~~ Marketplace and websites; buyers pay the seller directly (bank, wallet app or cash) |
| No digital presence for small businesses | Showroom Studio — a mini website in minutes |
| Fragmented tools (WhatsApp + Instagram + separate payment apps) | ~~One app for everything~~ Website, orders, messages and feed in one place |
| No local payment integration | ~~Stripe + Chapa + local payment gateways~~ The seller's own Ethiopian bank and wallet accounts, shown at checkout. Chapa and Stripe are only for Nodbusiness plans |
| Language barriers with global platforms | ~~Multi-language from day one~~ English, with Amharic being translated |
| Hard to find local services nearby | Map-based discovery |

---

## What Nodbusiness Will Never Be

These boundaries protect the core identity:

- **Not a general-purpose social media** — our feed exists to connect commerce with community, not to maximize engagement at the cost of wellbeing
- **Not a copycat** — we build for global users, not a reskin of Western products
- **Not a data broker** — we do not sell user data or build advertising profiles for third parties
- **Not infinitely horizontal** — every new category must serve the same core users, not chase trends

---

## Product Principles

1. **Global from day one** — every feature should work for anyone, anywhere
2. **Commerce and community together** — the feed, marketplace, and social layer reinforce each other
3. **Simple enough for first-time smartphone users** — low cognitive load, clear actions
4. **Fast on slow connections** — performance is a feature, not a bonus
5. **Trust is everything** — payments, reviews, moderation — users must feel safe transacting

---

## The Vision at Scale

```text
2026 — Nodbusiness prepares its launch in Ethiopia
        (corrected 2026-12-22; it said "launches globally")
        Core: guided showroom builder, merchant profiles, product/service discovery, orders

2027 — 100,000 active users
        Improve: merchant onboarding, trust, order fulfillment, payments, creator partnerships

2028 — 1,000,000 users
        Expand: Kenya, Nigeria, Ghana, India, Southeast Asia
        Add: API platform, developer integrations

2030 — Trusted merchant commerce network
        Platform: storefront tools, merchant integrations, and reliable fulfillment
        Infrastructure: multi-region support for local commerce markets
```

---

## The North Star Metric

> **"Weekly Transacting Pairs"**
> The number of unique buyer-seller pairs who complete at least one transaction per week.

### Why this metric

- A transaction requires both a healthy supply side (sellers with products) AND demand side (buyers willing to pay)
- It measures **real economic value created**, not just engagement
- It cannot be gamed by a single side (unlike "active users")
- It grows when both the marketplace AND the social/discovery features work

---

## How We Measure

Added 2026-12-22 (audit NB-187). Before this date no number on this page was calculated anywhere.

- **Definition of a transaction:** an order where the seller confirmed the payment, or that reached `completed`. Orders
  later cancelled, refunded or expired do not count. A guest buyer counts by email address.
- **Left out:** Demo and sample accounts, and deleted accounts where people are counted.
- **Run it:** `npm run metrics` in `backend/` prints every number for the database in `DATABASE_URL`.
  `npm run metrics -- --sql` prints the queries to paste into the Supabase SQL Editor. It only reads, and returns totals,
  never people. The queries are in `backend/scripts/north-star.js` and are tested against the real tables.
- **Owner:** the product owner, once a week (Proposed; see `project-brain/DECISIONS.md`). Keep a dated copy of the output:
  the tables show today's state, so last month's activity cannot be recalculated later.
- **"Source" in the tables below** is the name of the query. "Not measured" means nothing records it today, so the
  target cannot be checked. Do not quote such a target as a result.
- **Visits and clicks are not measured** because the app has no visitor tracking, and the Privacy and Cookie policies say
  so. Adding it needs an owner decision about consent first. `view_count` on products and websites is a running total,
  not visits per week, and includes the owner's own views (F-066).
- **All targets are aims set in August 2026**, before there were any customers.

The North Star itself: `weekly_transacting_pairs`. Related totals: `orders_placed`.

---

## Input Metrics (Levers)

```text
                    Weekly Transacting Pairs
                           /          \
              Seller Activity      Buyer Activity
               /        \           /        \
        New Sellers  Repeat      New Buyers  Repeat
        Onboarding   Sellers     Acquisition Buyers
              |                        |
        Showroom                 Discovery
        Completion               (Feed, Search, Explore)
```

### Seller-side metrics

| Metric | Target (Month 6) | Why it matters | Source |
|--------|-----------------|----------------|---|
| Seller onboarding completion rate | > 70% | Low = product/UX problem | `seller_onboarding_completion` (published website) |
| Sellers with ≥ 1 product listed | > 80% of registered sellers | Incomplete listings = empty marketplace | `sellers_with_product` |
| Seller weekly active rate | > 40% | Inactive sellers = stale inventory | `seller_weekly_active` |
| Avg products per seller | > 5 | Single-product sellers = low catalog | `products_per_seller` |
| Order fulfillment rate | > 90% | Unfulfilled orders = buyer distrust | `order_fulfilment` |

### Buyer-side metrics

| Metric | Target (Month 6) | Why it matters | Source |
|--------|-----------------|----------------|---|
| Marketplace visit → product view rate | > 60% | Low = poor discovery | Not measured |
| Product view → cart add rate | > 15% | Low = pricing/quality issue | Not measured |
| Cart add → order complete rate | > 40% | Low = checkout friction | Not measured (carts are emptied, not kept) |
| Buyer repeat purchase rate (30 days) | > 25% | High = product-market fit | `repeat_buyers` |
| COD vs digital payment split | < 50% COD | COD has high fraud + cancellation risk | `cod_share` |

---

## Engagement Metrics

| Metric | Definition | Target | Source |
|--------|-----------|--------|---|
| DAU/MAU | Daily/Monthly ratio (stickiness) | 30% at Month 6 | `dau_mau` |
| Posts per DAU per week | How often users create content | > 0.5 | Not measured (no daily history) |
| Comments per post | Social engagement depth | > 2 | `comments_per_post` |
| Messages sent per DAU | Chat engagement | > 5 | Not measured (no daily history) |
| Feed scroll depth | How far users scroll | > 10 posts | Not measured |
| Search → product click | Search relevance | > 40% | Not measured |

---

## Revenue Metrics

| Metric | Definition | Target | Source |
|--------|-----------|--------|---|
| GMV | Total value of all orders | $50K/mo (Month 6) | `gmv_etb`, `gmv_usd` (never added together) |
| MRR (Monthly Recurring Revenue) | Subscription revenue | $5K (Month 6) | `mrr_etb`, `mrr_usd` |
| Take Rate | Subscription revenue / GMV | Commission is **0%** since 2026-10-16 (buyers pay sellers directly; `backend/routes/commission.ts`, `architecture/CURRENCY_AND_COMMISSION.md`). Revenue is subscriptions only; track MRR rather than a take rate | Not used |
| ARPU | Monthly revenue / MAU | $2/mo (Month 6) | `mrr_etb` ÷ `mau` |
| LTV | Avg revenue per user × avg retention | $200+ | Not measured (needs months of history) |
| CAC | Marketing spend / new users | < $10 | Not measured (no record of marketing spend) |
| LTV:CAC ratio | LTV / CAC | > 10:1 | Not measured |

---

## Trust Metrics

| Metric | Target | Why | Source |
|--------|--------|-----|---|
| Dispute rate | < 5% of orders | High disputes = product quality or seller issues | `dispute_rate` |
| Refund rate | < 3% of revenue | High refunds = expectation mismatch | Nodbusiness handles no refunds; sellers do. Return requests: `return_rate` |
| Review submission rate | > 30% of buyers | Low reviews = passive users | `review_rate` |
| Average seller rating | > 4.2 stars | Platform quality signal | `average_rating` |
| Repeat buyer rate (same seller) | > 15% | Trust between specific pairs | `repeat_same_seller` |

---

## Platform Health Metrics

| Metric | Target | Why | Source |
|--------|--------|-----|---|
| Content removal rate | < 0.5% of posts | High = spam problem | `content_removal_rate` |
| Account ban rate | < 0.1% of users/month | High = fraud/abuse problem | `ban_rate` |
| Report response time | < 48 hours | Trust and safety responsiveness | `report_response_hours` |
| Uptime | > 99.5% | Business continuity | UptimeRobot, see [SLO.md](../infrastructure/SLO.md) |
| API p95 response time | < 500ms | Performance impacts conversion | `GET /api/metrics` → `requests.p95_ms`, see [SLO.md](../infrastructure/SLO.md) |

---

## Leading vs Lagging Indicators

| Type | Metric | Why | Source |
|------|--------|-----|---|
| **Lagging** | Monthly revenue | Historical, cannot be changed today | `mrr_etb` |
| **Lagging** | MAU | Result of past 30 days of decisions | `mau` |
| **Leading** | New seller onboardings | Predicts future supply | `new_sellers` |
| **Leading** | Cart add rate | Predicts this week's revenue | Not measured |
| **Leading** | D7 retention | Predicts next month's MAU | `returned_after_week` (seen again 7 or more days after joining) |
| **Leading** | Seller listing completion rate | Predicts next month's GMV | `sellers_with_product` |

**Focus on leading indicators to predict problems before they appear in revenue.**

---

## Success Definition

We know Nodbusiness is working when:
- A small business owner can set up a showroom, list products, and receive their first order in under 30 minutes
- A buyer can find a product, pay with their preferred payment method, and receive delivery — all in one app
- A profile owner promotes a merchant through an agreed storefront partnership and receives commission on attributed completed orders
- Monthly GMV grows 20%+ month-over-month in the first year

---

## The Mindset

> ~~We are not building an app. We are building infrastructure for the global digital economy.~~
> We help a small business get online, be found, and be paid directly. (Corrected 2026-12-22.)

Every engineering decision, product feature, and operational process should be made with this in mind.
