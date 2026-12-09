# 07 — Target documentation structure

> Audit date 2026-12-09. This is a **target**, not a change: nothing has been moved. The design goal for a solo developer at this stage is **fewer, truer documents**. One source per fact, generated where possible, and each page of one Diátaxis type: tutorial, how-to, reference or explanation. Today there are about 2,155 Markdown files. The target keeps roughly **90 maintained pages** in `docs/`, plus generated reference files and dated work notes.

## 1. Principles

1. **One fact, one home.** Env vars live only in `docs/06-engineering/environment-variables.md`, and deploy steps only in `docs/07-operations/deploy-and-rollback.md`. Other pages link to them instead of copying (fixes NB-159, NB-016).
2. **Generate what code can tell you.** API reference, OpenAPI, the Socket.IO event list, the table list and the env-var list should be generated or diff-tested in CI. Hand-written prose explains *why*.
3. **Every page has a header:** `Owner:` (a role), `Status:` (Draft / Current / Superseded), `Last reviewed:` (date), and `Type:` (Tutorial / How-to / Reference / Explanation). The existing freshness gate enforces the date. Add a check for the other three fields.
4. **Business-confidential material lives outside the code repo.** Investor, patent, people and finance files belong in a private drive, which is an owner decision (NB-142). Patent drafts marked "Attorney-Client Privileged" should not sit next to code that AI tools and contractors read.
5. **Work notes are dated and non-authoritative.** `note/YYYY-MM-DD-topic/` stays as it is today. Everything else that is "a plan" either becomes an RFC under `docs/01-architecture/rfcs/` with a status, or is archived.

## 2. Recommended tree

```text
docs/
  README.md                         Entry point: what to read for each task (absorbs project-brain register)
  00-product/
    vision-and-north-star.md        (from product/NORTH_STAR.md)
    roadmap.md                      Now / Next / Later, generated status column from DECISIONS + code
    personas.md                     (from product/USER_RESEARCH.md, labelled proto-personas)
    metrics.md                      North Star + input metrics, how each is measured
    prd/                            One file per feature: PRD-001-direct-orders.md …
    pr-faq/                         One PR/FAQ per major bet (Amharic-first, mobile-money links …)
    seller-handbook.md              User-facing help (from product/SELLER_HANDBOOK.md)
  01-architecture/
    overview.md                     C4 context + container (Mermaid), incl. Vercel rewrite and Real/Demo DBs
    domain-model.md                 Domains, ownership, state (from 01-PROJECT-UNDERSTANDING §5)
    data-flow.md                    (from architecture/DATA_FLOW.md + SEQUENCE_DIAGRAMS.md)
    background-jobs.md              Every timer, internal job and queue, with schedule and lock
    realtime.md                     Socket.IO events (generated table or AsyncAPI), delivery guarantees
    scaling-plan.md                 ONE plan: single-instance assumptions → 2 instances → multi-region
    adr/                            ADR-0001-….md, one file per decision (split from ADR.md + docs/decisions)
    rfcs/                           Design docs with Status: Proposed / Accepted / Rejected (e.g. folder/ AWS plan)
  02-api/
    README.md                       Conventions: auth, error envelope, pagination, rate limits, idempotency
    openapi.json                    Generated, with request/response schemas
    reference.md                    Generated from routes (fixed auth detector)
    webhooks.md                     Stripe/Chapa inbound; business webhooks outbound (when real)
    versioning-and-deprecation.md   API-Version header, Deprecation/Sunset policy (RFC 9745 / 8594)
    changelog.md                    API changes only, Keep a Changelog format
  03-data/
    schema.md                       Generated table list + ERD (Mermaid erDiagram for core tables)
    data-dictionary.md              Column-level, with PII class per column
    pii-map.md                      Where each personal-data field lives, who can read it, processors
    retention-and-deletion.md       ONE retention schedule (fixes NB-025), deletion/anonymisation rules
    migrations.md                   Ledger, conventions, expand/contract, rollback/forward-fix
  04-security-privacy/
    threat-model.md                 STRIDE per data-flow element, with status
    authn-authz.md                  Token model, roles, ownership rules, admin MFA
    secrets.md                      Inventory (names only), where stored, rotation runbook
    privacy-overview.md             Processors, transfers, DSR handling + DSR log procedure
    incident-response.md            Security incidents + breach notification clock
  05-trust-safety/
    community-standards.md          Published to users (fixes NB-117)
    moderation-operations.md        ONE ladder, SLAs, queue workflow, evidence preservation
    reporting-and-appeals.md        What can be reported, statement of reasons, appeal path
    child-safety.md                 CSAM/minor-safety procedure, reporting to authorities
  06-engineering/
    getting-started.md              Tutorial: clone → running locally in 30 min (tested in CI)
    environment-variables.md        ONE env reference, diff-tested against process.env reads
    coding-standards.md             (from ENGINEERING_STANDARDS.md; SOP.md merged in)
    git-workflow.md                 Branches, Conventional Commits, PR template, review, protection
    testing.md                      Layers, what runs in CI, coverage targets
    frontend.md                     Components, state/data-fetching convention (matches code)
  07-operations/
    environments.md                 Prod, Demo, previews (and staging when it exists)
    deploy-and-rollback.md          ONE procedure (fixes NB-099, NB-018)
    monitoring-and-alerts.md        What is measured, thresholds, where alerts go
    slos.md                         Measured SLIs, targets suited to the hosting plan, error budget
    runbooks/                       One file per alert/incident type (payments-down.md, db-restore.md …)
    backup-and-restore.md           DB + storage, restore drill schedule and last result
    on-call-and-severity.md         (merge ON_CALL + SEVERITY_LEVELS)
    postmortems/                    One file per incident + the single template
  08-design-system/
    tokens-and-colour.md            (from product/DESIGN_SYSTEM + brand/COLOR_SYSTEM + TYPOGRAPHY)
    accessibility.md                WCAG 2.2 AA rules, CI checks, statement link
    localization.md                 Languages, workflow, Ethiopic/calendar/currency rules, RTL plan
  09-compliance/
    register.md                     ONE status register (from LEGAL_COMPLIANCE_CHECKLIST.md)
    ethiopia-data-protection.md     Counsel-verified citations
    gdpr.md                         For EU users (if any)
    pci-saq-a.md                    Evidence for hosted checkout
    legal-texts/                    Source text for Terms, Privacy, Cookies, Refunds, Seller Agreement
  templates/
    adr.md  prd.md  rfc.md  api-endpoint.md  runbook.md  postmortem.md  pr-faq.md

project-brain/                      Keep: README (governance), DECISIONS, GLOSSARY, CHANGELOG (brain only)
note/                               Keep: dated, non-authoritative work notes (audits move here)
CHANGELOG.md                        NEW at repo root: product releases, Keep a Changelog + SemVer tags
```

