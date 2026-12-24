# Nodbusiness — Monetization Strategy

> How Nodbusiness makes money — today, next year, and at scale.
> Reference market: Ethiopia (ETB). Global revenue model applies to all markets.
> Last updated: 2026-12-22 (product limits enforced, NB-483); 2026-12-09 (unbuilt plan features moved to "coming soon"); 2026-12-05 (rewritten around subscriptions after the 2026-10-16 platform-model decision)

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| GMV | Gross Merchandise Value |
| MRR | Monthly Recurring Revenue |
| ARR | Annual Recurring Revenue |
| ETB | Ethiopian Birr — reference market currency |
| USD | United States Dollar |
| API | Application Programming Interface |
| SaaS | Software as a Service |
| B2B | Business to Business |
| B2C | Business to Consumer |
| ARPU | Average Revenue Per User |
| LTV | Lifetime Value |
| CAC | Customer Acquisition Cost |

---

## Revenue Model Overview

Since **2026-10-16** (`docs/decisions/platform-model-decisions.md`),
Nodbusiness earns money from **business subscriptions only**. Buyers pay
sellers directly, Nodbusiness never holds customer funds, and commission is
**0%** (`backend/routes/commission.ts` reports `rate: 0`). Off-platform payment
between buyer and seller is the model, not leakage.

```text
Revenue Streams:
├── 1. Transaction Commission — RETIRED (0% since 2026-10-16)
├── 2. Business Subscriptions — LIVE
├── 3. Promoted Posts / Ads (planned)
├── 4. Wallet Float Income — REJECTED (no customer funds are held)
├── 5. Featured Listings (planned)
├── 6. Creator Fund / Revenue Share (future)
└── 7. API / White-label (future)
```

---

## Stream 1: Transaction Commission (RETIRED)

Retired on 2026-10-16. The platform takes no commission on orders and does
not collect payments from buyers or seller wallets. Reintroducing commission
would mean collecting money again, which the decision rules out (it would
need a payment-institution licence). Do not plan revenue on it.

---

## Stream 2: Business Subscriptions (LIVE)

**What:** Free publishes one small website; a bigger one needs a paid plan.

Prices come from `backend/lib/subscriptionPlans.ts` and the platform-model
decision. USD prices apply only to businesses outside Ethiopia.

| Plan | Price / month | Main limits and features |
|---|---|---|
| **Free** | 0 | 1 website, 5 basic sections, 50 products, one Free business per account |
| **Premium** | ETB 700 (USD $9) | 3 showrooms, 10,000 products, 25 sections; online booking, analytics, bulk import |
| **Pro** | ETB 1,500 (USD $19) | Unlimited showrooms and products; everything in Premium plus live location tracking |
| **Enterprise** | Custom | Negotiated |
| **Normal** (closed 2026-12-22) | ETB 100 (USD $1) | No longer sold; moves to Free when the paid time ends |

The product numbers are enforced in one place (`backend/lib/freeSite.ts`; NB-483 and DECISIONS 2026-12-23): products and
bookable services count together, archived ones included, once the business is online. Adding, scanning, importing or moving
one beyond the limit answers 403 `product_limit`. A business already over its limit keeps and edits what it has.
Storage limits are not enforced yet.

Coming soon, not included in any plan yet: outbound webhooks, business API
keys, custom domains and a white-label option (DECISIONS 2026-12-09 App
batch, decision 6).

Rules: an unsubscribed draft is deleted after 3 days; after a plan expires
there is a 24-hour grace period, then the business is hidden and deleted on
day 10.

**Illustrative arithmetic** (not a forecast): 500 Premium + 100 Pro
businesses = 500 × 500 + 100 × 1,000 = **ETB 350,000/month**.

**Implementation:** Chapa (ETB, `backend/routes/subscriptionsEtb.ts`) and
Stripe Subscriptions (USD, `backend/routes/subscriptions.ts`).

---

## Stream 3: Promoted Posts & Ads (PLANNED)

**What:** Sellers pay to boost their post or product into the feed.

