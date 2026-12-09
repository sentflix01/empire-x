# Nodbusiness — Patent Strategy

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> **Classification:** Confidential — Internal Use Only
> **Last Updated:** 2026-12-05
>
> **⚠ Internal conflict, owner to resolve with counsel:** the Phase 1 timeline below files
> three provisionals with Patent 1 "most critical", while §2.5 says to file Patents 4 and 3
> first and keep the unbuilt Patents 1–2 undisclosed. §4 says to file before any investor
> pitch, but the deck already presents these inventions; nothing is filed. Follow §2.5 and
> hold investor disclosure of unfiled inventions until counsel advises.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| IP | Intellectual Property — patents, trademarks, copyrights, trade secrets |
| USPTO | United States Patent and Trademark Office — US government patent filing body |
| PCT | Patent Cooperation Treaty — international patent application covering 157 countries |
| NDA | Non-Disclosure Agreement — confidentiality contract |
| EIPA | Ethiopian Intellectual Property Authority — Ethiopian trademark and patent office |
| EIPO | Ethiopian Intellectual Property Office — alternate name for EIPA |
| WIPO | World Intellectual Property Organization — UN agency managing international IP treaties |
| ARIPO | African Regional Intellectual Property Organization — covers 22 African countries |
| EPO | European Patent Office — EU patent filing body |
| KIPI | Kenya Industrial Property Institute — Kenyan trademark and patent office |
| AI | Artificial Intelligence |
| SaaS | Software as a Service — subscription software delivered over the internet |

---

## 1. Why File Patents

Patent protection for Nodbusiness serves three purposes:

1. **Offense** — Stop competitors from copying and commercializing your specific
   technical methods (AI pricing, revenue share algorithm, discovery method).

2. **Defense** — If a large competitor (Shopify, Wix) sues you for patent
   infringement, having your own patents gives you leverage to cross-license
   or negotiate rather than simply surrendering.

3. **Valuation** — Investors and acquirers pay significantly more for companies
   with granted patents. A patent portfolio signals defensible technology.

---

## 2. What Is Patentable at Nodbusiness

### Rule: Patents protect methods and systems, not ideas.

The question is not "is this a good idea?" but "does this describe a specific
technical process that is new and non-obvious?"

### Patentable Inventions Identified

**Patent 4 — Section Composition Bound to Tenant-Registered External Data Sources (FLAGSHIP)**
The platform's defining feature: a non-technical tenant composes their public website from
pre-defined visual sections, and binds any section to **an external REST endpoint the tenant
registers themselves** via declarative field mappings — with the platform performing encrypted
per-tenant credential vaulting (AES-256-GCM), SSRF-safe server-side fetching (private-range
blocklist, redirect rejection), per-tenant-per-section quotas, per-source TTL caching, and
per-attempt health telemetry, inside a social-commerce platform where each generated site is
tied to the tenant's social identity.

*Why it's patentable:* The closest art either generates layouts from platform-internal data
(Wix US9747258/US11874813/US10685080) or binds components to a schema in the vendor's own
datastore (US12596558). None teaches live render-time binding of visual sections to
tenant-registered third-party endpoints through a secured egress gateway with health records.
Full draft: `provisional/PATENT_4_SECTION_DATA_BINDING.md`. Risk: MEDIUM (combination claim).

**Patent 1 — AI Dynamic Template Pricing Method**
The system continuously monitors demand signals (view count, install rate, retention)
combined with quality signals (user ratings, accessibility scores) and a competition
factor (how many businesses exist in the same category), then applies a weighted
algorithm to adjust template prices automatically without manual intervention.

*Why it's patentable:*
No existing platform dynamically prices digital templates based on simultaneous
analysis of demand, quality, and competitive density. Shopify, Wix, and Squarespace
all use fixed pricing. This method is novel and non-obvious.

**Patent 2 — Developer Revenue Share Quality-Adjustment System**
A system for calculating and distributing revenue in a template marketplace where
a developer's revenue share percentage is dynamically adjusted based on a quality
score derived from user ratings, accessibility compliance, performance metrics,
and retention rate — rather than a fixed split.

