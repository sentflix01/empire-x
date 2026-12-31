# Nodbusiness — Finance Strategy & Model

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> **Rebuilt 2026-12-30. Status: funding plan accepted by the owner (2026-12-30);
> growth cases and team cost are still assumptions.** Figures come from one model,
> `docs/finance/investor-model.mjs`, explained in [FINANCIAL_PROJECTIONS.md](../investor/pitch/FINANCIAL_PROJECTIONS.md).
> Facts today: no paying customers; no registered company; no patents or trademarks filed. Revenue is
> **business subscriptions only**: Premium ETB 700, Pro ETB 1,500 a month (USD $9 / $19 outside Ethiopia),
> Enterprise by agreement (`backend/lib/subscriptionPlans.ts`). Commission is **0%** and buyers pay sellers directly.
> Older figures are kept under "History" and must not be used. A lawyer must review anything sent to an investor.

> **Newer (2026-12-23):** costs, prices and cases for the paid production app are in
> [PRICING_RESEARCH.md](PRICING_RESEARCH.md), with a model that can be run again.

> **Classification:** Confidential — Internal Use Only
> **Version:** 1.0
> **Last Updated:** 2026-12-31

---

## Acronyms

| Acronym | Full Form |
|---------|-----------|
| ARR | Annual Recurring Revenue |
| ARPU | Average Revenue Per User |
| CAC | Customer Acquisition Cost |
| CapEx | Capital Expenditure |
| COGS | Cost of Goods Sold |
| EBITDA | Earnings Before Interest, Taxes, Depreciation, Amortization |
| GMV | Gross Merchandise Value |
| LTV | Lifetime Value |
| MAU | Monthly Active Users |
| MRR | Monthly Recurring Revenue |
| OpEx | Operating Expenditure |
| P&L | Profit and Loss |
| ROI | Return on Investment |
| SaaS | Software as a Service |
| SMB | Small and Medium Business |

---

## Current model (2026-12-30)

| Normal case | Year 1 | Year 2 | Year 3 |
|---|---|---|---|
| Businesses / paying | 500 / 30 | 2,500 / 150 | 8,000 / 480 |
| ARR at year end, before tax | $1,610 | $8,052 | $25,765 |
| Money received | $432 | $4,178 | $15,611 |
| Money spent | $55,871 | $46,752 | $84,175 |
| Result | –$55,439 | –$42,574 | –$68,564 |

The normal case has no break-even point: the team grows faster than subscription income. A paying seller is worth about $30
after the cost of free websites, or 1.9 to 1 against $16.

**Taxes and pay not shown in the table.** Ethiopia has a minimum company tax of 2.5% of sales even in a loss year
([TAX_STRUCTURE.md](TAX_STRUCTURE.md)): about $400 in year 3. The team cost must also cover the employer's 11% pension payment,
so $2,000 a month means about $1,800 of basic pay.

Bad and good cases, assumptions and unit economics: [FINANCIAL_PROJECTIONS.md](../investor/pitch/FINANCIAL_PROJECTIONS.md).
Run it: `node docs/finance/investor-model.mjs`.

**Sections 2 to 7 below are history. Do not use their figures.** They assume prices and income that do not exist, and some
sums were wrong: the Year 3 costs add up to $3.5M, not $3.2M; the roles add up to 18 and 32 people, not 21 and 33; 8
engineers at $75K cost $600K, not $300K; and $500K does not last 18 months at that spending, but about 9. Sections 8 to
11 (risks, controls, banking, weekly review) were corrected on 2026-12-31.

---

## 1. Financial Vision

> **Build a capital-efficient, high-margin platform that compounds value through network effects — where every business brings customers, every transaction funds growth, and every developer adds leverage.**

---

## 2. Revenue Model (history, do not use)

### 2.1 Revenue Streams

| Stream | Model | Year 1 | Year 2 | Year 3 |
|--------|-------|--------|--------|--------|
| **Subscriptions** (live) | Premium ETB 700 / Pro ETB 1,500 per month (USD $9/$19 outside Ethiopia; Normal no longer sold; one small website is free); Enterprise custom (`backend/lib/subscriptionPlans.ts`, decision 2026-10-16) | Pending rebuild | Pending rebuild | Pending rebuild |
| **Template Marketplace** | Not built (concept) | — | — | — |
| **Featured Placement** | Not built (concept) | — | — | — |
| **Transaction Fees** | Retired: 0% commission, no customer funds held | — | — | — |
| **Developer Subscriptions** | Not built (concept) | — | — | — |
| **Total ARR** | | **Pending owner rebuild** | | |

### 2.2 Revenue Quality Metrics

| Metric | Target | Rationale |
|--------|--------|-----------|
| **Recurring %** | >80% | Predictability, valuation |
| **Net Revenue Retention** | >110% | Expansion > churn |
| **Gross Margin** | >80% | SaaS benchmark |
| **LTV:CAC** | >18:1 | Capital efficiency |
| **Payback Period** | <12 months | Cash flow health |

---

## 3. Unit Economics (history, do not use)

### 3.1 Per Business (Steady State Year 3)

