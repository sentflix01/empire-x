# Nodbusiness — Seed Pitch Deck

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

> **Classification:** Confidential — Qualified Investors Only
> **Version:** 1.0
> **Last Updated:** 2026-12-05

---

## Slide 1: Title

```text
NODBUSINESS
The Operating System for African Small Business

Seed Round • $500K • $4M Cap SAFE
```

---

## Slide 2: The Problem

**400M small businesses globally have no professional digital presence.**

| Region | SMBs | Digital Presence | Gap |
|--------|------|------------------|-----|
| **Africa** | 150M | <15% | **127M** |
| **Ethiopia** | 2.5M | <10% | **2.25M** |
| **Kenya** | 1.8M | <20% | **1.4M** |
| **Nigeria** | 4M | <15% | **3.4M** |

**Current solutions fail African businesses:**
- Shopify/Wix: no Chapa, weak support for direct local payment, no local languages
- WhatsApp/Instagram: No ownership, no payments, no discovery
- Marketplaces (Jumia): 15-20% fees, no brand ownership
- Local dev agencies: $2K+, months, no maintenance

---

## Slide 3: The Solution

**Nodbusiness = Showroom Builder + Social Discovery + Unified Commerce**

```text
┌─────────────────────────────────────────────────────────────┐
│  SHOWROOM BUILDER          SOCIAL DISCOVERY        COMMERCE │
│  • 10-min setup            • Social feed     • Direct pay  │
│  • Sections + themes       • Nearby map      • COD         │
│  • PWA + SEO + SSL         • Category search • Receipts    │
│  • PATENT 4 (concept):     • Trending        • Plans via   │
│    data binding (ERP/POS)  • 4-factor ranking  Chapa/Stripe│
└─────────────────────────────────────────────────────────────┘
```

**One platform. One login. Buyers pay sellers directly; Nodbusiness takes 0% commission.**

---

## Slide 4: The Moats (4 Patent Applications Planned)

| Patent | What It Protects | Status |
|--------|------------------|--------|
| **PATENT 1** | AI Dynamic Template Pricing (demand + quality + competition) | Not filed (planned) |
| **PATENT 2** | Quality-Adjusted Revenue Share (70% → 84% for quality) | Not filed (planned) |
| **PATENT 3** | 4-Factor Discovery (social + geo + category + trending) | Not filed (planned) |
| **PATENT 4** | External Data Gateway (ERP/POS live binding + security) | Not filed (planned) |

**Combined:** Only platform with live ERP/POS binding + AI pricing + quality-adjusted economics + social-commerce discovery

---

## Slide 5: Product Demo (Screenshots)

```text
[SCREENSHOT: Showroom Builder - Drag & drop sections]
[SCREENSHOT: Live ERP data binding - PATENT 4]
[SCREENSHOT: Social feed + nearby map discovery]
[SCREENSHOT: Direct order with seller payment details + receipt upload]
[SCREENSHOT: DevOps console - Live error feed, Copilot, Scorecard]
```

---

## Slide 6: Traction

| Metric | Current | Validation |
|--------|---------|------------|
| **Platform** | 57 API route modules; 66 backend and 140 frontend test files, plus Playwright e2e (counts from the repo, 2026-12-05) | Live demo on free hosting; no paying customers yet |
| **TypeScript** | 100% backend, 0 `@ts-nocheck`, 0 lint errors | Code quality |
| **Patents** | 4 applications planned, none filed (FILING_TRACKER.md) | IP protection in progress |
| **Legal** | Company registration pending; trademarks not yet filed | Entity in progress |
| **Security** | OWASP-guided controls, TOTP MFA, audit logging; no SOC 2 or external pen test | Not assessed |

---

## Slide 7: Business Model

| Revenue Stream | Model | Year 3 Projection |
|----------------|-------|-------------------|
| **Subscriptions** (live) | Premium ETB 700 / Pro ETB 1,500 per month (USD $9/$19 outside Ethiopia; Normal no longer sold; one small website is free); Enterprise custom | Pending rebuild of the financial model |
| **Template Marketplace** | Not built (concept) | — |
| **Featured Placement** | Not built (concept) | — |
| **Transaction Fees** | None: 0% commission (platform model decision 2026-10-16) | — |
| **Total** | | Pending owner rebuild |

**Unit Economics:** not yet measured (no paying customers). Earlier LTV/CAC figures were based on retired prices and are withdrawn pending the financial-model rebuild.

---

## Slide 8: Go-to-Market

**Phase 1 (Months 0-12): Business-Led Organic Growth**
- Every showroom = 50+ organic signups (customers follow business)
- "First 500 Free" Pro plan → referral program → viral coefficient >1.4
- Target: 10K MAU, 500 paid; MRR target [removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029]

**Phase 2 (Months 12-24): Marketplace + Paid Acquisition**
- Template marketplace launch (AI-priced, quality-adjusted share)
- Content SEO, paid social (lookalike from purchasers)
- Agency partner channel (20% rev share)
- Target: 100K MAU, 5K paid; MRR target [removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029]

