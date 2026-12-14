# Professional Services audit — can a no-code law firm, accountant, agency or planner build a real site and win clients?

**Date:** 5 Dec 2026
**Scope:** the 30 Professional Services types (6 subcategories)
**Environment:** local stack, Chromium at 1440 and 375 px
**Same method as:** the Business & Commerce, Health, Beauty, Food and Hospitality audits in `note/`
**Also in this folder:** [findings/](findings/) (F-001 to F-010), [research/market-and-rules.md](research/market-and-rules.md), [IMPLEMENTATION.md](IMPLEMENTATION.md) (what was built, after-run)

**Two kinds of builder** (standing rule, `project-brain/DECISIONS.md`):
- **A. No-code owner:** a law office, accountant, designer, recruiter or planner using a template or builder sections.
  Implemented in this batch.
- **B. Skilled developer or enterprise:** its own practice-management system, client portal or CRM in the feed.
  Planned only, in `docs/product/DEVELOPER_PLATFORM_PLAN.md`.

## 1. Summary

Professional services sell **time and expertise**: a first consultation, a quote for a project, a monthly package.

- **What works:** a law firm's 45-minute consultation is booked and confirmed (1,500 ETB, 10 times a day). The
  designer's portfolio shows. All six sites fit a 375 px phone with no page errors (F-010).
- **What does not:**
  - "Get Quote", the main enquiry on 6 of 6 sites, needs an account and asks only for a message: no budget, deadline
    or details. It goes to chat, not Orders, and is not announced as a dialog (F-002).
  - Monthly packages show "Buy Now" and lose "/month" (F-004).
  - Recruiters cannot take applications (F-005); wedding planners cannot be asked about a date (F-006).
  - Consultation booking does not ask how to meet and has no "don't send confidential details yet" note (F-003).
- **Templates:** all 30 types start from one generic sample ("Starter Offer / Best Value / Premium Package"; Premium
  adds "500+ customers served"), including Funeral Services (F-001).
- **Search data:** every site is `LocalBusiness` (F-007).
- **Rules:** nothing for licensed professions; "We win every case" passes without a warning (F-008). Licences have no number field (F-009).

## 2. How real professional sites work (the bar)

| Subcategory | Real-site order | What visitors do |
|---|---|---|
| Legal & Compliance | Hero "Book a consultation" → practice areas → advocates with licences → fees FAQ → contact | Book a first meeting (in person, phone, video); short reason only |
| Finance & Insurance | Hero → monthly packages → one-off services → credentials → FAQ | Choose a package or request a quote |
| Creative & Marketing | Hero "Start a project" → selected work → services → process → brief form | Send a brief: type, budget, deadline |
| Engineering & IT | Hero → services and support plans → credentials → brief form | Request a quote; choose a plan |
| Business Support | Hero → services → (recruiters) open jobs | Employers request; job seekers apply |
| Events & Life Services | Hero → packages → gallery → "Check a date" | Check a date. Funeral services: phone first, calm wording |

## 3. Gap matrix (before)

| Pattern | Our closest piece | Rating | Who | Evidence |
|---|---|---|---|---|
| Consultation booking | `booking` + services | ✅ | A | F-010 |
| Meeting choice and confidentiality note | none | ✗ | A | F-003 |
| **Quote request with budget and deadline, as a guest** | "Get Quote" message (sign-in) | ✗ | A | F-002 |
| Monthly packages | `pricing` with "Buy Now" | ◐ | A | F-004 |
| Past work | `portfolio` (Premium), `caseStudies` (Pro) | ✅ | A | F-010 |
| Credentials with licence numbers | `certifications` (no number) | ◐ | A | F-009 |
| Job applications | `job_openings` ("Contact us to apply") | ✗ | A | F-005 |
| Event date request | `event_request` (not suggested here) | ◐ | A | F-006 |
| Starter content per type | one generic sample | ✗ | A | F-001 |
| schema.org professional types | `LocalBusiness` | ✗ | A | F-007 |
| Licence and advertising guidance | none | ✗ | A | F-008 |
| Client portal, document upload, e-signature, practice-management sync | none | plan only | **B** | `DEVELOPER_PLATFORM_PLAN.md` |

## 4. Scorecard (before; build a site / win a client online, out of 4)

| Subcategory | Before |
|---|---|
| Legal & Compliance | 2 / 2 (consultation books; quotes need sign-in) |
| Finance & Insurance | 2 / 1 |
| Creative & Marketing | 2 / 1 (portfolio works) |
| Engineering & IT | 2 / 1 |
| Business Support | 2 / 1 |
| Events & Life Services | 1 / 1 |

## 5. Recommendations

| Change | Fixes | Who |
|---|---|---|
| Professional starter content per type (calm wording for funeral services) | F-001 | A |
| "Request a quote" section and a guest-friendly quote form: what you need, budget range, deadline; priced by the owner like catering | F-002 | A |
| Meeting choice (in person, phone, video) on services; "before you send" note for legal and financial types | F-003 | A |
| Package buttons "Choose package", sending the period | F-004 | A |
| "Apply" on job cards (no CV upload until decided) | F-005 | A |
| "Check a date" suggested and in the planner starters | F-006 | A |
| schema.org types for all 30 | F-007 | A |
| "Licensed professions" publish topic, guide page, outcome-promise warnings | F-008 | A |
| Licence number field | F-009 | A |
| Client portal, secure documents, e-signature, practice-management and CRM sync | — | **B** (plan only) |

## 6. Questions for the owner

1. **Quote requests:** a structured request a guest can send (recommended), or keep chat for signed-in users only?
2. **Job applications:** an "Apply" request with name, contact and a short note (recommended), with CV upload, or
   leave "Contact us to apply"?
3. **Confidentiality:** show "don't send confidential details yet" on legal and financial enquiries (recommended)?
4. **Batch:** which of starter content and search data, meeting choice, package buttons, date requests for
   planners, the licensed-professions topic and the licence number field go in?

## 7. Owner decisions (5 Dec 2026)

1. **Quote requests:** a guest quote request (what you need, budget range, deadline, contact). It lands in Orders as a
   request the owner prices, like catering requests; the client then pays or the request is declined.
2. **Job applications:** "Apply" with name, phone, email, a short note and an optional link. No CV upload, so no CVs
   are stored on the platform.
3. **Confidentiality:** a "don't send confidential details yet" note on booking and quote forms for legal and
   financial types.
4. **Also in this batch:** starter content and search data; meeting choice and package buttons; "Check a date" for
   planners and a licence-number field; the licensed-professions topic with outcome-promise warnings.

## 8. After (9 Dec 2026)

Built for builder A as decided above; details and the after-run in [IMPLEMENTATION.md](IMPLEMENTATION.md)
(`evidence/after/`).

| Subcategory | Before | After |
|---|---|---|
| Legal & Compliance | 2 / 2 | 4 / 4 |
| Finance & Insurance | 2 / 1 | 4 / 4 |
| Creative & Marketing | 2 / 1 | 4 / 4 |
| Engineering & IT | 2 / 1 | 3 / 4 |
| Business Support | 2 / 1 | 3 / 4 |
| Events & Life Services | 1 / 1 | 3 / 3 |
