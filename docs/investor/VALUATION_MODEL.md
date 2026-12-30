# Nodbusiness — Valuation Model

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> **Rebuilt 2026-12-30. Status: funding plan accepted by the owner (2026-12-30);
> growth cases and team cost are still assumptions.** Figures come from one model,
> `docs/finance/investor-model.mjs`, explained in [FINANCIAL_PROJECTIONS.md](pitch/FINANCIAL_PROJECTIONS.md).
> Facts today: no paying customers; no registered company; no patents or trademarks filed. Revenue is
> **business subscriptions only**: Premium ETB 700, Pro ETB 1,500 a month (USD $9 / $19 outside Ethiopia),
> Enterprise by agreement (`backend/lib/subscriptionPlans.ts`). Commission is **0%** and buyers pay sellers directly.
> Older figures are kept under "History" and must not be used. A lawyer must review anything sent to an investor.

> **Classification:** Confidential
> **Last Updated:** 2026-12-30

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| ARR | Annual Recurring Revenue — total subscription revenue over 12 months |
| MRR | Monthly Recurring Revenue — total subscription revenue in one month |
| MAU | Monthly Active Users — unique users active at least once per month |
| TAM | Total Addressable Market — entire global market for a product |
| SAM | Serviceable Addressable Market — portion of TAM you can realistically reach |
| SOM | Serviceable Obtainable Market — realistic market share you can capture |
| CAC | Customer Acquisition Cost — total cost to acquire one paying customer |
| LTV | Lifetime Value — total revenue from one customer over their lifetime |
| SaaS | Software as a Service — subscription software delivered over the internet |
| CAGR | Compound Annual Growth Rate — year-over-year growth rate |
| DCF | Discounted Cash Flow — valuation method using projected future cash |
| ARPU | Average Revenue Per User — revenue divided by number of paying users |
| MoM | Month over Month — comparing a metric to the previous month |
| VC | Venture Capital — professional investment firm funding high-growth startups |
| SMB | Small and Medium-sized Business |

---

## 1. What Is Valuation?

A company's valuation is the agreed-upon price of the entire company at a specific moment.
When you raise investment, you negotiate this number. It determines how much equity
you give away for the money you receive.

```text
Basic formula:
  Post-money valuation = Pre-money valuation + Investment amount
  Equity sold (%) = Investment amount / Post-money valuation

Example:
  Pre-money valuation: $4,000,000
  Investment amount:   $1,000,000
  Post-money:          $5,000,000
  Equity sold:         $1M / $5M = 20%
```

---

## 2. How SaaS/Platform Companies Are Valued

There are three main methods investors use:

### Method 1 — Revenue Multiple (most common for growth-stage)

For SaaS and platform businesses, investors apply a multiple to Annual Recurring Revenue (ARR):

```text
Valuation = ARR × Revenue Multiple

Revenue multiples by stage (unsourced rule-of-thumb ranges; cite a dated source
before showing these to investors):
  Pre-revenue startup:     0× (no revenue, valued on potential)
  Early revenue ($0-10K MRR): 10× – 30× ARR
  Traction ($10K-100K MRR): 15× – 40× ARR
  Scale ($100K+ MRR):      20× – 60× ARR
  (Multiples are lower for Africa/emerging market deals)

Nodbusiness: this method does not work for us yet.
  Normal case, end of year 3: $25,765 ARR. Even at 20× that is about $515,000,
  less than the pre-seed range. A higher price rests on the product, the team
  and the market, not on revenue. Say so openly.
```

### Method 2 — Comparable Transactions (comps)

Look at what similar companies sold for or raised at.

