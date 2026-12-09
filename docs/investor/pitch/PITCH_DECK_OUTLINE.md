# Nodbusiness — Pitch Deck Outline

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> **⚠ Model correction (2026-12-05) — read before using any figure here.**
> Current facts: revenue is **business subscriptions only** — Normal ETB 100,
> Premium ETB 500, Pro ETB 1,000 per month (USD $1 / $5 / $10 only for
> businesses outside Ethiopia), Enterprise custom (`backend/lib/subscriptionPlans.ts`).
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

> Last reviewed: 2026-12-05

> **Classification:** Confidential
> **Format:** 10–12 slides. Clear. Visual. No walls of text.
> **Rule:** Every slide answers one question an investor is thinking.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| MAU | Monthly Active Users — unique users active at least once per month |
| MRR | Monthly Recurring Revenue — total subscription revenue in one month |
| ARR | Annual Recurring Revenue — total subscription revenue over 12 months |
| TAM | Total Addressable Market — entire global market for the product |
| SAM | Serviceable Addressable Market — portion of TAM you can realistically reach |
| SOM | Serviceable Obtainable Market — realistic market share you can capture |
| CAC | Customer Acquisition Cost — total cost to acquire one paying customer |
| LTV | Lifetime Value — total revenue from one customer over their lifetime |
| SAFE | Simple Agreement for Future Equity — pre-seed investment instrument |
| VC | Venture Capital — professional investment firm |
| SMB | Small and Medium-sized Business |
| CAGR | Compound Annual Growth Rate |
| AI | Artificial Intelligence |
| UI | User Interface |

---

## The 12 Slides (In Order)

---

### Slide 1 — Cover

**Question investor is thinking:** "What is this company?"

```text
Content:
  • Company name: Nodbusiness
  • Tagline: "The Global Superapp — Social. Commerce. Services."
  • Logo (globe with connected briefcase nodes — brand/BRAND_BOOK.md)
  • Founder name
  • Contact: [email]
  • Date

Design notes:
  • Dark gradient background (primary blue to accent purple)
  • Crown logo centered
  • Clean, premium feel
  • Less is more
```

---

### Slide 2 — The Problem

**Question investor is thinking:** "Is this a real, painful problem?"

```text
Content:
  • Headline: "Small businesses worldwide are invisible online"

  3 statistics:
    → 400 million small businesses globally have no digital presence
    → Building a website costs $2,000–$10,000 and takes months
    → 80% of small businesses in emerging markets rely on WhatsApp
      and word-of-mouth — they can't be found online

  One powerful visual: Show the gap between "business exists"
  and "business is discoverable online"

Key message: The problem is real, large, and painful.
```

---

### Slide 3 — The Solution

**Question investor is thinking:** "Does this solution actually solve it?"

```text
Content:
  • Headline: "Nodbusiness — Professional business presence in 10 minutes"

  3 key points:
    → Any business builds a showroom (mini-website) with no coding
    → Customers discover it through a social feed + map + search
    → Buyers and sellers connect, communicate, and transact — all in one platform

  Visual: Screenshot of the Nodbusiness app showing a published showroom
  + the feed discovery experience

Key message: Simple to build. Easy to discover. Complete for users.
```

---

### Slide 4 — Product Demo (The "Wow" Slide)

**Question investor is thinking:** "Does this actually work?"

```text
Content:
  • 3–4 key screenshots showing the product in action:
    1. Showroom builder (business view — creating a professional page)
    2. Published showroom (customer view — how it looks)
    3. Social feed (discovery — finding businesses)
    4. Marketplace / checkout (commerce flow)

  Or: Embed a 60-second product demo video

Key message: This is real, it's built, and it works.
```

---

### Slide 5 — Market Size

**Question investor is thinking:** "Is this market big enough to matter?"

```text
Content:
  • TAM: $24B — Global SMB website builder + marketplace platform market
  • SAM: $1.2B — Africa + diaspora digital tools addressable market
  • SOM: $12M ARR — Realistic 5-year capture (1% of SAM)

  Visual: Three concentric circles (TAM → SAM → SOM)
  
  Supporting context:
    → 150 million+ SMBs in Africa
    → 3 billion+ people without professional business presence online
    → 28% CAGR in African digital commerce market

Key message: Massive market, fast growing, underserved by incumbents.
```

---

### Slide 6 — Business Model

**Question investor is thinking:** "How does this make money?"

```text
Content:
  Headline: "Simple subscriptions; sellers keep 100% of their sales"

  Live today: Subscriptions (backend/lib/subscriptionPlans.ts)
    • No free business tier (unsubscribed drafts are deleted after 3 days)
    • Normal: ETB 100/month (USD $1 outside Ethiopia)
    • Premium: ETB 500/month (USD $5)
    • Pro: ETB 1,000/month (USD $10)
    • Enterprise: custom
    • 0% commission: buyers pay sellers directly

  Concepts, not built (label them as roadmap if shown at all):
    • Template marketplace
    • Featured placement

  Visual: Plan table

Key message: One live revenue stream; others are roadmap.
```

---

### Slide 7 — Traction

**Question investor is thinking:** "Is anyone actually using this?"

```text
Content:
  • Show your best numbers. Be honest about stage.

  Pre-launch (current):
    → "Live demo platform: 92 migrations, 66 backend and 140 frontend test files in CI" (re-count before pitching)
    → "X people on waitlist" (build this before pitching)
    → "[N] provisional patents filed": say this only once FILING_TRACKER.md
      shows them filed; today none are
    → "Trademark filed in [country]": same rule; today none is filed
    → "LOIs from [X] businesses interested in paying"

  After Phase 1 launch:
    → MAU: X,XXX users
    → Showrooms published: XXX
    → Week-over-week growth: X%
    → Top showroom: X views

  Visual: Chart showing growth curve (even if small, show direction)

Key message: Early but moving fast. Here's the evidence.
```