*Why it's patentable:*
Apple App Store, Google Play, and Shopify App Store all use fixed revenue splits
(70/30 or 85/15). Quality-adjusted dynamic revenue sharing has not been
implemented or patented by any major marketplace.

**Patent 3 — Combined Social-Commerce Showroom Discovery Method**
A method for ranking and presenting business showrooms to users that combines:
(a) social graph signals (who the user follows and their engagement patterns),
(b) geographic proximity (GPS distance to business),
(c) category taxonomy matching (business type aligned to user interest history), and
(d) real-time trending signals from the social feed —
into a single unified discovery score.

*Why it's patentable:*
No platform currently combines all four signals into a unified discovery algorithm
for business showrooms. Google Maps uses proximity. LinkedIn uses social graph.
Shopify has no social layer. The four-factor combination is novel.

---

## 3. What Is NOT Patentable

Avoid wasting money on these:

| Claim | Why Not Patentable |
|-------|-------------------|
| "A platform combining social and commerce" | Too broad, abstract idea |
| "A showroom builder with templates" (generic) | Functional feature, already exists conceptually — **but the specific external-data-binding method IS claimed as Patent 4** |
| "A marketplace where developers earn revenue" | Abstract business method |
| "AI-generated product descriptions" | OpenAI, Google, and others already patented AI content generation broadly |
| "A wallet for digital payments" | Mobile payment patents are saturated |

---

## ⚠️ Section 2.5 — Public Disclosure Status (HIGH RISK — read before anything else)

**The platform is already publicly live.** Consequences under 35 U.S.C. §102:

- The **US one-year grace period** started when each feature first became publicly
  available. Every day without a provisional filing narrows what can still be claimed.
- **Absolute-novelty jurisdictions (EU, China, and most others) are likely already lost**
  for anything disclosed before filing — plan US-first; do not budget for EU/CN on these.
- Actions this forces, in order:
  1. File Patent 4 + Patent 3 provisionals **immediately** (they cover live features).
  2. For Patents 1–2 (template pricing / revenue share): these are **not yet built or
     disclosed** — keep them undisclosed until filed; they are the safest claims in the set.
  3. Never publish marketing copy describing gateway internals, mapping heuristics, or
     ranking formulas before filing.

---

## 4. Filing Strategy

### Phase 1 — Before Launch (DO THIS FIRST)

**File: 3 Provisional Patent Applications at USPTO**

A provisional patent application:
- Establishes your priority date immediately
- Costs $320 (micro entity) per application
- Gives you "Patent Pending" status
- Gives you 12 months to file the full utility application
- Does NOT require claims (just a description)
- Easier and faster to draft than a full application

```text
Cost estimate for 3 provisionals (with attorney):
  → Attorney drafting: $1,500–3,000 each
  → USPTO fees: $320 each (micro entity rate)
  → Total: $5,500–10,000 for all 3
  → Timeline: Can be filed within 2–4 weeks
```

**Critical:** File BEFORE any public launch, demo, investor pitch, or press coverage.
Under US patent law (35 USC § 102), public disclosure starts a 1-year clock.
After 12 months of public disclosure without a patent filing, you LOSE patent rights.

### Phase 2 — After Launch / When Funded

**Upgrade to Full Utility Patents**

Within 12 months of the provisional filing:
- File full utility patent applications (or PCT international application)
- Must include: detailed description, drawings, and formal claims
- Claims define the exact scope of your protection
- Requires a registered patent attorney (USPTO requires this)

```text
Cost estimate for 3 full utility patents:
  → Attorney: $8,000–15,000 each
  → USPTO fees: $1,600–3,000 each
  → Total: $30,000–55,000 for all 3
  → Timeline: 2–3 years to grant
```

### Phase 3 — International Protection

After US utility patents are filed, consider:

**PCT Application (Patent Cooperation Treaty)**
- One application filed at WIPO covers 157 countries
- Gives you 30 months to decide which countries to pursue nationally
- Cost: $3,000–5,000 + $1,500–3,000 per country national phase entry

**Priority Countries for Nodbusiness:**
1. USA (USPTO) — already covered in Phase 1/2
2. Ethiopia (EIPO) — home market
3. Kenya (KIPI) — East Africa gateway
4. Nigeria (Patents & Designs Registry) — West Africa largest market
5. European Union (via EPO) — unified coverage for 38 countries
6. India (Patent Office, Mumbai) — 1.4 billion people

