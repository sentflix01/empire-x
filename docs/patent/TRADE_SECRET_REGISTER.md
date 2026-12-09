# Nodbusiness — Trade Secret Register

> **Confidential: do not copy to the production clone.** This is business-confidential
> material (investor, patent, people or finance). Do not share it outside the people who
> need it, and leave the `docs/investor/`, `docs/patent/`, `docs/people/` and
> `docs/finance/` folders out when the production repository is created.
> Proposal to move these folders out of the code repository: `project-brain/DECISIONS.md`,
> entry 2026-12-09 "Business-confidential documents" (Proposed, owner to confirm).

> **Classification:** STRICTLY CONFIDENTIAL — Do Not Distribute
> **Purpose:** Official register of all trade secrets held by Nodbusiness Technologies.
> This document is maintained to establish the existence and value of trade secrets
> in any future legal proceeding.
> **Last Updated:** 25 November 2026

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| NDA | Non-Disclosure Agreement — confidentiality contract all team members must sign |
| IP | Intellectual Property — patents, trademarks, copyrights, trade secrets |
| AI | Artificial Intelligence |
| API | Application Programming Interface — how software systems communicate |
| TRIPS | Agreement on Trade-Related Aspects of Intellectual Property Rights — international IP treaty |
| GDPR | General Data Protection Regulation — EU data privacy law |
| CEO | Chief Executive Officer — company head |
| TS | Trade Secret (used as reference code e.g. TS-1, TS-2) |

---

## What Is a Trade Secret?

A trade secret is any information that:
1. Has commercial value because it is secret
2. Is known only to a limited group of people
3. Is subject to reasonable steps to keep it secret

Trade secrets are protected indefinitely — as long as they remain secret.
They do not require registration or filing fees.
They are protected under the Defend Trade Secrets Act (USA), TRIPS Agreement (international),
and Ethiopian trade secret law.

---

## Trade Secret #1 — AI Dynamic Template Pricing Algorithm

> ⚠️ **Register integrity correction (2026-08-23):** the pricing algorithm described below is
> **NOT YET IMPLEMENTED**. No pricing module exists in `backend/lib/featureFlags.ts` (that file
> is the feature-flag registry) or anywhere else in the codebase. A trade-secret register that
> lists non-existent secrets undermines itself in litigation (DTSA protection requires a *real*
> secret subject to reasonable protective measures). Status corrected to PLANNED; re-date this
> entry on the day the module actually ships, and restrict access from its first commit.

**Date of Creation:** Not yet created — PLANNED (previously misdated "August 2026")
**Creator:** Nodbusiness Technologies
**Location:** To be implemented (proposed: `backend/services/templatePricing.ts`)
**Access Level:** Restricted — CEO + 1 Lead Engineer only; do not implement before PAT-001/PAT-003 provisionals are filed without CEO sign-off
**Register Status:** 🟡 PLANNED — becomes a protectable secret only when it exists under access control

**Description:**
The proprietary algorithm that calculates template prices dynamically based on:
- Real-time demand signals: view count, install rate, 30-day retention rate
- Quality signals: average user rating, accessibility score, performance score
- Competition density: number of active businesses in the same category
- Weighting formula: `price = base × demand_multiplier × quality_multiplier × competition_factor`
- The specific weight values assigned to each signal
- The thresholding logic that prevents price spikes and floors

**Why It Is Valuable:**
No competitor (Shopify, Wix, Squarespace, Telegram) uses this method.
It enables demand-responsive pricing that maximizes both developer revenue and
user satisfaction simultaneously. Replicating it requires significant data
that only Nodbusiness possesses after operating the platform.

**Protection Measures in Place:**
- [ ] Algorithm code stored in access-controlled private repository
- [ ] Only 2 people have access to the pricing module source code
- [ ] All people with access have signed NDA (see NDA register)
- [ ] No algorithm logic exposed to frontend or API responses
- [ ] Access logs enabled on the pricing module
- [ ] Algorithm described in provisional patent application (Patent 1)

**NDA Signatories with Access:**
| Name | Role | NDA Date | NDA Reference |
|------|------|----------|---------------|
| [Founder name] | CEO | [Date] | NDA-001 |
| [Engineer name] | Lead Engineer | [Date] | NDA-002 |

---

## Trade Secret #2 — Developer Revenue Share Quality Score Formula

> ⚠️ **Register integrity correction (2026-12-05):** same problem as TS-1 — there is no
> template marketplace, revenue share or quality-score module in the codebase. Status:
> PLANNED. Re-date this entry when the module ships.

**Date of Creation:** Not yet created — PLANNED (previously dated "August 2026")
**Creator:** Nodbusiness Technologies
**Location:** None yet (planned revenue share calculation module)
**Access Level:** Restricted — CEO + Product Lead only

**Description:**
The specific formula used to calculate a developer's quality score, which
determines their revenue share percentage. Includes:
- Weighting of each quality metric (ratings, accessibility, performance, retention)
- The minimum quality threshold required for revenue share eligibility
- The bonus multiplier formula for top-rated templates
- The degradation curve when a template's quality score declines
- The time-windowing logic (30-day rolling vs. cumulative scores)

**Why It Is Valuable:**
Creates a self-regulating marketplace where developers are financially
incentivized to maintain quality. The specific formula values took
significant research and will take competitors significant time to calibrate.

**Protection Measures in Place:**
- [ ] Formula documented in this register with creation date
- [ ] Not exposed in any public documentation or API
- [ ] All team members with knowledge have signed NDAs
- [ ] Will be described in provisional patent application (Patent 2)

---

## Trade Secret #3 — Showroom Discovery Ranking Algorithm