> **Unverified:** the figures below are unsourced and undated. Confirm each against a
> dated public source (for example Crunchbase or the company's announcement) and add
> the source and year before using them.

| Company | Type | Stage | Raise Amount | Valuation |
|---------|------|-------|-------------|-----------|
| Flutterwave (Nigeria) | Fintech platform | Series A | $10M | $60M |
| Paystack (Nigeria) | Payment platform | Seed | $1.3M | ~$6M |
| Andela (Nigeria) | Tech marketplace | Series A | $24M | $100M |
| Jumia (Pan-Africa) | E-commerce | Series A | $35M | ~$150M |
| African SaaS average | B2B SaaS | Seed | $500K–$2M | $3M–$10M |

No range for Nodbusiness is taken from this table until each row has a dated source.

### Method 3 — Discounted Cash Flow (DCF)

For more mature companies. Project future cash flows and discount them to present value.
Not typically used at seed stage — too much uncertainty.

---

## 3. Nodbusiness Valuation by Stage

### Pre-Seed (Today)

```text
Basis: Team quality + market size + product completion
No revenue → narrative valuation

Justification:
  ✓ Fully built platform (saves 18+ months of development time)
  ✗ Patents: none filed yet; 4 provisional applications planned (FILING_TRACKER.md)
  ✗ Company registration and trademarks: pending, not yet filed
  ✓ Proven demand elsewhere: Shopify earned $11.56B and Wix $1.99B in 2025 (PRICING_RESEARCH.md)
  ✓ Telegram model applied to commerce = validated concept
  ✗ No sellers, revenue or measured demand yet

Pre-seed valuation range: $500,000 – $1,500,000
Raise:                   $100,000
Equity sold:             6% – 17% ($100K / $1.6M to $100K / $600K)
Status:                  Range accepted by the owner; the exact price is agreed with investors and a lawyer
```

### Seed round

```text
Needed first:
  → 10,000 monthly users and 500 published websites
  → Measured income per seller, and a second source of income that sells

Range:        $2,000,000 – $5,000,000 pre-money (planning range, no market source yet)
Raise:        $500,000
Equity sold:  9% – 20%
```

$500,000 over 24 months, with 15% kept aside, is about $17,700 a month. Subscriptions alone would need about **9,700 paying
sellers** to cover that, and only if the spending stopped growing. The good case has 2,500 at month 36.

### Series A

Not planned. $25,000 a month needs about 5,600 paying sellers, or 93,000 businesses if 6% pay.

---

## 4. Market size, from the bottom up

| Group | Businesses | If all paid, a year | First goal |
|---|---|---|---|
| Small businesses in Addis Ababa | 153,000 | $8.2M | 6% paying = 9,180 sellers, about $490K a year |
| Telebirr merchants in Ethiopia | 440,100 | $23.6M | 1% paying = 4,400 sellers, about $236K a year |

Each payer is counted at $4.47 a month before tax. The groups overlap. Sources: [PRICING_RESEARCH.md](../finance/PRICING_RESEARCH.md)
section 4. Add another country only with its own source and local price.

---

## 5. Unit economics (estimates, nothing measured)

**Use the second table with investors.** The first leaves out the cost of free websites.

| | Premium | Pro | Mix |
|---|---|---|---|
| Left each month after tax, fee and hosting | $2.90 | $5.11 | $3.27 |
| Gross margin | 77% | 63% | 73% |
| Value over the time a seller stays (6.1% leave a month) | $48 | $84 | $54 |
| Value compared with $16 to win one seller | 3.0 to 1 | 5.2 to 1 | 3.3 to 1 |

| After the cost of free websites (mix) | Bad | Normal | Good |
|---|---|---|---|
| Left each month | $0.29 | $1.83 | $2.44 |
| Value over the time a seller stays | $5 | $30 | $40 |
| Value compared with $16 to win one seller | 0.3 to 1 | 1.9 to 1 | 2.5 to 1 |

The usual target is 3 to 1, so **no case reaches it at $16**. The normal case would need a cost of about $10 or less.

---

## 6. Founder ownership

Example with $1M and then $4M pre-money, and a 10% option pool. Full table: [EQUITY_AND_CAP_TABLE.md](EQUITY_AND_CAP_TABLE.md).

| | Founder | Pool | Pre-seed | Seed |
|---|---|---|---|---|
| Start, with pool | 90.0% | 10.0% | — | — |
| After $100K pre-seed | 81.8% | 9.1% | 9.1% | — |
| After $500K seed | 72.7% | 8.1% | 8.1% | 11.1% |

**Goal:** stay above 50% until a Series A.

---

## 7. How to Increase Valuation Before Fundraising

```text
Each of these makes the argument stronger. None has a fixed value:

1. Ask a lawyer about patents    → The ideas may already count as public
2. Sign a paying customer        → Even $100/month proves willingness to pay
3. Sign a letter of intent (LOI) → Non-binding but shows demand
4. Get a notable advisor         → Credibility multiplier
5. Win a competition             → Seedstars, Slush, Demo Africa
6. Press coverage                → TechCrunch Africa, Disrupt Africa
7. Reach user milestone          → 1K, 5K, 10K users changes the story
8. Register trademark + company  → Shows seriousness
```

---

*This document is confidential. Do not share without NDA.*

---

## History (retired figures, do not use)

> Kept for the record under the "keep everything" rule. These figures assume prices and income that do not
> exist (the old $29–$99 plans, a template marketplace, featured placement) or have no source.

### Seed Round (After 1,000 MAU)

```text
Milestones needed (owner to pick one milestone set; README.md says 1,000 MAU):
  → 1,000 MAU (README.md) — earlier drafts said 10,000 registered users
  → 500 published showrooms
  → Waitlist of businesses wanting paid access (demand validation)
  → OR early MRR ($1,000–$5,000)

Projected valuation: $2,000,000 – $5,000,000 pre-money
Raise:               $500,000 – $1,500,000
Equity sold:         15% – 25%
```

### Series A (After $25K MRR)

```text
Milestones needed:
  → $25,000+ MRR ($300,000 ARR)
  → 500+ paying customers
  → 15%+ month-over-month growth
  → Clear path to $1M ARR

Projected valuation: $8,000,000 – $20,000,000 pre-money
Raise:               $2,000,000 – $6,000,000
Equity sold:         15% – 25%
```


## 4. Market Size (TAM / SAM / SOM)

Investors always ask: "How big is the market?"

```text
TAM (Total Addressable Market) — global
  Small business website builder market:    $2.4B (2025)
  Online marketplace platform market:       $8.7B (2025)
  No-code website market:                  $13.2B (2025)
  Combined relevant market:               ~$24B globally
  Growth rate: 15% CAGR

SAM (Serviceable Addressable Market) — where you can realistically reach
  Africa + Middle East SMB digital tools market: $1.2B
  Rationale: 150M+ SMBs in Africa, 20% addressable online
  Growth rate: 28% CAGR (faster than global average)

SOM (Serviceable Obtainable Market) — what you can capture in 5 years
  Capturing 1% of Africa SAM + diaspora: $12,000,000 ARR
  Nodbusiness Year 5 target revenue: $10,000,000 ARR (conservative)
```

---

## 5. Unit Economics (What Investors Look For)

```text
Customer Acquisition Cost (CAC):
  Marketing spend per new paying customer
  Target: < $30 per paying business (organic/referral model)
  Current: Unknown (pre-launch)
  How to achieve low CAC: referral program, content marketing, SEO

Lifetime Value (LTV):
  Average revenue per customer × average subscription length
  At $29/month average and 24-month average lifetime:
  LTV = $29 × 24 = $696 per customer

LTV:CAC Ratio (investors want > 3:1):
  At $696 LTV and $30 CAC: LTV:CAC = 23:1 (excellent)
  At $696 LTV and $100 CAC: LTV:CAC = 7:1 (still strong)

Gross Margin (investors want 60–80% for SaaS):
  Revenue per customer: $29/month  ← retired price; live plans are ETB 700/1,500 (USD $9/$19)
  Hosting cost per customer: ~$2/month (Supabase, Render, Vercel)
  → Recompute with live prices before use: at USD $9 average, $3 of cost is a 67% margin
  Support cost per customer: ~$1/month
  Gross margin: ($29 - $3) / $29 = 89.7% (excellent)
  
Monthly Churn (investors want < 5% for SaaS):
  Target: < 3% monthly churn (12-month retention of 70%)
  At 3% monthly churn: average customer life = 33 months
```

---

## 6. Dilution Table — Founder Ownership Over Time

```text
Starting:
  Founder:  100%

(Illustration only. EQUITY_AND_CAP_TABLE.md uses $1M pre-money for the same round;
use one set of real terms once they exist.)

After Pre-Seed ($100K at $500K pre-money valuation):
  Founder:   83.3%
  Investors: 16.7%
  ($100K / $600K post-money = 16.7%)

After Seed ($1M at $4M pre-money):
  Pre-dilution: Founder 83.3%
  New equity sold: 20% ($1M / $5M post)
  Founder post-seed: 83.3% × 80% = 66.7%
  Pre-seed investors: 16.7% × 80% = 13.3%
  Seed investors: 20%

After Series A ($4M at $12M pre-money):
  New equity sold: 25% ($4M / $16M post)
  Founder post-A: 66.7% × 75% = 50%
  (Still majority owner)

After Employee Option Pool (10% reserved for team):
  Usually created before each round (dilutes existing, not new investors)
  Founder post-A with pool: ~45%
```

**Goal:** Never drop below 50% before Series A. Below 50% = you lose practical control.

---
