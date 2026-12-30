# Nodbusiness — Executive Summary (1-Page Investor Brief)

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> **Rebuilt 2026-12-30. Status: funding plan accepted by the owner (2026-12-30);
> growth cases and team cost are still assumptions.** Figures come from one model,
> `docs/finance/investor-model.mjs`, explained in [FINANCIAL_PROJECTIONS.md](FINANCIAL_PROJECTIONS.md).
> Facts today: no paying customers; no registered company; no patents or trademarks filed. Revenue is
> **business subscriptions only**: Premium ETB 700, Pro ETB 1,500 a month (USD $9 / $19 outside Ethiopia),
> Enterprise by agreement (`backend/lib/subscriptionPlans.ts`). Commission is **0%** and buyers pay sellers directly.
> Older figures are kept under "History" and must not be used. A lawyer must review anything sent to an investor.

> Last reviewed: 2026-12-30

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

## NODBUSINESS

**One line:** Nodbusiness lets a small business build a website without code, be found by buyers, and take orders that
buyers pay directly to the seller.

### The problem

More than half of the roughly 153,000 small businesses in Addis Ababa use no digital tool
([Shega](https://shega.co/news/more-than-half-of-addis-ababas-mses-likely-operate-without-digital-tools-study-shows)).
A website from a local agency costs about ETB 20,000–24,000. Many sellers use Telegram and Facebook, which give them
no website of their own.

### The solution

- **Website builder:** ready sections, no code
- **Discovery:** a business feed, a nearby map and search
- **Direct orders:** buyers pay the seller by bank transfer, Telebirr or cash. Nodbusiness holds no customer money

### Business model

Subscriptions only. One website is free. Premium is ETB 700 and Pro ETB 1,500 a month ($9 / $19 outside Ethiopia).
Enterprise is by agreement. Commission on orders is 0%.

### Where we are

- The product is built and runs as a demo. No paying customers yet
- The company is not registered yet. No patents or trademarks are filed

### Market, counted from the bottom up

| Group | Businesses | If all paid, a year | First goal |
|---|---|---|---|
| Small businesses in Addis Ababa | 153,000 | $8.2M | 6% paying = 9,180 sellers, about $490K a year |
| Telebirr merchants in Ethiopia | 440,100 | $23.6M | 1% paying = 4,400 sellers, about $236K a year |

Uses $4.47 a month before tax for each payer. The two groups overlap. Sources: [PRICING_RESEARCH.md](../../finance/PRICING_RESEARCH.md).

### Three-year projection

| Case, end of year 3 | Businesses | Paying | ARR | Money needed for three years |
|---|---|---|---|---|
| Bad | 1,500 | 45 | $2,415 | $138K |
| **Normal** | **8,000** | **480** | **$25,765** | **$167K** |
| Good | 25,000 | 2,500 | $134,192 | $231K |

Subscriptions alone do not cover a team in these cases, or break even at any size we tested. The pre-seed money is for finding out what sellers will pay for,
and testing a second source of income.

### The ask

- **Raising:** $100,000 pre-seed
- **Valuation:** $500,000–$1,500,000 pre-money, to be agreed (6–17% of the company)
- **Use over 18 months:** team $36K, marketing $18K, company and legal $15K, hosting and tools $7K, buffer $24K
- **Goal:** 500 published websites, 10,000 monthly users and measured proof of what sellers pay

### Team and contact

**[Founder name]**, CEO and founder: [most relevant experience]
[email] | [phone] | [LinkedIn] | nodbusiness.app

*Confidential.*

---

## History (retired figures, do not use)

> Kept for the record under the "keep everything" rule. These figures assume prices and income that do not
> exist (the old $29–$99 plans, a template marketplace, featured placement) or have no source.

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

- **Subscriptions (live, the only revenue stream):** Premium ETB 700 / Pro ETB 1,500 per month (USD $9/$19 outside Ethiopia; Normal no longer sold; one small website is free); Enterprise custom. Billed through Chapa or Stripe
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
