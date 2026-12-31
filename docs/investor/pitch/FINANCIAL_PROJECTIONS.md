# Nodbusiness — Financial Projections (3-Year Model)

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> Last reviewed: 2026-12-31

> **Rebuilt 2026-12-30. Status: funding plan accepted by the owner (2026-12-30);
> growth cases and team cost are still assumptions.** Figures come from one model,
> `docs/finance/investor-model.mjs`, explained in [FINANCIAL_PROJECTIONS.md](FINANCIAL_PROJECTIONS.md).
> Facts today: no paying customers; no registered company; no patents or trademarks filed. Revenue is
> **business subscriptions only**: Premium ETB 700, Pro ETB 1,500 a month (USD $9 / $19 outside Ethiopia),
> Enterprise by agreement (`backend/lib/subscriptionPlans.ts`). Commission is **0%** and buyers pay sellers directly.
> Older figures are kept under "History" and must not be used. A lawyer must review anything sent to an investor.

> **Classification:** Confidential
> **Note:** These are projections, not guarantees. There are no real sellers to measure yet, so every growth
> number is an assumption.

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

## The answer

1. **Subscriptions alone do not pay for a team in any of the three cases.** The normal case loses about $7,700 a month
   at the end of year 3, and needs about $167,000 over three years.
2. **$100,000 lasts about two years** with a very small team ($2,000 a month at the start). If the team costs double, it
   lasts 15 months.
3. **One paying seller brings little.** After tax, fee, hosting and the free websites beside it, a seller leaves about
   $1.83 a month in the normal case, or $30 over the time they stay. That is 1.9 times the planned $16 to win them; the usual
   target is 3 times.
4. **Subscriptions do not break even at any size we tested** (up to 100,000 businesses), because the team grows faster than
   the income.
5. **A large round needs a second source of income**, or far more sellers. See "What has to change" below.

Run `node docs/finance/investor-model.mjs` to get every number on this page.

---

## Assumptions

| Assumption | Value | Basis |
|---|---|---|
| Prices | ETB 700 and ETB 1,500, VAT inside | Live plans. All sellers are counted in birr, paying monthly |
| Exchange rate | 162 ETB for 1 USD | [PRICING_RESEARCH.md](../../finance/PRICING_RESEARCH.md) |
| Share on Pro | 1 in 6 payers | Estimate |
| Share of businesses that pay | Bad 3%, normal 6%, good 10% | Published results of similar products |
| Payers who leave | 6.1% a month | Published results of similar products |
| Cost of one normal business a month | Free $0.09, Premium $0.77, Pro $2.76 | Pricing research; use is estimated |
| Shared bills | $385 a month to 1,000 businesses, then growing | Public price pages |
| Team | $2,000 a month to 1,000 businesses, $8,000 at 10,000 | Very small team in Ethiopia, with the employer's 11% pension payment inside. **Assumption** |
| Marketing | $1,000 a month, or $16 for each new payer if higher | A third of a Premium seller's value, before free websites |
| Company, trademark and legal work | $15,000 in months 1–6 | [FUNDRAISING_STRATEGY.md](../FUNDRAISING_STRATEGY.md) |
| Businesses with a website at month 12 / 24 / 36 | Bad 150 / 500 / 1,500; normal 500 / 2,500 / 8,000; good 1,000 / 6,000 / 25,000 | **Assumption, no evidence yet** |

Not counted: Enterprise contracts, dollar-paying sellers, the yearly discount, grants, company tax (at least 2.5% of sales even in a loss year) and changes in
the birr. Buyers and monthly users are not in the model, so the 10,000 monthly users goal has no forecast behind it. **MRR and ARR leave out VAT**, because that money belongs to the tax office.

---

## Three-year results

| Case | Year | Businesses | Paying | MRR at year end | ARR at year end | Money received in the year | Spent in the year | Result |
|---|---|---|---|---|---|---|---|---|
| Bad | 1 | 150 | 5 | $20 | $242 | $85 | $55,700 | –$55,614 |
| Bad | 2 | 500 | 15 | $67 | $805 | $481 | $41,068 | –$40,588 |
| Bad | 3 | 1,500 | 45 | $201 | $2,415 | $1,499 | $42,954 | –$41,456 |
| **Normal** | 1 | 500 | 30 | $134 | $1,610 | $432 | $55,871 | –$55,439 |
| **Normal** | 2 | 2,500 | 150 | $671 | $8,052 | $4,178 | $46,752 | –$42,574 |
| **Normal** | 3 | 8,000 | 480 | $2,147 | $25,765 | $15,611 | $84,175 | –$68,564 |
| Good | 1 | 1,000 | 100 | $447 | $5,368 | $1,269 | $56,180 | –$54,911 |
| Good | 2 | 6,000 | 600 | $2,684 | $32,206 | $15,754 | $66,895 | –$51,141 |
| Good | 3 | 25,000 | 2,500 | $11,183 | $134,192 | $74,053 | $198,683 | –$124,630 |