**Why this shape and not a bigger one:** it follows the folder outline in the audit prompt, but leaves out anything a solo developer cannot keep current. Examples are a separate `support/` handbook, a `growth/` strategy library and team handbooks. Add those when there is a person who owns them.

## 3. Where each existing document goes

Status key: **Move** (as-is, new path) · **Merge** (content folded into the target) · **Rewrite** (keep topic, rebuild from code) · **Archive** (move to `note/archive/` with a banner) · **Out of repo** (owner decision: private drive) · **Delete**.

### 3.1 Root and project-brain

| Current | Action | Target | Why |
|---|---|---|---|
| `README.md` | Rewrite (short) | `README.md` | Keep a 1-page pitch + quick start link; drop "Production-ready, 75+ features" (NB-174) |
| `CONTRIBUTING.md` | Merge | `docs/06-engineering/git-workflow.md` (+ keep a stub `CONTRIBUTING.md` that links) | GitHub shows CONTRIBUTING; keep it short |
| `SECURITY.md` | Keep | `SECURITY.md` | Standard location; align severity scale with SEV levels (NB-289) |
| `AGENTS.md` | Keep | `AGENTS.md` | Correct and short |
| `DEPLOYMENT_VARIABLES.md`, `GITHUB_SECRETS_SETUP.md`, `GITHUB_SECRETS_COPY_PASTE.md` | Merge, then Delete | `docs/06-engineering/environment-variables.md` | Four copies of one fact (NB-159, NB-158) |
| `DOCS_AUDIT_REPORT.md` (415 KB) | Archive | `note/2026-12-05-docs-audit/` | Dated snapshot (NB-152) |
| `project-brain/README.md` | Keep, slim | register moves into `docs/README.md` | Avoid two indexes |
| `project-brain/DECISIONS.md` | Keep | — | Key decisions also get an ADR file (NB-184) |
| `project-brain/MASTER_TOUR_PROMPT.md`, `MESSAGING_AUDIT.md` | Move | `note/` (dated) | Working files, not governance (NB-178) |
| `project-brain/GLOSSARY.md` + `docs/ACRONYMS.md` | Merge | `project-brain/GLOSSARY.md` | Duplicate (NB-285) |