| Metric | Value | Calculation |
|--------|-------|-------------|
| **Avg Plan** | Pending | Recompute from a real paying-customer mix across Premium/Pro (ETB 700/1,500), with businesses on Free counted at 0 |
| **Marketplace Attach** | — | Not applicable: no marketplace built |
| **Avg Marketplace Spend** | — | Not applicable |
| **Transaction Fees** | $0 | 0% commission |
| **Total ARPU** | **Pending** | Subscription revenue only |
| **LTV (3-yr, 90% retention)** | **Pending** | ARPU × (1 / (1 - retention)) × margin, once ARPU is measured |

### 3.2 Acquisition Costs

| Channel | CAC | Volume | Notes |
|---------|-----|--------|-------|
| **Organic/Viral** | $0 | 60% | Business-led, customer-to-maker |
| **Referral Program** | $15 | 20% | $15 credit each side |
| **Content/SEO** | $30 | 15% | Long-tail, compounding |
| **Paid Social** | $45 | 5% | Lookalike from purchasers |
| **Blended CAC** | **$9.75** | | Weighted average of the rows above (0.6×0 + 0.2×15 + 0.15×30 + 0.05×45); assumptions unvalidated |

**LTV:CAC:** pending — LTV cannot be computed until ARPU is measured on the live plans.

---

## 4. Cost Structure (history, do not use)

### 4.1 COGS (Direct Costs)

| Category | Year 1 | Year 2 | Year 3 | % of Revenue |
|----------|--------|--------|--------|--------------|
| **Payment Processing** | $12K | $120K | $400K | 3-5% |
| **Infrastructure (Cloud)** | $24K | $100K | $400K | 5-6% |
| **Email/Push/Comm** | $6K | $30K | $120K | 1-2% |
| **Support Tools** | $6K | $18K | $60K | 1% |
| **Total COGS** | **$48K** | **$268K** | **$980K** | **10-12%** |

### 4.2 Operating Expenses (OpEx)

| Category | Year 1 | Year 2 | Year 3 | Notes |
|----------|--------|--------|--------|-------|
| **Engineering** | $300K | $600K | $1.2M | 8→12→20 engineers |
| **Product/Design** | $120K | $240K | $480K | 2→4→6 people |
| **Growth/Marketing** | $180K | $400K | $800K | 3→6→10 people |
| **Sales/BD** | $0 | $120K | $360K | 0→2→4 (Phase 2+) |
| **Ops/Support** | $90K | $180K | $360K | 3→5→8 people |
| **G&A (Legal, Finance, HR)** | $120K | $180K | $300K | |
| **Total OpEx** | **$810K** | **$1.72M** | **$3.2M** | |

### 4.3 Headcount Plan

| Role | Year 1 | Year 2 | Year 3 | Fully Loaded Cost |
|------|--------|--------|--------|-------------------|
| **Engineering** | 8 | 12 | 20 | $75K |
| **Product/Design** | 2 | 4 | 6 | $60K |
| **Growth/Marketing** | 3 | 6 | 10 | $60K |
| **Sales/BD** | 0 | 2 | 4 | $75K |
| **Ops/Support** | 3 | 5 | 8 | $30K |
| **G&A** | 2 | 3 | 4 | $75K |
| **Total** | **21** | **33** | **52** | |

---

## 5. Financial Projections (history, do not use)

### 5.1 P&L Projection (Annual)

> **Pending rebuild.** These figures assume the retired $19/$49/$99 prices plus
> marketplace, featured-placement and transaction-fee revenue that do not exist
> (0% commission, decision 2026-10-16). Do not share them until the owner rebuilds
> the model from the live plans. The infrastructure line ($24K in Year 1) also
> conflicts with FINANCIAL_PROJECTIONS.md (~$400/month; $0 today on free plans).

| Line Item | Year 1 | Year 2 | Year 3 |
|-----------|--------|--------|--------|
| **Revenue** | $230K | $2.05M | $7.7M |
| **COGS** | ($48K) | ($268K) | ($980K) |
| **Gross Profit** | $182K | $1.78M | $6.72M |
| **Gross Margin** | 79% | 87% | 87% |
| **OpEx** | ($810K) | ($1.72M) | ($3.2M) |
| **EBITDA** | ($628K) | $60K | $3.52M |
| **EBITDA Margin** | -273% | 3% | 46% |
| **D&A** | ($24K) | ($48K) | ($96K) |
| **EBIT** | ($652K) | $12K | $3.42M |
| **Tax** | $0 | ($3K) | ($855K) |
| **Net Income** | ($652K) | $9K | $2.57M |

### 5.2 Cash Flow

| Metric | Year 1 | Year 2 | Year 3 |
|--------|--------|--------|--------|
| **Operating Cash Flow** | ($600K) | $200K | $3.2M |
| **CapEx** | ($50K) | ($100K) | ($200K) |
| **Free Cash Flow** | ($650K) | $100K | $3.0M |
| **Cash Balance (EoY)** | $350K | $450K | $3.45M |

---

## 6. Funding Strategy (history, do not use)

### 6.1 Seed Round (Current)