---

### Slide 8 — Competition

**Question investor is thinking:** "Why won't Shopify or Wix just copy this?"

```text
Content:
  Headline: "Existing solutions don't serve this market"

  2×2 matrix:
    Y-axis: Social Layer (low → high)
    X-axis: Commerce Layer (low → high)
    
    Bottom-left (low social, low commerce): N/A
    Top-left (high social, low commerce): Facebook, Instagram
    Bottom-right (low social, high commerce): Shopify, Wix, Squarespace
    Top-right (high social, high commerce): NODBUSINESS ← only one here

  Key differentiators:
    ✓ Combines social discovery + direct-order commerce + showroom builder
    ✓ Built for emerging markets (direct local payment, Amharic UI in progress)
    ✓ 0% commission: sellers keep their revenue
    (Template marketplace and patents: concepts only; do not claim them)

Key message: We're not competing — we're creating a new category.
```

---

### Slide 9 — Go-To-Market Strategy

**Question investor is thinking:** "How will you get users and customers?"

```text
Content:
  Headline: "Phase 1: Network effect engine"

  Channel 1: Business-led growth
    → Every showroom a business publishes is a landing page
    → Business shares link with their customers → customers join
    → 1 business brings average 50 customers to platform

  Channel 2: Referral program
    → Users refer others → both get rewards
    → Target: 1 user refers 1.5 others (viral coefficient 1.5)

  Channel 3: Creator partnerships
    → 50–100 content creators get Beta Pioneer access
    → Their content drives organic user acquisition
    → 0 paid marketing in Phase 1

  Phase 2 paid channels:
    → App store optimization (ASO)
    → LinkedIn ads targeting business owners
    → Google Ads targeting "website builder" + location keywords

Key message: Organic growth in Phase 1. Paid acquisition scales in Phase 2.
```

---

### Slide 10 — Team

**Question investor is thinking:** "Can this team execute?"

```text
Content:
  Headline: "The team that built and will scale Nodbusiness"

  For each team member (include photo if possible):
    • Name + title
    • 1–2 lines: most relevant experience
    • Logos of notable companies/schools

  Key credibility signals:
    → Technical founder who built the platform (quote current test and migration counts from the repo; 91 migration files on 2026-12-05)
    → Industry experience in tech / business
    → Relevant network in target market

  If advisors are on board:
    → Show advisor photos + affiliations
    → "Advised by [Notable person] from [Company]"

  If hiring with this round:
    → "Will hire: [Role] with this funding"

Key message: Right team for this market. Execution already proven.
```

---

### Slide 11 — Financials

**Question investor is thinking:** "Do they understand their numbers?"

```text
Content:
  3-year forecast (simple table):

  | Metric          | Year 1  | Year 2   | Year 3   |
  |-----------------|---------|----------|----------|
  | Users (MAU)     | 10,000  | 50,000   | 200,000  |
  | Paying biz      | 500     | 2,500    | 10,000   |
  | MRR             | [removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029] |
  | ARR             | [removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029] |
  | Gross margin    | 75%     | 78%      | 82%      |
  | Team size       | 5       | 15       | 35       |

  Key unit economics:
    → [removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029]
      (the LTV used a $29 average plan; the live plans are ETB 100 / 500 / 1,000, USD 1 / 5 / 10)

Key message: [removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029]
```

---

### Slide 12 — The Ask

**Question investor is thinking:** "What do they want from me?"

```text
Content:
  Headline: "Raising $[X] to reach [milestone]"

  Raise: $[500,000]
  Valuation: $[4,000,000] pre-money
  Equity: [11.1%]
  Structure: [SAFE with $4M cap / Priced seed round]
  Minimum check: $[25,000]

  Use of funds (pie chart or simple list):
    Engineering & product:    40%  ($200,000)
    Marketing & growth:       30%  ($150,000)
    Operations & legal:       15%  ($75,000)
    Buffer:                   15%  ($75,000)

  Milestones this funding achieves:
    ✓ 10,000 MAU
    ✓ 500 paid businesses
    ✓ MRR target [removed 2026-12-09: not supported by evidence — see audit NB-028/NB-029]
    ✓ Phase 2 roadmap item chosen (developer marketplace is a concept, not built)
    ✓ Series A ready in 18 months

Key message: Specific amount. Clear milestones. Ready to execute.
```

---

## Pitch Deck Design Rules

```text
✅ Maximum 12 slides (most investors spend < 3 minutes on a deck)
✅ One key message per slide
✅ Large visuals, minimal text (< 30 words per slide)
✅ Consistent branding (Nodbusiness colors, font)
✅ High-resolution images and screenshots
✅ Footer on every slide: "Nodbusiness Technologies — Confidential"
✅ Page numbers on every slide

❌ No Comic Sans or Times New Roman
❌ No bullet points with 8+ items
❌ No charts without labels
❌ No jargon that needs explaining
❌ No promises you cannot substantiate with data
```

## Tools to Build the Deck

| Tool | Cost | Quality |
|------|------|---------|
| Figma (figma.com) | Free | Professional, pixel-perfect |
| Canva (canva.com) | Free/paid | Fast, many templates |
| PowerPoint | Paid | Standard, widely accepted |
| Google Slides | Free | Shareable link, easy to update |
| Pitch.com | Free | Purpose-built for pitch decks |

**Recommended:** Build in Figma or Canva for maximum visual quality.
Export as PDF for sending. Keep source file for live presentations.

---

*This document is confidential — for internal use only.*
