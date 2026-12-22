# Nodbusiness — Financial Projections (3-Year Model)

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> Last reviewed: 2026-12-05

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

> **Classification:** Confidential
> **Note:** These are projections, not guarantees. Based on comparable
> African SaaS/marketplace companies at similar stages.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| MRR | Monthly Recurring Revenue — total subscription revenue in one month |
| ARR | Annual Recurring Revenue — total subscription revenue over 12 months |
| MAU | Monthly Active Users — unique users active at least once per month |
| CAC | Customer Acquisition Cost — total cost to acquire one paying customer |
| LTV | Lifetime Value — total revenue from one customer over their lifetime |
| COGS | Cost of Goods Sold — direct costs of delivering the service |
| ARPU | Average Revenue Per User — revenue divided by paying user count |
| MoM | Month over Month — comparing a metric to the previous month |
| YoY | Year over Year — comparing a metric to the same period last year |
| SaaS | Software as a Service — subscription software over the internet |
| SMB | Small and Medium-sized Business |
| Q1/Q2/Q3/Q4 | Quarter 1 / Quarter 2 / Quarter 3 / Quarter 4 (3-month periods) |
| M1–M12 | Month 1 through Month 12 |

---

## Assumptions

```text
Growth rate (users):     Month 1-6: 15% MoM / Month 7-18: 20% MoM / Year 2+: 15% MoM
Paid conversion rate:    5% of MAU (businesses) convert to paid (industry avg: 2–8%)
Average revenue/user:    $35/month blended (retired Starter/Pro/Business plans; live plans are USD $1/$5/$10 or ETB 100/500/1,000 — and M7 below implies $29, not $35)
Template marketplace:    Launches Month 13, contributes 15% of total revenue by Month 18
Featured placement:      Launches Month 13, contributes 10% of total revenue by Month 18
Churn rate:              3% monthly (industry avg for SMB SaaS: 2–5%)
COGS (hosting, support): 12% of revenue
Sales & marketing:       25% of revenue (Phase 2) / 0% (Phase 1, organic only)
```

---

## Monthly Projections — Year 1 (Months 1–12)

| Month | MAU | Paying Biz | Sub MRR | Market MRR | Featured MRR | Total MRR | Cumulative ARR |
|-------|-----|-----------|---------|-----------|-------------|----------|---------------|
| M1    | 200 | 0         | $0      | $0        | $0          | $0       | $0            |
| M2    | 400 | 0         | $0      | $0        | $0          | $0       | $0            |
| M3    | 700 | 0         | $0      | $0        | $0          | $0       | $0            |
| M4    | 1,200 | 0       | $0      | $0        | $0          | $0       | $0            |
| M5    | 2,000 | 0       | $0      | $0        | $0          | $0       | $0            |
| M6    | 3,500 | 0       | $0      | $0        | $0          | $0       | $0            |
| M7    | 5,000 | 50      | $1,450  | $0        | $0          | $1,450   | $17,400       |
| M8    | 6,500 | 80      | $2,320  | $0        | $0          | $2,320   | $27,840       |
| M9    | 8,000 | 120     | $3,480  | $0        | $0          | $3,480   | $41,760       |
| M10   | 9,500 | 160     | $4,640  | $0        | $0          | $4,640   | $55,680       |
| M11   | 11,000 | 210    | $6,090  | $0        | $0          | $6,090   | $73,080       |
| M12   | 13,000 | 260    | $7,540  | $0        | $0          | $7,540   | $90,480       |
| **Q4 Total** | | | | | | | **$90,480** |

*Phase 1 is free — monetization begins Month 7 (the table shows 5,000 MAU at M7, not the 10,000 MAU milestone this line used to state; fix in the rebuild)*

---

## Year 2 Summary (Months 13–24)

| Quarter | MAU | Paying Biz | Sub MRR | Market MRR | Featured MRR | Total MRR |
|---------|-----|-----------|---------|-----------|-------------|----------|
| Q1 Y2 (M13–15) | 18,000 | 420 | $15,120 | $1,800 | $1,200 | $18,120 |
| Q2 Y2 (M16–18) | 26,000 | 680 | $24,480 | $4,080 | $2,720 | $31,280 |
| Q3 Y2 (M19–21) | 37,000 | 1,050 | $36,750 | $7,350 | $4,200 | $48,300 |
| Q4 Y2 (M22–24) | 52,000 | 1,500 | $52,500 | $12,000 | $6,000 | $70,500 |

