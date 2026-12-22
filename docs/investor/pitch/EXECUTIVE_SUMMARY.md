# Nodbusiness — Executive Summary (1-Page Investor Brief)

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> **⚠ Model correction (2026-12-05) — read before using any figure here.**
> Current facts: revenue is **business subscriptions only** —
> Premium ETB 500, Pro ETB 1,000 per month (USD $5 / $10 only for
> businesses outside Ethiopia), Enterprise custom (`backend/lib/subscriptionPlans.ts`).
> Free publishes one small website; Normal (ETB 100) is no longer sold (2026-12-22).
> Commission is **0%**, buyers pay sellers **directly**, Nodbusiness holds **no
> customer funds** and the **wallet is retired** (decision 2026-10-16,
> `docs/decisions/platform-model-decisions.md`). There is **no M-Pesa
> integration** (Telebirr/CBE Birr are reached only through Chapa, for
> subscriptions), **no template marketplace or featured-placement auction**,
> and **no patents filed** (`docs/patent/filings/FILING_TRACKER.md`).
> Prices such as $12/$19/$29/$49/$99, transaction-fee and marketplace revenue,
> and the ARR/LTV figures derived from them come from the retired model. The
> investor and finance documents also disagree with each other (Year-1 ARR of
> $90K, $230K and $300K). **Owner action:** rebuild one financial model as the
> single source of truth and regenerate these tables from it before sending
> this document to anyone. Figures below are kept only as history.

> Last reviewed: 2026-12-05

> This is your one-page summary sent BEFORE the pitch deck.
> If this doesn't capture interest, they won't open the deck.
> Keep it to one page. Every word earns its place.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| MAU | Monthly Active Users — unique users active at least once per month |
| MRR | Monthly Recurring Revenue — total subscription revenue in one month |
| ARR | Annual Recurring Revenue — total subscription revenue over 12 months |
| TAM | Total Addressable Market — entire global market for the product |
| SAM | Serviceable Addressable Market — portion of TAM you can realistically reach |
| SOM | Serviceable Obtainable Market — realistic market share you can capture |
| CAC | Customer Acquisition Cost — total cost to acquire one paying customer |
| LTV | Lifetime Value — total revenue from one customer over their lifetime |
| SAFE | Simple Agreement for Future Equity — pre-seed investment instrument |
| CAGR | Compound Annual Growth Rate |
| AI | Artificial Intelligence |
| SMB | Small and Medium-sized Business |

---

## NODBUSINESS — THE GLOBAL SUPERAPP FOR BUSINESS

**One line:** Nodbusiness lets any business in the world build a professional
showroom website in 10 minutes, sell products, and connect with customers —
all in one platform.

---

### The Problem

400 million small businesses worldwide have no professional digital presence.
Building a website costs $2,000–$10,000 and takes months. Existing platforms
(Shopify, Wix, Squarespace) require technical skill and don't integrate social
discovery, local payments, or community features that emerging market businesses need.

---

### The Solution

Nodbusiness is a three-in-one platform:
- **Showroom Builder** — Build a professional business website in 10 minutes, no code required
- **Social Feed** — Customers discover businesses through a social feed, nearby map, and search
- **Commerce Layer** — List products and take direct orders; buyers pay the seller directly (bank transfer, Telebirr, COD) and upload a receipt the seller confirms. Nodbusiness holds no customer funds

---

### Business Model

- **Subscriptions (live, the only revenue stream):** Premium ETB 500 / Pro ETB 1,000 per month (USD $5/$10 outside Ethiopia; Normal no longer sold; one small website is free); Enterprise custom. Billed through Chapa or Stripe
- **Commission:** 0% on orders
- **Template marketplace and featured placement:** concepts only, not built

---

### Traction

- Platform live as a demo on free hosting: 57 API route modules, 66 backend and 140 frontend test files run in CI (repo counts, 2026-12-05); no paying customers yet
- Patent applications planned, none filed yet (see `docs/patent/filings/FILING_TRACKER.md`)
- Trademark: not yet filed (Ethiopia first, then USA and EU)
- Company registration: pending ("Business registration pending" in the product)

---

### Market

- $24B global SMB website builder + marketplace market
- $1.2B Africa + diaspora serviceable market, growing at 28% CAGR
- 150M+ SMBs in Africa with no digital presence

---

### Why Now

- Mobile internet adoption in Africa growing at 20% annually
- Mobile payments widely used (Telebirr, bank apps), so buyers can pay sellers directly
- First-mover window: no platform combines social + commerce + showroom in one

---

### Go-To-Market

Phase 1: Business-led organic growth — every published showroom brings the
business's customers onto the platform. Target: 10,000 MAU and 500 showrooms
before monetization.

Phase 2: Grow paid subscriptions (paid plans are already live). A developer template marketplace is a concept, not built. Target MRR: pending the owner's financial-model rebuild.

---

### 3-Year Financial Projection

| Year | MAU | Paying Businesses | ARR |
|------|-----|-------------------|-----|
| Year 1 | 10,000 | 500 | [removed 2026-12-09 — NB-028] |
| Year 2 | 50,000 | 2,500 | [removed 2026-12-09 — NB-028] |
| Year 3 | 200,000 | 10,000 | [removed 2026-12-09 — NB-028] |

> **[removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029].** At the live prices (ETB 100 / 500 / 1,000 a month; USD 1 / 5 / 10 outside Ethiopia, `backend/lib/subscriptionPlans.ts`) the revenue figures that stood here were impossible: 500 paying businesses at "$25,000 MRR" needs $50 per business per month. No replacement figures are given until the owner rebuilds the model at the live prices.

Gross margin, LTV:CAC and payback: [removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029]

---

### The Ask

**Raising:** $[500,000] seed round
**Pre-money valuation:** $[4,000,000]
**Structure:** SAFE with $4M cap (or priced round)
**Use of funds:** Engineering (40%), Growth (30%), Operations (15%), Buffer (15%)

Milestones: 10,000 MAU → 500 paying businesses → MRR target [removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029] → Series A ready

---

### Team

**[Founder Name]** — CEO & Founder
[1–2 lines of most relevant experience]

**Advisors:**
[Advisor Name] — [Relevant credential]

---

### Contact

[Founder Name] | [email@nodbusiness.app] | [Phone]
[LinkedIn URL] | nodbusiness.app

---

*Confidential. For qualified investors only.*