---

## 5. Trade Secret Strategy (Alternative/Complement to Patents)

For the AI pricing algorithm specifically, trade secret protection may be MORE
valuable than a patent because:

| Factor | Patent | Trade Secret |
|--------|--------|-------------|
| Duration | 20 years from filing | Forever (as long as kept secret) |
| Cost | $30,000–55,000 | $0 (just NDA + access control) |
| Disclosure | Must disclose publicly when granted | Never disclosed |
| Coverage | Only in countries where filed | Global (through contract law) |
| Risk | Expires. Competitors can design around it. | Risk: independent discovery |

**Decision:** Use BOTH.
- File provisional patent (establishes priority, "Patent Pending" signal)
- Simultaneously protect as trade secret (limit access, NDA everyone)
- If competitor independently creates the same algorithm, patent wins.
- If algorithm stays secret, trade secret protection is perpetual.

---

## 6. Competitive Patent Landscape

### Known Patents to Watch

| Company | Patent Areas | Risk to Nodbusiness |
|---------|-------------|-----------------|
| **Wix** | Dense AI-builder thicket: US9747258, US11874813, US10685080, US11113456, US9436765, EP3593254 + pending (ADI/auto-generation) | **HIGH for any "AI builds your site" claim.** Patent 4 deliberately avoids this space — keep claims on external-data binding + gateway, never on AI layout generation |
| Shopify | Checkout flow, storefront UI | LOW — your UI is different |
| Squarespace | Template design systems | LOW — your templates are data-driven |
| Amazon | Marketplace algorithms | LOW — e-commerce but different context |
| Meta | Social graph ranking (US10867119) | MEDIUM — Patent 3 must stay narrow on the four-factor combination |
| Google | Local search ranking (US9483557), maps | MEDIUM — same as above |
| Enterprise SaaS (US12596558) | No-code tenant UI bound to platform datastore | MEDIUM for builder claims generally — Patent 4's differentiation is the external-endpoint binding; do not drift claims toward generic page building |

### Regular Monitoring

Search these databases quarterly for new filings in your space:
- USPTO Patent Full-Text Database: patents.google.com
- WIPO PatentScope: patentscope.wipo.int
- Search terms: "template marketplace pricing", "developer revenue share algorithm", "social commerce discovery"

---

## 7. Timeline and Milestones

```text
TODAY:
  □ Timestamp codebase on OriginStamp (establishes creation date)
  □ Document all three inventions in this folder (in /provisional/)
  □ Sign NDAs with all developers who have seen the algorithm

BEFORE LAUNCH (within 1 month):
  □ Engage a USPTO-registered patent attorney
  □ File provisional application for Patent 1 (AI Pricing) — MOST CRITICAL
  □ File provisional application for Patent 2 (Revenue Share)
  □ File provisional application for Patent 3 (Discovery Method)

WITHIN 12 MONTHS OF PROVISIONAL:
  □ File full utility patent application or PCT application
  □ Decide which countries to pursue

ONGOING:
  □ Monitor competitor patent filings quarterly
  □ Document all updates to the algorithm (adds to your prior art record)
  □ Renew trade secret protections annually (audit NDA compliance)
```

---

## 8. Finding a Patent Attorney

Requirements for your patent attorney:
- **Must be registered with USPTO** (only registered patent agents/attorneys can file)
- Experience with **software/method patents** specifically
- Ideally has filed patents for marketplace or platform companies
- International filing experience (PCT, EPO)

Resources to find one:
- USPTO Attorney/Agent Search: www.uspto.gov/learning-and-resources/patent-and-trademark-practitioners
- Ask your IP attorney for referral to a patent specialist
- LinkedIn: search "patent attorney software USPTO"
- Martindale-Hubbell directory: www.martindale.com

Expected cost for initial consultation: $300–500 (1–2 hours).
Get quotes from at least 3 attorneys before engaging one.

---

*This document is confidential and intended for Nodbusiness Technologies internal use only.*
*Consult a licensed patent attorney before filing any application.*
