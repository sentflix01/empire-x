# Nodbusiness — Investor Relations Folder

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> Last reviewed: 2026-12-30

> **Classification:** STRICTLY CONFIDENTIAL
> **Purpose:** All documents related to raising investment for Nodbusiness Technologies.
> Covers seed funding, equity structure, share sales, term sheets, cap table,
> valuation, pitch materials, and investor communications.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| MAU | Monthly Active Users — unique users active at least once per month |
| MRR | Monthly Recurring Revenue — total subscription revenue in one month |
| ARR | Annual Recurring Revenue — total subscription revenue over 12 months |
| SAFE | Simple Agreement for Future Equity — pre-seed investment instrument |
| VC | Venture Capital — professional investment firm funding high-growth startups |
| CAC | Customer Acquisition Cost — total cost to acquire one paying customer |
| LTV | Lifetime Value — total revenue from one customer over their lifetime |
| TAM | Total Addressable Market — entire global market for the product |
| SAM | Serviceable Addressable Market — portion of TAM you can realistically reach |
| SOM | Serviceable Obtainable Market — realistic market share you can capture |

---

## Folder Structure

```text
docs/investor/
│
├── README.md                          ← This file. Overview and index.
├── FUNDRAISING_STRATEGY.md            ← When to raise, how much, from whom
├── VALUATION_MODEL.md                 ← How the company is valued at each stage
├── EQUITY_AND_CAP_TABLE.md            ← Share structure, ownership percentages
├── INVESTOR_TYPES.md                  ← Angels, VCs, grants — who to approach
│
├── pitch/
│   ├── DECK.md                        ← The deck itself, 12 slides and an appendix
│   ├── PITCH_DECK_OUTLINE.md          ← Slide-by-slide pitch deck structure
│   ├── EXECUTIVE_SUMMARY.md           ← 1-page investor summary
│   └── FINANCIAL_PROJECTIONS.md       ← 3-year revenue and cost model
│
├── legal/
│   ├── TERM_SHEET_GUIDE.md            ← How to read and negotiate term sheets
│   ├── SAFE_AGREEMENT_GUIDE.md        ← SAFE notes (most common for seed)
│   ├── CONVERTIBLE_NOTE_GUIDE.md      ← Convertible notes alternative
│   ├── SHAREHOLDER_AGREEMENT.md       ← What to include, what to avoid
│   └── DUE_DILIGENCE_CHECKLIST.md     ← What investors will request from you
│
└── communications/
    ├── INVESTOR_UPDATE_TEMPLATE.md    ← Monthly update template for investors
    └── INVESTOR_FAQ.md                ← Common investor questions + answers
```

---

## Where the figures come from

One model: `docs/finance/investor-model.mjs`. Tables and assumptions: [pitch/FINANCIAL_PROJECTIONS.md](pitch/FINANCIAL_PROJECTIONS.md).
When it changes, update the executive summary, deck, outline, valuation, strategy, FAQ, due diligence answers and this page.

## Fundraising roadmap (accepted by the owner 2026-12-30)

| Round | When | Amount | Pre-money valuation | Purpose |
|-------|------|--------|-----------|---------|
| **Pre-seed** | After a company exists and a lawyer confirms the structure | $100K | $500K–$1.5M | Company, first sellers, proof of what they pay |
| **Seed** | 10,000 monthly users, 500 published websites, measured income per seller **and** a second source of income that sells | $500K | $2M–$5M | Team and growth |
| **Series A** | Not planned: $25K a month needs about 5,600 paying sellers, more than any case in the model | — | — | — |

The 10,000 monthly users figure is a target set by judgement. The model counts businesses, not buyers.

## Key numbers

| Metric | Today | Normal case, end of year 1 | Year 2 | Year 3 |
|--------|-------|------|------|------|
| Published websites | 0 | 500 | 2,500 | 8,000 |
| Paying businesses | 0 | 30 | 150 | 480 |
| MRR before tax | $0 | $134 | $671 | $2,147 |
| Loss a month | — | $3,330 | $4,193 | $7,694 |

**No break-even on subscriptions alone:** none up to 100,000 businesses in any case. In the normal case a paying seller is worth
about $30 after the cost of free websites, 1.9 times the $16 planned to win one.

**Before anything is sent out:** register the company, fill in the team, replace assumptions with measured numbers where
possible, and have a lawyer review it.

---

*All documents in this folder are confidential.*
*Do not share with anyone outside Nodbusiness Technologies without NDA.*

---

## History (retired figures, do not use)

> Kept for the record under the "keep everything" rule. These figures assume prices and income that do not
> exist (the old $29–$99 plans, a template marketplace, featured placement) or have no source.

## Fundraising Roadmap

| Round | When | Amount | Valuation | Purpose |
|-------|------|--------|-----------|---------|
| **Pre-Seed** | Phase 1 (now) | $50K–$150K | $500K–$1M | Legal, launch, first 1,000 users |
| **Seed** | After 1,000 MAU | $500K–$2M | $3M–$8M | Team, marketing, Phase 2 features |
| **Series A** | After $25K MRR | $3M–$8M | $15M–$30M | Scale, international, mobile app |
| **Series B+** | After $250K MRR | $10M+ | $50M+ | Multi-country, enterprise |

---

## Key Numbers Investors Want

| Metric | Current | Target (Phase 2) | Target (Series A) |
|--------|---------|-----------------|------------------|
| Monthly Active Users | 0 | 10,000 | 50,000 |
| Monthly Recurring Revenue | $0 | [removed 2026-12-09 — NB-028] | [removed 2026-12-09 — NB-028] |
| Paying Businesses | 0 | 500 | 2,500 |
| Published Showrooms | 0 | 500 | 5,000 |
| Gross Margin | — | 75%+ | 80%+ |
| Month-over-Month Growth | — | 20%+ | 15%+ |

> **[removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029].** At the live prices (ETB 100 / 500 / 1,000 a month; USD 1 / 5 / 10 outside Ethiopia, `backend/lib/subscriptionPlans.ts`) the revenue figures that stood here were impossible: 500 paying businesses at "$25,000 MRR" needs $50 per business per month. No replacement figures are given until the owner rebuilds the model at the live prices.
