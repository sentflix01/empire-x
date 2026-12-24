# Nodbusiness Project Brain

This folder is the small, maintained starting point for people and coding
assistants working in this repository. It explains where trusted project
knowledge lives and how to resolve conflicts. It is an index and governance
layer, **not a duplicate of the existing engineering handbook**.

## Project at a glance

Nodbusiness (repository: `empire-x`) is a merchant storefront and ordering
platform. This is a monorepo with a Next.js/React frontend in `frontend-next/`
and a Node.js/Express API in `backend/`. PostgreSQL is the primary database;
supporting integrations include Redis/queues, payments, real-time messaging,
storage, email, and AI providers. Verify exact versions and enabled providers
from package manifests and the relevant runtime configuration; do not infer
them from an old overview.

## How to use this folder

1. Read this page before taking on work.
2. Identify the task's source of truth in the document register below.
3. Check the corresponding implementation and tests. Documentation describes
   intent; code and tests describe current implementation, and production
   configuration describes what is actually deployed.
4. If those sources disagree, pause, report the exact conflict, and request or
   record a decision. Do not silently treat a stale document or a bug as the
   intended behavior.
5. Update the relevant source document when behavior changes. Add durable
   decisions to [DECISIONS.md](DECISIONS.md); add an entry to
   [CHANGELOG.md](CHANGELOG.md), the project's one changelog, for every change people should know about.

Use [GLOSSARY.md](GLOSSARY.md) for project vocabulary. Read the repository
instructions in [../AGENTS.md](../AGENTS.md) and the Next.js-specific generated
instructions in [../frontend-next/AGENTS.md](../frontend-next/AGENTS.md) when
working in that package.

## Source precedence

There is no single document that overrides every other kind of evidence. Use
the source appropriate to the question:

| Question | Preferred source |
|---|---|
| What should the product do? | The current task's explicit acceptance criteria, then the approved feature PRD/spec under `docs/product/` |
| Why was an architecture choice made? | `docs/architecture/ADR.md` and accepted decisions in this folder |
| What does the application currently do? | Current implementation and its tests; treat an implementation/requirement mismatch as a defect or unresolved question, not as automatic approval |
| What is deployed or configured live? | Current deployment configuration and the provider's live settings; never assume local files prove production state |
| How should code be changed, tested, or released? | `CONTRIBUTING.md`, `docs/ENGINEERING_STANDARDS.md` and package scripts (`docs/best-practice/` is reference reading, not a rule) |
| What is exploratory or historical? | `note/`, `implementation plan/`, `.kiro/specs/`, `.agents/tasks/`, the version folders in `docs/strategy/` and dated work notes; these are not requirements unless adopted into an approved product/engineering document |

An explicit instruction from the project owner for the current task can refine
scope, but it does not make unsafe handling of secrets or user data acceptable.
When equally authoritative sources conflict, ask before making a product,
security, data, or deployment choice.

## Document register

Paths are relative to the repository root. Read only the entries relevant to
the task; this list is an index, not a requirement to read the whole handbook.
The owning team is the project maintainers unless another owner is named in
the document. Dates/statuses are not repeated here where the source itself
maintains them.