### 3.2 `docs/` root files

| Current | Action | Target |
|---|---|---|
| `docs/README.md` | Rewrite | `docs/README.md` (single entry point, task-based) |
| `docs/ONBOARDING.md` | Rewrite | `docs/06-engineering/getting-started.md` (fix the four blockers, NB-075/076/165/175) |
| `docs/ENGINEERING_STANDARDS.md` | Move | `docs/06-engineering/coding-standards.md` |
| `docs/SOP.md` | Merge, then Delete | coding-standards + git-workflow (NB-176) |
| `docs/DOCUMENTATION_AUDIT.md` | Keep as living register | `docs/README.md` §"Known doc gaps" or `note/` |
| `docs/DOCS_FRESHNESS.md` | Keep (generated) | `docs/_generated/freshness.md` |
| `docs/PRODUCTION_READINESS_SCORECARD.md` | Archive | `note/` (marked historical already) |
| `docs/ACRONYMS.md` | Merge | `project-brain/GLOSSARY.md` |

### 3.3 Folder by folder

| Current folder / file | Action | Target |
|---|---|---|
| `architecture/C4.md` | Rewrite | `01-architecture/overview.md` (add rewrite + Real/Demo, NB-100, NB-023) |
| `architecture/ADR.md` + `docs/decisions/*` | Split + Merge | `01-architecture/adr/ADR-00NN-*.md` |
| `architecture/DATA_FLOW.md`, `SEQUENCE_DIAGRAMS.md` | Merge | `01-architecture/data-flow.md` |
| `architecture/ERD.md` | Rewrite (generate) | `03-data/schema.md` |
| `architecture/THREAT_MODEL.md` | Move + restructure (STRIDE) | `04-security-privacy/threat-model.md` |
| `architecture/API_VERSIONING.md` | Move | `02-api/versioning-and-deprecation.md` (fix NB-291) |
| `architecture/CURRENCY_AND_COMMISSION.md` | Rewrite | `01-architecture/adr/` (money-model ADR) |
| `architecture/MOBILE_STRATEGY.md` | Move | `01-architecture/rfcs/` (Status: Proposed) |
| `architecture/PLATFORM_ENGINEERING.md` | Delete | — (generic background, NB-245) |
| `backend/API.md` | Rewrite | `02-api/README.md` (conventions) + per-domain guides |
| `backend/API_REFERENCE.md`, `openapi.json` | Move (generated) | `02-api/reference.md`, `02-api/openapi.json` |
| `backend/DATABASE.md` | Rewrite | `03-data/migrations.md` |
| `backend/PAYMENT_INTEGRATION.md`, `SUBSCRIPTIONS.md` | Merge, trim retired flows | `02-api/webhooks.md` + `00-product/prd/PRD-subscriptions.md` (NB-021, NB-022, NB-244) |
| `backend/SECURITY.md` | Merge | `04-security-privacy/authn-authz.md` + `secrets.md` |
| `frontend/COMPONENTS.md`, `STATE_MANAGEMENT.md` | Rewrite | `06-engineering/frontend.md` (match actual fetching pattern, NB-101) |
| `operations/DEPLOYMENT.md`, `VERCEL_SETUP.md`, `DEMO_WORKSPACE_DEPLOYMENT.md`, `infrastructure/DEPLOYMENT_GUIDE.md` | Merge | `07-operations/deploy-and-rollback.md` + `environments.md` |
| `operations/ENVIRONMENT_VARIABLES.md` | Move (becomes the one source) | `06-engineering/environment-variables.md` |
| `operations/RUNBOOKS.md` | Split | `07-operations/runbooks/*.md` (fix NB-015) |
| `operations/INCIDENT_RESPONSE.md` | Rewrite | `07-operations/runbooks/incident-response.md` (NB-161) |
| `operations/ON_CALL.md`, `SEVERITY_LEVELS.md` | Merge | `07-operations/on-call-and-severity.md` |
| `operations/POSTMORTEM_TEMPLATE.md` (+ 2 others) | Merge | `templates/postmortem.md` (NB-163) |
| `operations/MONITORING.md`, `infrastructure/MONITORING_STACK.md` | Merge | `07-operations/monitoring-and-alerts.md` |
| `operations/BACKUPS.md`, `infrastructure/DISASTER_RECOVERY.md` | Merge + Fix | `07-operations/backup-and-restore.md` (NB-017, NB-020) |
| `operations/STAGING_PREVIEWS.md` | Move + Fix | `07-operations/environments.md` (NB-019) |
| `operations/CHANGE_LOG.md` + `project-brain/CHANGELOG.md` | Split | root `CHANGELOG.md` (product) + brain changelog (brain only) |
| `operations/TECHNICAL_DEBT.md` | Keep | `07-operations/technical-debt.md` or GitHub issues |
| `operations/KEPLOY.md` | Delete | — (not installed, NB-287) |
| `infrastructure/SLO.md` | Rewrite | `07-operations/slos.md` |
| `infrastructure/SCALING_PLAN.md`, `SCALABILITY_PLAN_GROWTH.md`, `CAPACITY_PLANNING.md` | Merge | `01-architecture/scaling-plan.md` (NB-279) |
| `infrastructure/CURRENT_STATE.md`, `CLOUD_PROVIDERS.md`, `COST_BREAKDOWN.md` | Merge + Fix | `07-operations/environments.md` (NB-018, NB-033) |
| `infrastructure/CI_CD_PIPELINE.md` | Move + Fix | `06-engineering/git-workflow.md` §CI (NB-160) |
| `infrastructure/MIGRATION_GUIDE.md` | Move | `03-data/migrations.md` |
| `infrastructure/NETWORKING.md`, `CDN_AND_STORAGE.md`, `DATABASE_STRATEGY.md`, `SECURITY_HARDENING.md`, `TIMELINE.md` | Move | `01-architecture/rfcs/` (Status: Proposed) |
| `infrastructure/LAUNCH_CHECKLIST.md` | Rewrite | `07-operations/launch-checklist.md` |
| `infrastructure/README.md` | Delete | (replaced by `docs/README.md`) |
| `best-practice/*` (7) | Delete or merge 1–2 useful lists | `06-engineering/coding-standards.md` (NB-190) |
| `product/NORTH_STAR.md` | Move | `00-product/vision-and-north-star.md` |
| `product/PRD.md` | Split | `00-product/prd/PRD-00N-*.md` (NB-133, NB-134) |
| `product/ROADMAP.md`, `POST_LAUNCH_FEATURES.md` | Merge + Rewrite | `00-product/roadmap.md` (NB-135) |
| `product/USER_RESEARCH.md` | Move | `00-product/personas.md` (label as assumptions) |
| `product/AI_ASSISTANT.md`, `PAGE_GUIDED_TOURS.md`, `PROFILE_OWNER_PARTNERSHIPS.md` | Move | `00-product/prd/` |
| `product/FEATURE_FLAGS.md` | Rewrite (generate) | `06-engineering/feature-flags.md` (NB-136) |
| `product/ACCESSIBILITY.md` | Move | `08-design-system/accessibility.md` |
| `product/LOCALIZATION.md` + `growth/INTERNATIONALISATION.md` | Merge | `08-design-system/localization.md` |
| `product/DESIGN_SYSTEM.md`, `brand/COLOR_SYSTEM.md`, `brand/TYPOGRAPHY.md` | Merge | `08-design-system/tokens-and-colour.md` |
| `product/A_B_TESTING.md` | Move | `01-architecture/rfcs/` (not built) |
| `product/SELLER_HANDBOOK.md` | Move + Fix | `00-product/seller-handbook.md` (NB-137) |
| `legal/*` (8) | Move | `09-compliance/legal-texts/`; in-app text generated from these (NB-024, NB-123) |
| `compliance/*` (9) | Move; `SOC2_ROADMAP.md` → rfcs | `09-compliance/` |
| `trust-safety/*` (10) | Merge to 4 files | `05-trust-safety/` (NB-120) |
| `brand/BRAND_BOOK.md`, `BRAND_GUIDELINES.md`, `VOICE_AND_TONE.md`, `PR_STRATEGY.md` | Merge to one, or Out of repo | `08-design-system/voice-and-tone.md` (NB-292) |
| `growth/*`, `strategy/*` top-level (17) | Archive; pull any live decision into an ADR or PRD | `note/archive/strategy/` (NB-139, NB-141) |
| `strategy/v1.0 … v3.0` (75) | Archive | `note/archive/strategy-versions/` (NB-140) |
| `strategy/STANDARDS.md`, `API_DESIGN_GUIDELINES.md`, `TECHNICAL_ARCHITECTURE.md` | Merge, then Delete | `06-engineering/`, `02-api/README.md` (NB-271) |
| `support/*` (2) | Move | `07-operations/runbooks/customer-crisis.md`, `00-product/` |
| `finance/*`, `people/*`, `investor/*`, `patent/*` | **Out of repo** (owner decision) | Private drive; leave a one-line pointer (NB-142, NB-188, NB-293) |
| `log-report/` (862) | Delete | Git history + GitHub PR list already hold this (NB-144) |
| `Production/` (779) | Delete stubs; move the 156 curated pages into module header comments or `01-architecture/domain-model.md` | (NB-145, NB-146) |