**Year 2 ARR (end of year): $70,500 × 12 = $846,000**

---

## Year 3 Summary

| Quarter | MAU | Paying Biz | Total MRR | Notes |
|---------|-----|-----------|----------|-------|
| Q1 Y3 | 70,000 | 2,200 | $103,500 | Series A likely raised |
| Q2 Y3 | 95,000 | 3,200 | $150,000 | Marketing scales with Series A funds |
| Q3 Y3 | 130,000 | 4,500 | $211,000 | International expansion begins |
| Q4 Y3 | 180,000 | 6,500 | $305,000 | Approaching $3.6M ARR run rate |

**Year 3 ARR (end of year): $305,000 × 12 = $3,660,000**

---

## Revenue Mix by Year 3

| Revenue Stream | % of Total | Monthly Amount |
|----------------|-----------|----------------|
| Subscriptions | 68% | $207,400 |
| Template Marketplace (30% cut) | 22% | $67,100 |
| Featured Placement | 10% | $30,500 |
| **Total** | **100%** | **$305,000** |

---

## Cost Structure

### Year 1 Monthly Operating Costs (Seed-funded)

| Category | Monthly Cost | Annual Cost |
|----------|-------------|-------------|
| Engineering (2 devs × $3,500/mo) | $7,000 | $84,000 |
| Product & Design (1 person × $2,500) | $2,500 | $30,000 |
| Infrastructure (Render + Supabase + Vercel; $0 today on free plans, ~$400 assumed after paid upgrades — reconcile with FINANCIAL_MODEL's $24K/yr) | $400 | $4,800 |
| Marketing tools (analytics, email) | $200 | $2,400 |
| Legal & admin | $500 | $6,000 |
| Founder salary | $2,000 | $24,000 |
| **Total Monthly Burn** | **$12,600** | **$151,200** |

### Runway Calculation

```text
Seed raise: $1,000,000  (the Ask in DECK.md is $500,000 — use one amount in the rebuild)
Monthly burn: $12,600 (Year 1)
Runway: $1,000,000 / $12,600 = 79 months (6.6 years)

More realistic with growth hiring:
Monthly burn by Month 12: $18,000–25,000
Runway: $1,000,000 / $21,500 avg = 46 months (3.8 years)

Series A trigger: $25,000 MRR — expected Month 18
At that point, company is nearly cash-flow positive from revenue
```

---

## Key Financial Metrics

| Metric | Year 1 | Year 2 | Year 3 |
|--------|--------|--------|--------|
| ARR | $90K | $846K | $3.66M |
| MoM Revenue Growth | — | 18% | 15% |
| Gross Margin | 72% | 78% | 83% |
| Net Burn (monthly) | $12,600 | $8,000 | Cash positive |
| CAC | $0 (organic) | $30 | $45 |
| LTV | $696 | $750 | $820 |
| LTV:CAC | ∞ (organic) | 25:1 | 18:1 |
| Paying Customer Count | 260 | 1,500 | 6,500 |
| Average Revenue Per User | — | $35 | $47 |

---

## Scenario Analysis

### Conservative Scenario (50% of base case)
```text
Year 3 ARR: $1.8M
Users: 90,000 MAU
Paying businesses: 3,250
Still positive — strong unit economics buffer against slow growth
```

### Base Case (above projections)
```text
Year 3 ARR: $3.66M
Series A at 18 months: YES
Path to $10M ARR by Year 5: ACHIEVABLE
```

### Optimistic Scenario (if viral growth kicks in)
```text
Year 3 ARR: $7M+
Users: 350,000 MAU
Paying businesses: 13,000
Template marketplace becomes dominant revenue driver
```

---

## Path to Profitability

```text
Month 7:  First revenue ($1,450 MRR)
Month 18: $25,000 MRR — Series A trigger
Month 24: $70,500 MRR — Approaching break-even
Month 30: $120,000 MRR — Cash flow positive (with lean team)
Month 36: $305,000 MRR — Strong profitability + Series B ready
```

---

*These projections are forward-looking and subject to change.*
*Prepared for investor discussions — treat as confidential.*