| Case | $100,000 lasts | Loss a month at the end of year 3 | Money needed for three years |
|---|---|---|---|
| Bad | 25 months | $3,733 | $137,658 |
| **Normal** | **24 months** | **$7,694** | **$166,577** |
| Good | 23 months | $14,623 | $230,682 |

Faster growth costs more, not less, because the team grows with the number of businesses. In the bad case the
founder would cut costs instead of spending on.

---

## One paying seller

| | Premium | Pro | Mix (1 in 6 on Pro) |
|---|---|---|---|
| Price before tax, a month | $3.76 | $8.05 | $4.47 |
| Reaches us after VAT and the Chapa fee | $3.67 | $7.87 | $4.37 |
| Cost to serve | $0.77 | $2.76 | $1.10 |
| Left each month | $2.90 | $5.11 | $3.27 |
| Gross margin | 77% | 63% | 73% |
| Value over the time they stay | $48 | $84 | $54 |

At $16 to win a seller this looks like 3.3 to 1. **Do not quote that alone**: it leaves out the free websites.

### After the cost of free websites

| | Bad | Normal | Good |
|---|---|---|---|
| Free websites for each payer | 32 | 16 | 9 |
| Left each month | $0.29 | $1.83 | $2.44 |
| Value over the time they stay | $5 | $30 | $40 |
| Value to cost at $16 | 0.3 to 1 | 1.9 to 1 | 2.5 to 1 |
| Months to pay back $16 | 54.5 | 8.8 | 6.6 |
| Most we could spend for 3 to 1 | $2 | $10 | $13 |

### What marketing really costs for each new payer

The budget has a floor of $1,000 a month, so $16 is only reached when many sellers join.

| | Year 1 | Year 2 | Year 3 | Three years |
|---|---|---|---|---|
| Bad | $2,215 | $724 | $244 | $507 |
| Normal | $351 | $70 | $23 | $49 |
| Good | $108 | $20 | $16 | $20 |

In year 1 this money mostly buys learning, not sellers. **None of this is measured.** Lowering the $16 limit to about $10 is
an open owner decision; the totals on this page still use $16.

---

## Paying sellers needed

| Monthly revenue before tax | Paying sellers | Businesses, if 6% pay |
|---|---|---|
| $1,000 | 224 | 3,726 |
| $5,000 | 1,118 | 18,630 |
| $10,000 | 2,236 | 37,260 |
| $25,000 | 5,589 | 93,150 |

- **There is no break-even in the model.** In the normal case one more business brings about $0.11 a month, while the team
  costs $0.67 more for each business up to 10,000, and $0.30 after that. The good case brings $0.24.
- If bills and team stayed at the smallest size ($2,385 a month) we would need about 1,310 payers, or 1,850 with marketing.
  At 6% paying that is about 31,000 businesses, which this team could not serve. Do not call it a break-even point.
- $25,000 a month, the old Series A trigger, is outside all three cases.

---

## What changes the result (normal case)

| One change | $100,000 lasts | Money needed for three years |
|---|---|---|
| As modelled | 24 months | $166,577 |
| The birr loses 25% of its value | 24 months | $171,633 |
| Half as many sellers pay (3%) | 24 months | $174,187 |
| The team costs double | 15 months | $273,688 |

**Team cost matters most.** Price and exchange rate matter little while there are few payers.

---

## What has to change before a large round

These keep 0% commission. None is in the figures above, and each is an **owner decision**.

| Option | What it could bring | State today |
|---|---|---|
| Enterprise contracts from ETB 15,000 a month | About $79 each after tax and fee, like 21 Premium sellers | Can be sold by agreement |
| Set-up help for a fee | Paid once; easy to test by hand | Not offered |
| Paid boosts in the business feed | How Jiji earns | Not built |
| Sellers outside Ethiopia at $9 / $19 | Two times the birr price or more | Plans exist; no sellers yet |

---

## How to keep this page true

After the first 100 sellers, replace the assumptions with measured numbers, run the model again and update these tables
and every file listed in [../README.md](../README.md).

---

## History (retired figures, do not use)

> Kept for the record under the "keep everything" rule. These figures assume prices and income that do not
> exist (the old $29–$99 plans, a template marketplace, featured placement) or have no source.

## Assumptions

```text
Growth rate (users):     Month 1-6: 15% MoM / Month 7-18: 20% MoM / Year 2+: 15% MoM
Paid conversion rate:    5% of MAU (businesses) convert to paid (industry avg: 2–8%)
Average revenue/user:    $35/month blended (retired Starter/Pro/Business plans; live plans are USD $9/$19 or ETB 700/1,500 — and M7 below implies $29, not $35)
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