### 3.4 Outside `docs/`

| Current | Action | Target |
|---|---|---|
| `note/` | Keep | add `note/archive/` for archived strategy |
| `note/2026-11-05-international-audit/evidence/` (8.9 MB binary) | Move | Release asset or private storage (NB-273) |
| `folder/` | Rename + label | `docs/01-architecture/rfcs/RFC-aws-target-architecture.md` (Status: Proposed) or `note/` (NB-148) |
| `implementation plan/` + `.kiro/specs/` + `.agents/tasks` | Merge | one place: `docs/00-product/prd/` for accepted specs; `note/` for history (NB-149) |
| `screenshoot/` | Delete | (unreferenced, NB-256) |
| `language/` | Keep | translator guide is a model page |
| `audit-report/` (this audit) | Move after review | `note/2026-12-09-global-audit/` (repo convention) |

## 4. New documents

| Doc | Purpose | Owner role | Outline | Priority |
|---|---|---|---|---|
| `docs/README.md` (rewrite) | One entry point by task | Tech lead | I want to… (run locally / ship a change / handle an incident / understand a domain / answer a legal question) → link | **Now** |
| `06-engineering/environment-variables.md` (single source) | Every env var, generated diff | Tech lead | Table: name · used by · required in prod · secret? · default · where set · notes; "Removed" section | **Now** |
| `07-operations/deploy-and-rollback.md` | One deploy/rollback procedure | Tech lead | Pipeline diagram · normal deploy · roll back frontend (Vercel promote) · roll back backend (Render previous deploy) · migrations (expand/contract) · verification | **Now** |
| `07-operations/backup-and-restore.md` | Real backup + tested restore | Tech lead | What is backed up (DB, storage) · schedule · where · restore steps (gunzip → pg_restore) · drill log | **Now** |
| `04-security-privacy/secrets.md` | Secret inventory + rotation | Security owner | Names (no values) · where stored · rotation steps and side-effects · last rotated · history-leak response | **Now** |
| `05-trust-safety/reporting-and-appeals.md` | What users can report, what happens next | T&S owner | Report types · queue workflow · actions · statement of reasons · appeal path and SLA · evidence retention | **Now** |
| `05-trust-safety/child-safety.md` | Minor-safety and CSAM handling | T&S owner + counsel | Age policy · report category · triage SLA · evidence preservation · authority reporting · staff wellbeing | **Now** |
| `03-data/retention-and-deletion.md` | One retention schedule | Privacy owner | Table per data class: retention · legal basis · deletion job · backups | **Now** |
| `03-data/pii-map.md` + `data-dictionary.md` | Where personal data lives | Privacy owner | Per table/column: PII class · purpose · readers · processors · export/delete coverage | **Next** |
| `01-architecture/background-jobs.md` | Every timer and job | Tech lead | Name · trigger · schedule · lock · idempotent? · failure alert | **Next** |
| `01-architecture/realtime.md` | Socket.IO contract | Tech lead | Event table (name, direction, payload, auth) · delivery guarantees · reconnect | **Next** |
| `02-api/README.md` | API conventions | Tech lead | Auth · error envelope · pagination · rate limits · idempotency keys · versioning | **Next** |
| `07-operations/slos.md` | Measured SLOs | Tech lead | SLIs from logs/uptime · targets · error-budget policy · review cadence | **Next** |
| `00-product/pr-faq/*` | Working-backwards for big bets | Product owner | Press release · customer FAQ · internal FAQ · success metric | **Next** |
| Root `CHANGELOG.md` | Release history | Tech lead | Keep a Changelog sections per SemVer tag | **Next** |
| `01-architecture/scaling-plan.md` | One plan | Tech lead | Current limits · triggers · step 1 (paid tiers) · step 2 (2 instances: locks, Redis adapter, shared cache) · step 3 (regions) | **Later** |