**Formats:**
1. **Promoted Post** — appears in feed between organic posts (labeled "Sponsored")
2. **Featured Product** — appears at top of Marketplace search results
3. **Sponsored Showroom** — appears on the Showrooms listing page

**Pricing models:**
- **CPM** (Cost per 1,000 impressions): ETB 50–100/CPM
- **CPC** (Cost per click): ETB 3–8/click
- **Daily budget cap**: minimum ETB 50/day

**Projection:**
- 200 active campaigns × ETB 100/day average = **ETB 6,000/day = ETB 180,000/month**

**Implementation requirements:**
- `is_promoted`, `promotion_budget`, `promotion_expires_at` fields on posts
- Admin campaign approval workflow
- Feed injection: 1 promoted post per 10 organic
- Campaign performance dashboard for advertisers

---

## Stream 4: Wallet Float Income (REJECTED)

Rejected. Earning interest on user balances requires holding customer funds,
which the 2026-10-16 decision ended (and which would need an NBE licence).
The wallet accepts no new money; only legacy balances can be withdrawn.

---

## Stream 5: Featured Listings (PLANNED)

**What:** Sellers pay a flat fee to have their products featured in a "Featured" section.

**Pricing:**
- ETB 99 for 7 days featured placement
- ETB 199 for 30 days featured placement

**Projection:**
- 300 featured listings/month × ETB 149 avg = **ETB 44,700/month**

---

## Stream 6: Creator Fund / Revenue Share (FUTURE)

**What:** High-engagement creators share in platform ad revenue.

**Model:** Platform shares 30–50% of ad revenue generated on a creator's content with that creator.

**Why:** Attracts premium content creators. LinkedIn and YouTube use this model.

**Requirements:** Creator analytics, revenue attribution, minimum threshold (e.g., 10K followers + 100K views/month).

---

## Stream 7: API & White-label (FUTURE)

**What:** Charge companies for API access to the Nodbusiness marketplace, payments, or social graph.

**Use cases:**
- Banks offering SMB storefronts powered by Nodbusiness
- Telecom bundles (Ethio Telecom offers Nodbusiness Pro to subscribers)
- Government e-procurement portals built on Nodbusiness infrastructure

**Pricing:** ETB 5,000–50,000/month API access fee depending on usage tier.

---

## Revenue Projection Summary

| Stream | Today | 6 months | 1 year |
|---|---|---|---|
| Subscriptions | ETB 0 | ETB 50K/mo | ETB 250K/mo |
| Ads | ETB 0 | ETB 0 | ETB 100K/mo |
| Featured listings | ETB 0 | ETB 20K/mo | ETB 45K/mo |
| **Total** | **ETB 0** | **~ETB 70K/mo** | **~ETB 395K/mo** |

---

## Unit Economics

**Cost to acquire a user (CAC):**
- Target: ETB 50–100 via social media + referral program
- Our referral system already awards 50 points to referrers + 20 points to new users

**Lifetime Value (LTV) target:**
- Average business: ETB 7,000–15,000/year in subscription fees (ETB 700–1,500 per month), no commission
- LTV/CAC ratio target: 10:1

**Gross margin:**
- Subscriptions: ~85% (Stripe fees ~15%)
- Ads: ~90%

---

## Payment Processing Costs

| Provider | Fee | Used for |
|---|---|---|
| Stripe | 2.9% + $0.30 per payment | USD subscription payments |
| Chapa | 1.5–2% | ETB subscription payments (banks, Telebirr) |
| Example: Premium plan ETB 700 | minus ~ETB 14 Chapa fee = **~ETB 686 net** | |

---

## Revenue Integrity Rules

1. **Plans gate publishing** — a business is shown with an active plan or on Free with one small website (draft deletion after 3 days; hidden after the 24-hour grace period)
2. **Webhook idempotency** — Stripe and Chapa events are claimed once in `webhook_events`, so a payment never activates a plan twice
3. **Signed webhooks** — Stripe signature and Chapa HMAC are verified before a plan changes
4. **Buyer–seller payments stay direct** — the platform never asks buyers to pay Nodbusiness for an order