**Date of Creation:** August 2026
**Creator:** Nodbusiness Technologies
**Location:** `backend/routes/trending.ts`, `backend/routes/suggestions.ts`
**Access Level:** Restricted — CEO + Engineering Lead only

**Description:**
The four-factor discovery algorithm that ranks showrooms for each user:
- Social graph weight: how heavily follows/engagement influence ranking
- Proximity decay function: how distance reduces a showroom's score
- Category affinity score: how user history maps to business categories
- Trending velocity: rate of change in engagement rather than absolute numbers
- The specific numerical weights assigned to each factor
- How the algorithm handles cold-start (new users with no history)

**Why It Is Valuable:**
The combination of these factors is intended to produce more relevant discovery
than any single-factor approach. **Correction (2026-12-05):** the current weights
are hand-set constants in the code (for example the feed score: social boost 30 +
recency + likes × 0.4 + comments × 0.3, `backend/routes/posts.ts`), not values
derived from platform data, and they are described in the internal docs. Their
secrecy depends on the repository staying private; re-assess whether they qualify
as a trade secret once they are tuned on real data.

**Protection Measures in Place:**
- [ ] Algorithm weights not logged or exposed in any output
- [ ] API returns results only, not the scores or weights used
- [ ] Will be described in provisional patent application (Patent 3)
- [ ] All engineers with access have signed NDAs

---

## Trade Secret #4 — Platform User Behavior Dataset

**Date of Creation:** Ongoing from launch
**Creator:** Nodbusiness Technologies (aggregated from user activity)
**Location:** Supabase PostgreSQL database (encrypted at rest by Supabase)
**Access Level:** System only + CEO with admin credentials

**Description:**
The aggregated, anonymized dataset of user behavior on the platform including:
- Template view-to-install conversion rates per category
- User engagement patterns per time of day and geography
- Price elasticity data (how price changes affect install rates)
- Category demand seasonality patterns
- Cross-category user interest correlations

**Why It Is Valuable:**
This dataset makes the AI pricing algorithm progressively more accurate over time.
A competitor launching today cannot replicate this dataset without operating
the same platform for the same duration. It is a compounding data moat.

**Protection Measures in Place:**
- [ ] Database encrypted at rest (Supabase PostgreSQL)
- [ ] All data access requires authentication
- [ ] No raw dataset export available via API
- [ ] Data retention and security policy documented in Privacy Policy
- [ ] Anonymized before any internal analytics use

---

## Trade Secret #5 — Business Templates Design System

**Date of Creation:** August 2026
**Creator:** Nodbusiness Technologies
**Location:** `frontend-next/lib/showroomTemplates.ts`, `frontend-next/lib/builderSections.ts`, `frontend-next/lib/businessTaxonomy.ts`, `frontend-next/lib/businessLayouts.ts`
**Access Level:** Internal engineering team (read), CEO (full access)

> **Secrecy not currently met (2026-12-05).** These modules are imported by
> `"use client"` components (`components/business/BusinessTypePicker.tsx`,
> `SubcategoryChips.tsx`, `components/showroom/BuilderForm.tsx`), so Next.js ships
> them in the public JavaScript bundle any visitor can download. **Owner/counsel
> decision:** remove TS-5 from this register, or move the mapping server-side
> before claiming it as a trade secret.

**Description:**
The proprietary mapping system that:
- Groups 300 business types into 10 categories and 49 subcategories, with search keywords
  and a ranking of the types owners most often mean (25 Nov 2026; this replaced the earlier
  20-category list in `showroomTaxonomy.ts`, which was removed unused)
- Defines which section types and website layouts are appropriate for each subcategory
- Specifies default content, field labels, and sample data per business type
- The taxonomy hierarchy connecting business classification to showroom sections

**Why It Is Valuable:**
This system enables any business owner in the world to instantly receive a
contextually appropriate showroom template. The accuracy of the category
mapping — particularly the keyword matching — required significant research
into global business classifications and is not replicable from public data alone.

**Protection Measures:**
- [ ] Code in private repository (proprietary license)
- [ ] Not exposed via any public API endpoint — **fails today**: shipped in the client bundle (see note above)
- [ ] Copyright notice on all source files

---

## Trade Secret Maintenance Checklist

Perform this review annually to maintain trade secret status:

```text
□ Review NDA list — has everyone with access signed? (no NDA register exists yet; `docs/legal/ndas/` was never created — keep signed NDAs outside Git)
□ Review access controls — does only the right people have access?
□ Review code repository access logs
□ Check for any inadvertent public disclosure (blog posts, talks, API docs)
□ Update this register with any new trade secrets created
□ Consult attorney if any disclosure may have occurred
□ Re-affirm confidentiality with all employees at annual review
```

---

## NDA Register (People with Access to Trade Secrets)

| NDA ID | Name | Role | Trade Secrets Access | Date Signed | Document Location |
|--------|------|------|---------------------|-------------|-------------------|
| NDA-001 | [To be filled] | Founder/CEO | All | [Date] | /docs/legal/ndas/ |
| NDA-002 | [To be filled] | Lead Engineer | TS-1, TS-3, TS-5 | [Date] | /docs/legal/ndas/ |
| NDA-003 | [To be filled] | Product Lead | TS-2, TS-4 | [Date] | /docs/legal/ndas/ |

*All NDAs must be signed before any trade secret is disclosed.*

---

*This register was created on August 2026 and constitutes evidence that
Nodbusiness Technologies took reasonable steps to protect these trade secrets
as of this date.*

*This document is confidential attorney-work-product when prepared with
or reviewed by a licensed attorney.*