## 5. Templates

Copy these into `docs/templates/`. They are short on purpose.

### 5.1 ADR — `templates/adr.md`

```markdown
# ADR-00NN: <decision in a short phrase>

- Status: Proposed | Accepted | Superseded by ADR-00MM
- Date: YYYY-MM-DD
- Deciders: <roles>
- Related: <PRD/RFC/issue links>

## Context
What forces are at play (technical, product, legal, cost)? What problem must be solved now?

## Decision
What we will do, in one or two sentences, then the details.

## Options considered
| Option | Pros | Cons |
|---|---|---|

## Consequences
Positive, negative, and what becomes harder. What would make us revisit this (a measurable trigger)?

## Verification
How we know it is implemented (test, CI check, code path).
```

### 5.2 PRD / feature spec — `templates/prd.md`

```markdown
# PRD-00N: <feature>

- Status: Draft | Approved | Shipped | Retired · Owner: <role> · Last reviewed: YYYY-MM-DD

## Problem
Who has the problem, how we know (evidence), why now.

## Goals and non-goals
- Goal (measurable):
- Non-goal:

## Users and stories
As a <buyer/seller/admin>, I want … so that …

## Requirements
| ID | Requirement | Priority | Acceptance criteria |
|---|---|---|---|

## Experience
Screens/flows (link to design), empty/error/loading states, Amharic copy, accessibility notes.

## Data, privacy and safety
New personal data? Retention? Abuse cases and how they are handled? Reportable content?

## Metrics
Primary metric, guardrails, how each is measured (event names).

## Rollout
Feature flag, phases, support/ops readiness, docs to update.

## Open questions
```

