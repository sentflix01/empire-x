# Nodbusiness — Patent & Intellectual Property Folder

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> Last reviewed: 2026-12-05

> **Purpose:** This folder contains every document related to patent strategy,
> provisional patent drafts, trade secret documentation, and IP protection
> for the Nodbusiness platform.
>
> **Confidentiality:** This entire folder is STRICTLY CONFIDENTIAL.
> Do not share any document from this folder without written authorization
> from Nodbusiness Technologies management.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| IP | Intellectual Property — patents, trademarks, copyrights, and trade secrets |
| USPTO | United States Patent and Trademark Office — US government body for patent and trademark filing |
| PCT | Patent Cooperation Treaty — international patent filing system covering 157 countries |
| NDA | Non-Disclosure Agreement — confidentiality contract |
| EIPA | Ethiopian Intellectual Property Authority — Ethiopian trademark and patent office |
| WIPO | World Intellectual Property Organization — UN agency managing international IP treaties |
| WCAG | Web Content Accessibility Guidelines — international web accessibility standard |

---

## Folder Structure

```text
docs/patent/
│
├── README.md                          ← This file. Overview and index.
│
├── PATENT_STRATEGY.md                 ← Master strategy: what to file, when, how
│
├── TRADE_SECRET_REGISTER.md           ← Official register of all trade secrets
│
├── provisional/
│   ├── PATENT_1_AI_PRICING.md         ← Provisional: AI Dynamic Template Pricing
│   ├── PATENT_2_REVENUE_SHARE.md      ← Provisional: Developer Revenue Share System
│   ├── PATENT_3_DISCOVERY.md          ← Provisional: Social-Commerce Discovery Method
│   └── PATENT_4_SECTION_DATA_BINDING.md ← Provisional: Section Data Binding (the only built invention)
│
├── FILING_PACKAGE.md                  ← What to hand the attorney
├── COMPETITIVE_PATENT_ANALYSIS.md     ← Founder research on competitor patents (not FTO)
│
├── prior_art/
│   └── PRIOR_ART_SEARCH.md           ← Competitor patent search results
│
└── filings/
    └── FILING_TRACKER.md             ← Track every filing, date, status, cost
```

---

## Quick Summary: 4 Inventions to Protect

| # | Invention | Status | Priority |
|---|-----------|--------|----------|
| **4** | **External-Data-Bound Section Composition (the website builder)** — tenant pages composed of sections bound live to tenant-registered external APIs via declarative mappings, secured proxy gateway (SSRF-safe, quota'd), encrypted credential vault, health telemetry | 🔴 Not Filed — **feature is LIVE; §102 grace clock running** | ⭐ CRITICAL #1 |
| 1 | AI Dynamic Template Pricing Method | 🔴 Not Filed (not yet built/disclosed) | HIGH — file before building |
| 2 | Developer Revenue Share Quality-Adjustment | 🔴 Not Filed (not yet built/disclosed) | HIGH — file before building |
| 3 | Social-Commerce Showroom Discovery Method | 🔴 Not Filed | HIGH |

> **Reality check added 2026-08-23:** the app is publicly deployed. For Patents 1–2 that is
> *good* (nothing disclosed yet); for Patent 4 every day without a provisional narrows US
> claimable scope, and EU/CN absolute novelty is likely already gone. File PAT-007 first.

---

## Important Dates

| Event | Date | Notes |
|-------|------|-------|
| Codebase timestamp (OriginStamp) | TBD | Do this TODAY |
| Ethiopian trademark filing (EIPA) | TBD | Establishes priority date |
| Provisional patent filing deadline | US: within the 12-month grace period after the first public disclosure; most other countries: before any public disclosure (absolute novelty). The product is already public, so ask counsel now | Critical |
| Full utility patent deadline | Within 12 months of provisional | Critical |

---

## Key Rule

> **File the provisional patent application BEFORE public launch.**
> The moment Nodbusiness is publicly accessible, competitors can see your
> innovations and file patents on them before you. A provisional application
> filed before launch establishes your priority date.

---

*All documents in this folder are attorney-client privileged when created
with or reviewed by a licensed attorney. Treat all content as confidential.*