**Phase 3 (Months 24-36): Multi-Country + Enterprise**
- Kenya, Nigeria, Ghana, South Africa (local payment integrations not built)
- Developer platform (templates, widgets, integrations) — roadmap
- Enterprise API, SSO, SLA
- Target: 500K MAU, 25K paid; MRR target [removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029]

---

## Slide 9: Market Size

| Market | TAM | SAM (Year 3) | SOM (Year 3) |
|--------|-----|--------------|--------------|
| **Global SMB Website + Commerce** | $120B | $1.2B | $4.3M ARR |
| **Africa + Diaspora** | $18B | $300M | $4.3M ARR |
| **Ethiopia** | $250M | $50M | $1.5M ARR |
| **Kenya** | $270M | $60M | $1.2M ARR |
| **Nigeria** | $720M | $150M | $1.6M ARR |

**Why Now:**
- Mobile internet in Africa: 20% YoY growth
- Digital payments matured (M-Pesa, Telebirr, Flutterwave)
- First-mover: No platform combines social + commerce + showroom

---

## Slide 10: Competitive Landscape

```text
                    HIGH SOCIAL
                           ▲
                           │
          TELEGRAM        │        WHATSAPP BUSINESS
         (channels)       │       (catalog, chat)
                           │
         ─────────────────┼────────────────────
         LOW COMMERCE     │      HIGH COMMERCE
                           │
                           │
                    INSTAGRAM          SHOPIFY
                   (visual, ads)       (commerce only)
                           │
                           ▼
                     LOW SOCIAL

                     WIX / SQUARESPACE
                    (website builder)
```

**Nodbusiness = ONLY platform in top-right quadrant (High Social + High Commerce + Showroom)**

---

## Slide 11: Team

| Role | Name | Background |
|------|------|------------|
| **CEO / Founder** | [Name] | [1-2 lines: relevant experience, exits, domain expertise] |
| **CTO** | [Name] | [1-2 lines: engineering leadership, scale experience] |
| **Head of Growth** | [Name] | [1-2 lines: African market, viral loops, PLG] |
| **Advisors** | [Names] | [Relevant: African tech, fintech, marketplace, IP] |

---

## Slide 11: Financial Projections

> Pending the owner's rebuild: these figures predate the 2026-10-16 pricing and
> disagree with slide 7, EXECUTIVE_SUMMARY, FINANCIAL_PROJECTIONS and FINANCIAL_MODEL.

| Year | MAU | Paying Businesses | ARR | Gross Margin |
|------|-----|-------------------|-----|--------------|
| **Year 1** | 10K | 500 | [removed 2026-12-09 — NB-028] | [removed 2026-12-09 — NB-028] |
| **Year 2** | 50K | 2,500 | [removed 2026-12-09 — NB-028] | [removed 2026-12-09 — NB-028] |
| **Year 3** | 200K | 10,000 | [removed 2026-12-09 — NB-028] | [removed 2026-12-09 — NB-028] |

> **[removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029].** At the live prices (ETB 100 / 500 / 1,000 a month; USD 1 / 5 / 10 outside Ethiopia, `backend/lib/subscriptionPlans.ts`) the revenue figures that stood here were impossible: 500 paying businesses at "$25,000 MRR" needs $50 per business per month. No replacement figures are given until the owner rebuilds the model at the live prices.

**Path to $10M ARR by Year 5:** a goal, not yet evidenced. The table above predates the 2026-10-16 pricing and is pending the owner's rebuild.

---

## Slide 12: The Ask

| Term | Detail |
|------|--------|
| **Raising** | $500,000 |
| **Structure** | SAFE with $4M valuation cap (or priced equity) |
| **Use of Funds** | Engineering 40% • Growth 30% • Operations 15% • Buffer 15% |
| **Milestones** | 10K MAU → 500 paid → MRR target [removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029] → Series A ready |

---

## Slide 13: Why Nodbusiness Wins

| Unfair Advantage | Evidence |
|------------------|----------|
| **4 patent concepts** | Not filed; drafts only (see `docs/patent/`) |
| **Business-Led Viral Loop** | CAC = $0 (organic), every showroom brings 50+ users |
| **Local Payments Native** | Buyers pay sellers directly (bank transfer, Telebirr, COD); Chapa/Stripe for plan billing |
| **Data Ownership** | Business owns customers, exports anytime |
| **African Market Fit** | Built in Africa, for Africa, by Africans |
| **Quality-Adjusted Economics** | Concept only; no marketplace built |

---

## Slide 14: Appendix — Technical Depth

- **Architecture:** Next.js 16 + Express/TypeScript + PostgreSQL (Supabase in production, Postgres 16 locally) + optional Redis + Socket.IO
- **Security:** Zero-trust, CSP, SSRF-safe gateway, AES-256-GCM vault, audit logs
- **Observability:** DevOps console (Copilot, live errors, scorecard, telemetry)
- **CI/CD:** Blocking gates → workflow_run deploy → health checks (rollback is manual)
- **Testing:** 66 backend + 140 frontend test files + Playwright e2e, run in CI

---

## Slide 15: Contact

```text
[Founder Name] — CEO & Founder
[email@nodbusiness.app] | [Phone] | [LinkedIn]
nodbusiness.app

Confidential. For qualified investors only.
```

---

*Confidential. For Nodbusiness Technologies internal use only.*