### 5.3 RFC / design doc — `templates/rfc.md`

```markdown
# RFC-00N: <title>

- Status: Draft | In review | Accepted | Rejected | Superseded · Author · Reviewers · Date

## Summary (one paragraph)
## Motivation and goals / non-goals
## Current state (with code links)
## Proposed design
Diagrams (Mermaid), data model changes, API changes, migrations (expand → migrate → contract).
## Alternatives considered (and why not)
## Security, privacy and abuse considerations (STRIDE quick pass)
## Operational impact (jobs, alerts, cost, scaling limits)
## Rollout and rollback plan
## Testing plan
## Open questions
```

### 5.4 API endpoint — `templates/api-endpoint.md`

```markdown
## <METHOD> /api/<path>

<One sentence: what it does and who calls it.>

- Auth: public | optional | signed-in | owner | admin (+ MFA)
- Rate limit: <limit / window / key>
- Idempotency: <Idempotency-Key supported? behaviour on replay>
- Since: API-Version 1 · Deprecated: — · Sunset: —

### Request
| Field | In | Type | Required | Rules |
|---|---|---|---|---|

### Responses
| Status | When | Body |
|---|---|---|
| 200/201 | … | `{ … }` |
| 400 | validation | `{ "error": "<message>", "code": "VALIDATION_ERROR", "request_id": "…" }` |
| 401/403/404/409/410/429/500 | … | same envelope |

### Pagination
`?cursor=<opaque>&limit=<1-50>` → `{ items, next_cursor }`

### Example
curl request and response (no real data).
```

### 5.5 Runbook — `templates/runbook.md`

```markdown
# Runbook: <alert or symptom>

- Severity default: SEV<1-4> · Owner: <role> · Last tested: YYYY-MM-DD

## Symptoms and alert source
## Impact (who is affected, money at risk?)
## Immediate mitigation (≤ 5 steps, each verified to work)
1. …
## Diagnosis
Queries, dashboards, log searches (copy-pasteable, no secrets).
## Fix and verify
## Communicate (status message template, Amharic + English)
## Follow-up (postmortem needed if …)
```

### 5.6 Postmortem — `templates/postmortem.md`

```markdown
# Postmortem: <date> <short title>

- Severity · Duration · Author · Reviewers · Status: Draft | Final
- Blameless: we describe systems and decisions, not people.

## Summary (3 sentences: what happened, impact, fix)
## Impact (users, orders, money, data)
## Timeline (UTC+3, with detection, mitigation, resolution)
## Root cause and contributing factors
## What went well / what went poorly / where we got lucky
## Action items
| Action | Type (prevent/detect/mitigate) | Owner | Due | Issue |
|---|---|---|---|---|
## Detection gap: why did monitoring (not) catch this?
```