| Area | Start here | Other useful sources |
|---|---|---|
| Product purpose and scope | `docs/product/NORTH_STAR.md` | `docs/product/PRD.md`, `docs/product/ROADMAP.md`, `docs/product/USER_RESEARCH.md` |
| Requirements and experience | `docs/product/PRD.md` | `docs/product/ACCESSIBILITY.md`, `docs/product/LOCALIZATION.md`, `docs/product/DESIGN_SYSTEM.md`, feature-specific specs in `docs/` |
| AI assistant guidance | `docs/product/AI_ASSISTANT.md` | `backend/lib/aiGuidePrompt.ts` (canonical runtime prompt), dated discovery report in `note/` |
| Page Guided Tours | `docs/product/PAGE_GUIDED_TOURS.md` | `docs/product/FEATURE_FLAGS.md`, frontend component and backend flag route |
| Developer platform (planned, not built) | `docs/product/DEVELOPER_PLATFORM_PLAN.md` | `note/2026-11-27-business-commerce-audit/REPORT.md`, `backend/routes/businessApiKeys.ts`, `backend/routes/businessWebhooks.ts` |
| Connected businesses: companies with an existing website or system (planned, not built) | `docs/product/CONNECTED_BUSINESS_PLAN.md` | `docs/product/DEVELOPER_PLATFORM_PLAN.md`, `backend/services/proxyGateway.ts`, `project-brain/DECISIONS.md` (2026-12-22) |
| Business & Commerce selling (starter content, checkout) | `project-brain/DECISIONS.md` (2026-11-28) | `note/2026-11-27-business-commerce-audit/`, `docs/backend/API.md` (direct orders), `docs/product/FEATURE_FLAGS.md` |
| Health & Medical: appointment booking, service-only reviews | `project-brain/DECISIONS.md` (2026-11-28, Health & Medical) | `note/2026-11-28-health-medical-audit/`, `docs/backend/API.md` (Appointments), `docs/product/FEATURE_FLAGS.md` |
| Beauty & Personal Care: stylists, deposits, gift cards and packages | `project-brain/DECISIONS.md` (2026-11-28, Beauty & Personal Care; two kinds of builder) | `note/2026-11-28-beauty-personal-care-audit/`, `docs/backend/API.md` (Staff and deposits; Gift cards), `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a |
| Food & Beverage: menu basket, ready times, tables, catering, no shisha | `project-brain/DECISIONS.md` (2026-11-29, Food & Beverage) | `note/2026-11-29-food-beverage-audit/`, `docs/backend/API.md` (Menu orders), `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a |
| Hospitality & Tourism: tours with departures, date requests, rentals by day, stay rules | `project-brain/DECISIONS.md` (2026-12-04, Hospitality & Tourism) | `note/2026-12-04-hospitality-tourism-audit/`, `docs/backend/API.md` (Tours, date requests, rentals), `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a |
| Professional Services: guest quote requests, job applications, meeting choice, licensed professions | `project-brain/DECISIONS.md` (2026-12-05, Professional Services) | `note/2026-12-05-professional-services-audit/`, `docs/backend/API.md` (Quote requests, job applications), `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a |
| Education: enrolments with class sizes and a waiting list, school applications, learners, weekly lessons | `project-brain/DECISIONS.md` (2026-12-09, Education) | `note/2026-12-09-education-audit/`, `docs/backend/API.md` (Classes, enrolments, school applications), `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a |
| Transport & Logistics: trip details, parallel vehicles, quote fields, parcel tracking, rental options, cars for sale | `project-brain/DECISIONS.md` (2026-12-10, Transport) | `note/2026-12-09-transport-logistics-audit/`, `docs/backend/API.md` (Trips, vehicles, shipments, rentals), `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a |
| Construction & Trade: job details, project quotes and site visits, equipment hire, property enquiries, licence dates | `project-brain/DECISIONS.md` (2026-12-10, Construction) | `note/2026-12-10-construction-trade-audit/`, `docs/backend/API.md` (Job details, equipment hire, property enquiries), `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a |
| Agriculture & Farming: units and minimums, availability, repeat requests, export lots, animals for sale, farm visits | `project-brain/DECISIONS.md` (2026-12-10, Agriculture) | `note/2026-12-10-agriculture-farming-audit/`, `docs/backend/API.md` (Farm units, repeat orders, export lots, animals and farm visits), `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a |
| Before you publish: legal and sensitive topics, seller guide | `project-brain/DECISIONS.md` (2026-11-30, Before you publish) | `note/2026-11-30-publish-acknowledgements/`, `/guide` pages (`frontend-next/lib/sellerGuide.ts`), `docs/backend/API.md` (publish-check, acknowledgements), `docs/compliance/LEGAL_COMPLIANCE_CHECKLIST.md`, `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a |
| System architecture | `docs/architecture/C4.md` | `docs/architecture/ADR.md`, `docs/architecture/SEQUENCE_DIAGRAMS.md`, `docs/architecture/ERD.md`, `docs/architecture/DATA_FLOW.md` |
| Security and privacy | `SECURITY.md` | `docs/architecture/THREAT_MODEL.md`, `docs/backend/SECURITY.md` |
| Backend/API | `docs/backend/API_REFERENCE.md` | `docs/backend/API.md`, `docs/backend/DATABASE.md`, `docs/backend/PAYMENT_INTEGRATION.md`, `backend/` source and tests |
| Frontend/UI | `docs/frontend/COMPONENTS.md` | `docs/frontend/STATE_MANAGEMENT.md`, `frontend-next/` source and tests |
| Local setup | `docs/ONBOARDING.md` | Root `README.md`, package manifests, `.env.example` files |
| Engineering and quality | `CONTRIBUTING.md` | `docs/ENGINEERING_STANDARDS.md`, package scripts, `.github/workflows/` |
| Operations/release | `docs/operations/DEPLOYMENT.md` | `docs/operations/ENVIRONMENT_VARIABLES.md`, `docs/operations/RUNBOOKS.md`, `docs/operations/BACKUPS.md`, `docs/operations/MONITORING.md` |
| Performance and reliability | `docs/PRODUCTION_READINESS_SCORECARD.md` | `docs/operations/MONITORING.md`, `docs/ENGINEERING_STANDARDS.md` |
| General engineering reading (not rules) | `docs/best-practice/README.md` | — |
| Messaging audit and target design | `project-brain/MESSAGING_AUDIT.md` (partly superseded) | `backend/routes/messages.ts`, `backend/socket.ts` |
| Original page-guide specification | `project-brain/MASTER_TOUR_PROMPT.md` (partly outdated; wallet tour retired) | `docs/product/PAGE_GUIDED_TOURS.md` |
| Open documentation items | `docs/DOCUMENTATION_AUDIT.md` | `DOCS_AUDIT_REPORT.md` and `audit-report/` (dated, historical) |
| Changelog | `project-brain/CHANGELOG.md` (the one changelog) | `docs/operations/CHANGE_LOG.md` (history up to August 2026) |
| Ideas kept from the 2026 plans | `docs/strategy/OPEN_IDEAS.md` | `docs/strategy/v*/` (historical) |
| Current known work | `docs/operations/TECHNICAL_DEBT.md` | `docs/PRODUCTION_READINESS_SCORECARD.md`; verify each item is still current |
| Generated docs and change history | `docs/backend/API_REFERENCE.md` (generated by `npm run docs:api`; CI fails a PR when it is stale) | `docs/Production/INDEX.md` (module notes, restored 2026-12-10 and no longer regenerated; the code wins). Change history: git log and pull requests; the per-commit `docs/log-report/` pages (up to 2026-11-24) were restored 2026-12-10. Decisions 2026-12-09 "Generated documentation" and 2026-12-10 "Keep everything" in `DECISIONS.md` |
| Investor, patent, people, finance material | `docs/investor/`, `docs/patent/`, `docs/people/`, `docs/finance/` (**confidential: do not copy to the production clone**) | Decision 2026-12-09 "Business-confidential documents" in `DECISIONS.md` (proposed: move to private storage; owner steps) |
| Exploratory notes | `note/README.md` | Contents of `note/` are non-authoritative until adopted into a maintained spec |
| Agent tooling | `.claude/settings.json`, `.claude/skills/` | `CONTRIBUTING.md` (Agent tooling), decision 2026-11-05 in `DECISIONS.md` |
| Audit of November 2026 | `note/2026-11-05-international-audit/README.md` | Findings in `findings/` with their resolution, validated by `scripts/validate-findings.mjs`; table in `SUMMARY.md`. Non-authoritative until adopted |

## Keep this brain trustworthy

- Keep maintained requirements and technical documentation in their existing
  `docs/` locations; do not copy entire handbooks into this folder.
- Mark assumptions and unresolved questions explicitly. Never invent a
  historical decision or assign a decision to someone without evidence.
- Keep transient task details in the issue/pull request or a clearly dated
  work note; do not turn temporary notes into permanent policy by accident.
- Never store secrets, environment values, personal/customer data, payment
  data, or production database exports here.
- Update this register when an authoritative document is added, moved, or
  retired.
