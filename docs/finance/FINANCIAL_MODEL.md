# Nodbusiness — Finance Strategy & Model

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> **⚠ Model correction (2026-12-05) — read before using any figure here.**
> Current facts: revenue is **business subscriptions only** —
> Premium ETB 700, Pro ETB 1,500 per month (USD $9 / $19 only for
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

> **Newer (2026-12-23):** costs, prices and cases for the paid production app are in
> [PRICING_RESEARCH.md](PRICING_RESEARCH.md), with a model that can be run again.

> **Classification:** Confidential — Internal Use Only
> **Version:** 1.0
> **Last Updated:** 2026-12-05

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

## 1. Financial Vision

> **Build a capital-efficient, high-margin platform that compounds value through network effects — where every business brings customers, every transaction funds growth, and every developer adds leverage.**

---

## 2. Revenue Model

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

## 3. Unit Economics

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

## 4. Cost Structure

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

## 5. Financial Projections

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

## 6. Funding Strategy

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

## 7. Cap Table (Projected)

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
| **Payment failures** | High | Medium | Plan billing via Chapa or Stripe; orders are paid seller-direct with receipt confirmation (no wallet or escrow) |
| **Regulatory changes** | Medium | High | Local counsel, compliance roadmap, SOC2 |
| **Competition (Shopify/WhatsApp)** | High | Medium | Patents, network effects, local-first |
| **Talent retention** | High | High | Equity, mission, compute budget, culture |
| **Currency volatility (ETB)** | High | Medium | Separate ETB and USD plan prices, USD hedging |

---

## 9. Financial Controls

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

| Account | Purpose | Institution |
|---------|---------|-------------|
| **Operating (USD)** | Payroll, vendors, OpEx | [Bank] |
| **Operating (ETB)** | Local payroll, vendors | [Ethiopian Bank] |
| **Revenue (USD)** | Stripe, Flutterwave settlements | [Bank] |
| **Revenue (ETB)** | Chapa, Telebirr settlements | [Ethiopian Bank] |
| **Treasury (Reserves)** | 6-month runway buffer | Money Market / T-Bills |

**Signing Authority:** Dual (Founder + Finance Lead) for >$10K

---

## 11. Key Metrics Dashboard (Weekly Review)

| Metric | Green | Yellow | Red |
|--------|-------|--------|-----|
| **Cash Runway** | >12 months | 6-12 months | <6 months |
| **Monthly Burn** | <Budget | Budget-120% | >120% Budget |
| **MRR Growth** | >15% MoM | 5-15% | <5% |
| **Net Revenue Retention** | >110% | 100-110% | <100% |
| **Gross Margin** | >80% | 70-80% | <70% |
| **CAC Payback** | <12 months | 12-18 months | >18 months |
| **LTV:CAC** | >18:1 | 10-18:1 | <10:1 |

---

*Confidential. For Nodbusiness Technologies internal use only.*