| Term | Detail |
|------|--------|
| **Raise** | $500K |
| **Structure** | SAFE, $4M cap, 20% discount |
| **Use of Funds** | Eng 40%, Growth 30%, Ops 15%, Buffer 15% |
| **Runway** | 18 months (to Series A milestones) |
| **Milestones** | 10K MAU, 500 paid, $25K MRR |

### 6.2 Series A (Month 18)

| Metric | Target |
|--------|--------|
| **MAU** | 100K |
| **Paid Businesses** | 5,000 |
| **MRR** | $125K |
| **Raise** | $3-5M |
| **Valuation** | $15-20M pre |
| **Use** | Multi-country, developer platform, enterprise |

### 6.3 Series B (Month 36)

| Metric | Target |
|--------|--------|
| **MAU** | 500K |
| **Paid Businesses** | 25K |
| **ARR** | $6M+ |
| **Raise** | $15-25M |
| **Valuation** | $60-100M pre |
| **Use** | Multi-region, enterprise, financing products |

---

## 7. Cap Table (Projected) (history, do not use)

> **Illustrative only, arithmetic does not close.** The columns as written sum to
> 92%, 92%, 96.5% and 94%, not 100%. No company is registered yet, so there is no
> cap table; the owner must rebuild this with counsel.

| Holder | Pre-Seed | Post-Seed | Series A | Series B |
|--------|----------|-----------|----------|----------|
| **Founders** | 80% | 68% | 51% | 38% |
| **ESOP** | 10% | 10% | 15% | 15% |
| **Seed Investors** | — | 12% | 9% | 7% |
| **Series A** | — | — | 20% | 15% |
| **Series B** | — | — | — | 18% |
| **Advisors** | 2% | 2% | 1.5% | 1% |
| **Total (actual sum)** | 92% | 92% | 96.5% | 94% |

---

## 8. Key Financial Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| **Slower adoption** | Medium | High | Organic-first GTM, low fixed costs, flexible hiring |
| **Payment failures** | High | Medium | Birr plans are prepaid through Chapa, so a seller must choose to renew: send reminders. Orders are paid seller-direct |
| **AI and hosting use** | Medium | Medium | No monthly AI limit yet: one person at the hourly limit all month costs about $106 (PRICING_RESEARCH.md section 5) |
| **Regulatory changes** | Medium | High | Local lawyer and accountant |
| **Competition (Shopify/WhatsApp)** | High | Medium | Sellers who get real orders, birr prices, help in person. No patents are filed |
| **Talent retention** | High | High | Fair pay, written agreements, shares only after a lawyer sets up the plan |
| **Currency volatility (ETB)** | High | Medium | Review birr prices every 6 months; keep dollar costs low |

---

## 9. Financial Controls

While the founder works alone, use "Controls for now" in [FINANCIAL_CONTROLS.md](FINANCIAL_CONTROLS.md). The table below is for
later, when there is a finance person.

| Control | Frequency | Owner |
|---------|-----------|-------|
| **Monthly Close** | 5th business day | Finance Lead |
| **Budget vs Actual** | Monthly | Founder + Finance |
| **Cash Flow Forecast** | Weekly (13-week rolling) | Finance Lead |
| **Runway Calculation** | Weekly | Founder |
| **Unit Economics Review** | Monthly | Founder + Growth |
| **Cap Table Update** | Per transaction | Founder + Legal |
| **Audit Prep** | Quarterly | Finance Lead |
| **Tax Filings** | Per jurisdiction | Local Accountant |

---

## 10. Banking & Treasury

No company account exists yet: the company is not registered. This is the plan for later.

| Account | Purpose | Institution |
|---------|---------|-------------|
| **Operating (USD)** | Payroll, vendors, OpEx | [Bank] |
| **Operating (ETB)** | Local payroll, vendors | [Ethiopian Bank] |
| **Revenue (USD)** | Stripe payouts | [Bank] |
| **Revenue (ETB)** | Chapa payouts (Telebirr and bank payments come through Chapa) | [Ethiopian Bank] |
| **Treasury (Reserves)** | 6-month runway buffer | Money Market / T-Bills |

**Signing Authority:** see [FINANCIAL_CONTROLS.md](FINANCIAL_CONTROLS.md)

---

## 11. Key Metrics Dashboard (Weekly Review)

Targets changed on 2026-12-31: the old 18 to 1 for seller value came from the retired prices. The model expects 1.9 to 1 in the
normal case, so this line starts red. That is a true warning, not a mistake.

| Metric | Green | Yellow | Red |
|--------|-------|--------|-----|
| **Cash Runway** | >12 months | 6-12 months | <6 months |
| **Monthly Burn** | <Budget | Budget-120% | >120% Budget |
| **MRR Growth** | >15% MoM | 5-15% | <5% |
| **Net Revenue Retention** | >110% | 100-110% | <100% |
| **Gross Margin** | >73% | 60-73% | <60% |
| **CAC Payback** | <12 months | 12-18 months | >18 months |
| **LTV:CAC**, after the cost of free websites | >3:1 | 2-3:1 | <2:1 |

---

*Confidential. For Nodbusiness Technologies internal use only.*
