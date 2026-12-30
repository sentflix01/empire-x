# Nodbusiness — Seed Pitch Deck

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

> **Classification:** Confidential — Qualified Investors Only
> **Version:** 2.0
> **Last Updated:** 2026-12-30

---

12 slides, then an appendix to use only when asked. Replace every [bracket] before sending.

## Slide 1: Title

```text
NODBUSINESS
A website, buyers and orders for African small businesses

Pre-seed • $100,000
[Founder name] | [email] | [date]
```

## Slide 2: The problem

**More than half of the small businesses in Addis Ababa use no digital tool.**

- About 153,000 small businesses in the city ([Shega](https://shega.co/news/more-than-half-of-addis-ababas-mses-likely-operate-without-digital-tools-study-shows))
- An agency website costs about ETB 20,000–24,000
- Telegram and Facebook are free, but the seller owns no website there

## Slide 3: The solution

**One place to build a website, be found, and take orders.**

| Website builder | Discovery | Direct orders |
|---|---|---|
| Ready sections, no code | Business feed, nearby map, search | Bank transfer, Telebirr or cash, straight to the seller |

## Slide 4: Product demo

```text
[SCREENSHOT: website builder]
[SCREENSHOT: a published website on a phone]
[SCREENSHOT: business feed and nearby map]
[SCREENSHOT: a direct order with the seller's payment details]
```

## Slide 5: Where we are

| | Today (30 December 2026) |
|---|---|
| Product | Built, live as a demo |
| Paying customers | 0 |
| Interviews and letters of intent | [number: do these before pitching] |
| Company | Registration pending |
| Patents and trademarks | None filed |

## Slide 6: Business model

**Sellers keep 100% of their sales. We earn from subscriptions.**

| Free | Premium | Pro | Enterprise |
|---|---|---|---|
| 1 website, 50 products | ETB 700 a month | ETB 1,500 a month | By agreement |

Outside Ethiopia: $9 and $19. In the normal case a paying seller leaves about $1.83 a month after tax, fee, hosting and the free
websites beside it (estimate).

## Slide 7: How we reach sellers

- Visit shops, hotels and restaurants that need orders or bookings, starting in Addis Ababa
- Referrals (points for both sides, built), Telegram, trade associations
- $1,000 a month to learn which channel works. Year 1 is about $350 for each new paying seller; the target is $16 or less

## Slide 8: Market

| Group | Businesses | If all paid, a year | First goal |
|---|---|---|---|
| Small businesses in Addis Ababa | 153,000 | $8.2M | 6% paying: about $490K a year |
| Telebirr merchants in Ethiopia | 440,100 | $23.6M | 1% paying: about $236K a year |

The two groups overlap. Other countries come later and are not counted.

## Slide 9: Competition

| | Own website | Buyers can find you inside it | Local birr price |
|---|---|---|---|
| Telegram, Facebook | No | Yes | Free |
| Wix, Shopify | Yes | Little | No |
| Ethio Telecom web builder | Yes | [check] | Yes |
| Jiji Ethiopia | No | Yes | Free to post |
| **Nodbusiness** | **Yes** | **Yes** | **Yes** |

Our real competitor is "free". We must bring buyers, not only a website.

## Slide 10: Team

| Role | Name | Background |
|---|---|---|
| Founder and CEO | [name] | [1–2 lines] |
| First hire with this money | [role] | — |
| Advisors | [names, only with their permission] | [1 line] |

## Slide 11: Three-year projection

| End of year 3 | Businesses | Paying | ARR | Money needed for three years |
|---|---|---|---|---|
| Bad | 1,500 | 45 | $2,415 | $138K |
| **Normal** | **8,000** | **480** | **$25,765** | **$167K** |
| Good | 25,000 | 2,500 | $134,192 | $231K |

**Subscriptions alone do not cover a team or break even at any size we tested. This round tests what else sellers will pay for:** Enterprise contracts,
paid set-up help, sellers abroad.

## Slide 12: The ask

| | Terms |
|---|---|
| Raising | $100,000 pre-seed |
| Valuation | $500,000–$1,500,000 pre-money, to be agreed |
| Structure | Depends on the company's country; a lawyer decides (SAFE, note or shares) |
| Use, 18 months | Team $36K • Marketing $18K • Legal $15K • Hosting $7K • Buffer $24K |
| Goal | 500 websites, 10,000 monthly users, proven income per seller |

---

## Appendix A: Technical depth

- Next.js, Express with TypeScript, PostgreSQL, optional Redis, Socket.IO
- 69 API route files, 289 backend and 296 frontend test files (counted 30 December 2026; count again before sending)
- Two-factor sign-in and audit logs. No outside security test or SOC 2 report yet

## Appendix B: Ideas on paper only

Four patent concepts are drafted and **none is filed**. A template marketplace and featured placement are not built. Do
not show these as assets.

---

*Confidential.*

---

## History (retired figures, do not use)

> Kept for the record under the "keep everything" rule. These figures assume prices and income that do not
> exist (the old $29–$99 plans, a template marketplace, featured placement) or have no source.

## Old slide 1: Title

```text
NODBUSINESS
The Operating System for African Small Business

Seed Round • $500K • $4M Cap SAFE
```

---

## Old slide 2: The Problem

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

## Old slide 3: The Solution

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

## Old slide 4: The Moats (4 Patent Applications Planned)

| Patent | What It Protects | Status |
|--------|------------------|--------|
| **PATENT 1** | AI Dynamic Template Pricing (demand + quality + competition) | Not filed (planned) |
| **PATENT 2** | Quality-Adjusted Revenue Share (70% → 84% for quality) | Not filed (planned) |
| **PATENT 3** | 4-Factor Discovery (social + geo + category + trending) | Not filed (planned) |
| **PATENT 4** | External Data Gateway (ERP/POS live binding + security) | Not filed (planned) |

**Combined:** Only platform with live ERP/POS binding + AI pricing + quality-adjusted economics + social-commerce discovery

---

## Old slide 5: Product Demo (Screenshots)

```text
[SCREENSHOT: Showroom Builder - Drag & drop sections]
[SCREENSHOT: Live ERP data binding - PATENT 4]
[SCREENSHOT: Social feed + nearby map discovery]
[SCREENSHOT: Direct order with seller payment details + receipt upload]
[SCREENSHOT: DevOps console - Live error feed, Copilot, Scorecard]
```

---

## Old slide 6: Traction

| Metric | Current | Validation |
|--------|---------|------------|
| **Platform** | 57 API route modules; 66 backend and 140 frontend test files, plus Playwright e2e (counts from the repo, 2026-12-05) | Live demo on free hosting; no paying customers yet |
| **TypeScript** | 100% backend, 0 `@ts-nocheck`, 0 lint errors | Code quality |
| **Patents** | 4 applications planned, none filed (FILING_TRACKER.md) | IP protection in progress |
| **Legal** | Company registration pending; trademarks not yet filed | Entity in progress |
| **Security** | OWASP-guided controls, TOTP MFA, audit logging; no SOC 2 or external pen test | Not assessed |

---

## Old slide 7: Business Model

| Revenue Stream | Model | Year 3 Projection |
|----------------|-------|-------------------|
| **Subscriptions** (live) | Premium ETB 700 / Pro ETB 1,500 per month (USD $9/$19 outside Ethiopia; Normal no longer sold; one small website is free); Enterprise custom | Pending rebuild of the financial model |
| **Template Marketplace** | Not built (concept) | — |
| **Featured Placement** | Not built (concept) | — |
| **Transaction Fees** | None: 0% commission (platform model decision 2026-10-16) | — |
| **Total** | | Pending owner rebuild |

**Unit Economics:** not yet measured (no paying customers). Earlier LTV/CAC figures were based on retired prices and are withdrawn pending the financial-model rebuild.

---

## Old slide 8: Go-to-Market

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

## Old slide 9: Market Size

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

## Old slide 10: Competitive Landscape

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

## Old slide 11: Team

| Role | Name | Background |
|------|------|------------|
| **CEO / Founder** | [Name] | [1-2 lines: relevant experience, exits, domain expertise] |
| **CTO** | [Name] | [1-2 lines: engineering leadership, scale experience] |
| **Head of Growth** | [Name] | [1-2 lines: African market, viral loops, PLG] |
| **Advisors** | [Names] | [Relevant: African tech, fintech, marketplace, IP] |

---

## Old slide 11: Financial Projections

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

## Old slide 12: The Ask

| Term | Detail |
|------|--------|
| **Raising** | $500,000 |
| **Structure** | SAFE with $4M valuation cap (or priced equity) |
| **Use of Funds** | Engineering 40% • Growth 30% • Operations 15% • Buffer 15% |
| **Milestones** | 10K MAU → 500 paid → MRR target [removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029] → Series A ready |

---

## Old slide 13: Why Nodbusiness Wins

| Unfair Advantage | Evidence |
|------------------|----------|
| **4 patent concepts** | Not filed; drafts only (see `docs/patent/`) |
| **Business-Led Viral Loop** | CAC = $0 (organic), every showroom brings 50+ users |
| **Local Payments Native** | Buyers pay sellers directly (bank transfer, Telebirr, COD); Chapa/Stripe for plan billing |
| **Data Ownership** | Business owns customers, exports anytime |
| **African Market Fit** | Built in Africa, for Africa, by Africans |
| **Quality-Adjusted Economics** | Concept only; no marketplace built |

---

## Old slide 14: Appendix — Technical Depth

- **Architecture:** Next.js 16 + Express/TypeScript + PostgreSQL (Supabase in production, Postgres 16 locally) + optional Redis + Socket.IO
- **Security:** Zero-trust, CSP, SSRF-safe gateway, AES-256-GCM vault, audit logs
- **Observability:** DevOps console (Copilot, live errors, scorecard, telemetry)
- **CI/CD:** Blocking gates → workflow_run deploy → health checks (rollback is manual)
- **Testing:** 66 backend + 140 frontend test files + Playwright e2e, run in CI

---

## Old slide 15: Contact

```text
[Founder Name] — CEO & Founder
[email@nodbusiness.app] | [Phone] | [LinkedIn]
nodbusiness.app

Confidential. For qualified investors only.
```

---

*Confidential. For Nodbusiness Technologies internal use only.*