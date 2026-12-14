# What was built and how it was checked (5–9 Dec 2026)

Owner answers (5 Dec 2026):
- quotes: "Guest quote request"
- jobs: "Apply, no CV upload"
- confidentiality: "Yes, for legal & financial"
- also in the batch: starter content and search data; meeting choice and package buttons; a planner date request
  and a licence-number field; the licensed-professions topic

English only (translation set aside by the owner). Decision record: `project-brain/DECISIONS.md`, "Professional
Services: guest quote requests, job applications, meeting choice, licensed professions".

**A** = no-code owner, built here. **B** = skilled developer or enterprise, planned only in
`docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## Findings and fixes

| Finding | Who | Fix | Flag | Before → after |
|---|---|---|---|---|
| F-001: one generic sample for all 30 types | A | Starter content per type (`frontend-next/lib/professionalStarterContent.ts`): legal types start with services, a licence to fill in and a quote request (Premium: consultation booking and team); accountants, IT support and agencies with monthly packages; creative and engineering with a quote request and past work; recruiters with open jobs (Premium); planners with "Check a date"; Funeral Services with calm wording, "Call us" and no prices pushed. ETB only | `professional_starter_content` | Generic "Starter Offer / Best Value" on 8 of 8 samples → 0 of 8 |
| F-002: "Get Quote" needs sign-in and asks only for a message | A | Guest quote request (`POST /api/direct-orders/quote-request`, migrate110 `budget_text`, `needed_by`): what is needed, a budget range, a deadline and contact details, in a labelled dialog; lands in Orders as a request the owner prices. New "Request a quote" section (Freemium, `quote_request`). The old sign-in message stays as the flag-off fallback | `quote_requests` | Sign-in wall on 6 of 6 sites → guest request stored on 6 of 6, e.g. "requested · Quote: Company formation · 10,000 – 50,000 ETB · 2027-01-08" |
| F-003: no meeting choice or confidentiality note | A | Services take `meeting_modes` (in person, phone, video); the client must choose one when booking, stored as `orders.meeting_mode`. Legal and financial types (`CONFIDENTIAL_TYPES`) show "Please don't send confidential details yet…" on booking and quote forms; the public site now returns its `business_type` for this | `meeting_modes` | Not asked → "In person · Phone call · Video call", booking stored "confirmed · 1,500 ETB · video"; note shown on the law and accounting sites only |
| F-004: monthly packages say "Buy Now" and lose "/month" | A | Pricing plans say "Choose package"; the request keeps the period ("3,000 ETB/month", `planBuyPayload`) | none | "Buy Now" → "Choose package" on 2 of 2 sites |
| F-005: no job applications | A | "Apply" on job cards (`POST /api/direct-orders/job-application`): name, phone, email, a short note and an optional https link; no CV upload. The owner sees the note and link in Orders and answers "Not taken forward"; unanswered applications close after 30 days and the owner is told | `job_applications` | "Contact us to apply" → "requested · Application: Accountant · … / Link: https://…" |
| F-006: planners cannot be asked about a date | A | "Check a date" added to the suggested sections and to the planner starters | `date_requests` (existing) | No date field → date request on the events site |
| F-007: generic search data | A | schema.org types for all 30 (`lib/sharePreview.ts`): LegalService, Attorney, Notary, AccountingService, FinancialService, InsuranceAgency, EmploymentAgency, ProfessionalService; Funeral Services stays LocalBusiness (schema.org has no funeral type) | none | `LocalBusiness` on 6 of 6 → LegalService, AccountingService, EmploymentAgency, ProfessionalService (3) |
| F-008: no licensed-professions guidance | A | Publish topic "Licensed professional services" (`professions`) for the 13 licensed types; outcome-promise warnings ("win every case", "100% success rate", "visa is sure"); guide page `/guide/professions` (draft, awaiting legal review) | `publish_acknowledgements` | "We win every case" passed → warned; the topic is asked before a law firm publishes |
| F-009: licences have no number | A | Certificates take "Licence no.", shown as "Licence no. FA/1234/15" | none | No field → shown |
| F-010: consultation booking, portfolio, phone layout work | A | Kept; checked again | — | Still works; 0 page errors and no sideways scroll at 375 px on 6 of 6 sites |
| Client portal, secure documents, e-signature, practice-management and CRM sync, applicant tracking | **B** | Plan only | — | `DEVELOPER_PLATFORM_PLAN.md` §7a |

## After-run (`PRO_AFTER=1 scripts/pro-audit-run.mjs`, `evidence/after/`, 9 Dec 2026, 147 checks)

| Check | Before | After |
|---|---|---|
| Templates show generic offers or "500+" | yes (8 of 8) | no (0 of 8) |
| Law Firm template has booking, licences and a quote form | booking no, licences no, quote no | yes (starter: licences and quote; premium: booking and licences) |
| Graphic Design template has past work and a quote form | no | yes |
| "Get Quote" needs sign-in | 6 of 6 | 0 of 6 |
| Quote asks for budget and deadline | 0 of 6 | 6 of 6; 6 requests stored with budget and date |
| Confidentiality note on the quote form | — | law, accounting only (as decided) |
| Consultation asks how to meet; booking stores it | no | yes (video stored) |
| Confidentiality note when booking a legal consultation | no | yes |
| Package button | "Buy Now" | "Choose package" |
| Job seekers can apply | no | yes; no file field; stored with note and link |
| Planner date request | no | yes |
| Licence number on the site | no field | "Licence no. FA/1234/15" |
| Search data type | `LocalBusiness` (6 of 6) | LegalService, AccountingService, EmploymentAgency, ProfessionalService (3) |
| "We win every case" warned | no | yes (`professions`) |
| Page errors / sideways scroll at 375 px | 0 / none | 0 / none |

Notes on the evidence:
- The before-run checked the four risky phrases in one text, so a rule that had already matched hid the others
  (`evidence/run/results.json` shows "100% success rate" as not warned). Checked one at a time, "100% success rate"
  was already caught by the claims rule; only "We win every case" passed (REPORT F-008 was corrected). The
  after-run checks one phrase at a time.
- "Consultation times offered in a day" depends on the hour of the run (10 before, 3 after: the run took the
  first day with free times, which was the same afternoon).
- The before-mode check "asks for budget and deadline" now also accepts the label "Needed by".

## Gates (9 Dec 2026)

- Frontend: lint, `tsc --noEmit`, Vitest 148 files / 1,983 tests, production build, `check:css`.
- Backend: `tsc --noEmit`, Jest 127 suites / 1,056 tests, DB tests 65 suites / 529 tests (with
  `professional.db.test.js`, 6 tests), `npm run docs:api`; migrate110 ran again without change.
- Seen on the way (not from this batch): the backend unit suite hangs with no output when the local stack's
  `env.sh` is sourced in the same shell (a unit test then reaches a real service). Run unit tests in a shell without
  it, and DB tests with it.

## Open for the owner

- A lawyer's review of the guide page `/guide/professions` (draft), and of the AABE, NBE and ECMA links (the NBE
  site could not be opened from here).
- How long job applications and quote details are kept in Orders (personal data, PDPP 1321/2024).
- Whether a portfolio item should record the client's permission to show the work (no field today).
