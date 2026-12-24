# Nodbusiness — Investor Relations Folder

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> Last reviewed: 2026-12-22 (this line only, NB-318: the page was edited in a few lines on 2026-12-05, not checked in full)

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
├── TERM_SHEET_GUIDE.md                ← How to read and negotiate term sheets
├── INVESTOR_TYPES.md                  ← Angels, VCs, grants — who to approach
│
├── pitch/
│   ├── PITCH_DECK_OUTLINE.md          ← Slide-by-slide pitch deck structure
│   ├── EXECUTIVE_SUMMARY.md           ← 1-page investor summary
│   └── FINANCIAL_PROJECTIONS.md       ← 3-year revenue and cost model
│
├── legal/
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

---

*All documents in this folder are confidential.*
*Do not share with anyone outside Nodbusiness Technologies without NDA.*
