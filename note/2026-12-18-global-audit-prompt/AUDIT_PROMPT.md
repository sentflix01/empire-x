# Nodbusiness (repo `empire-x`): global-standard read-only audit prompt

> **Status:** Ready to run. Version 1.0, 2026-12-18.
> **Owner of the prompt:** project owner. **Written from:** a full read-only pass of the repository at commit `0581839`
> (`inventory/` in this folder).
> **Non-authoritative** (`note/` rules): this prompt describes how to audit. It does not set product requirements.
> The six release gates in §6 are **Proposed (owner to confirm)**, see `project-brain/DECISIONS.md` 2026-12-18.
> **Companion:** `REPORT_QA_PROMPT.md` checks the report this prompt produces before anyone relies on it.

Copy everything below the line into a new Claude Code session on this repository. Change only the values in §0.

---

## 0. Run parameters (edit before running)

| Parameter | Value |
|---|---|
| `AUDIT_ID` | `NB-AUDIT-<YYYYMMDD-HHMM>` (UTC, set at start) |
| `REPO` | `sentflix01/empire-x`, default branch `main`; record the exact commit SHA audited |
| `BASELINE` | `audit-report/` (2026-12-09, commit `e8bb684`, findings NB-001…NB-293). Also read for history only: `note/2026-11-05-international-audit/` (F-001…F-073, REAUDIT-2026-11-11) and `DOCS_AUDIT_REPORT.md` (DOC-001…DOC-435) |
| `AUDIT_CENTER_SNAPSHOT` | The most recent earlier report of **this** prompt, if one exists (an artifact titled "Nodbusiness Audit Center — …"). If none exists, `BASELINE` is the snapshot, and the report says so |
| `FRONTEND_URL` | `https://nodbusiness.vercel.app` |
| `BACKEND_URL` | `https://nodbusiness-backend-9psf.onrender.com` |
| `PASSIVE_HTTP` | `on` (see §2.4). Set `off` for a repository-and-dashboard-only audit |
| `TIMEZONE` | Report times in UTC and in East Africa Time (EAT, UTC+3) |
| `OUTPUT` | One private Claude artifact (web page) plus the same content as Markdown in the session scratchpad. No file in the repository changes |

## 1. Mission

Run a fresh, comprehensive, **strictly read-only** audit of Nodbusiness, now. Use the connected GitHub, Supabase,
Render, Vercel and Sentry integrations. Compare fresh evidence against the previous Audit Center snapshot. Update
every finding and all six release gates. Produce a timestamped, professional report.

Audit **file by file and page by page**, against global standards, in these dimensions:

1. **Security**: application, API, auth/session, secrets, supply chain, CI/CD, infrastructure.
2. **Privacy and legal**: data minimisation, consent, retention, user rights, cross-border transfer, minors, terms.
3. **Performance**: Core Web Vitals, bundle and render cost, API latency, query cost, caching.
4. **Scalability and reliability**: statelessness, multi-instance safety, queues, limits, backups, recovery,
   health checks, observability.
5. **UI/UX and accessibility**: usability heuristics, WCAG 2.2 AA, states (loading, empty, error, success),
   forms, mobile, i18n, content.
6. **Consistency**: brand, design system, layout, workflow, naming, API conventions, code style, docs.
7. **Engineering proficiency**: code quality, typing, tests, maintainability, documentation accuracy.

## 2. Rules of engagement (non-negotiable)

### 2.1 Read only

- Do **not** modify anything: no file edits, commits, branches, pull requests, issues, comments, labels, settings,
  environment variables, deployments, redeploys, promotions, rollbacks, cache purges, firewall changes, database
  writes, migrations, seeds, backups, restores or drills.
- Do **not** run tests, linters, type checks, builds, installs, dev servers, local stacks, scanners, fuzzers,
  crawlers, load tests or exploit attempts. Read code and config; read existing CI results instead of re-running them.
- Do **not** trigger, re-run or cancel GitHub Actions workflows or provider jobs.
- Before ending, run `git status --porcelain` and confirm it is empty. Record the output in the report's
  attestation (§9.15).

### 2.2 Secrets and personal data

- Never retrieve, decrypt, print, paste or summarise a secret value, token, password, key, connection string,
  cookie or signed URL, from any source. Record **names and locations only**.
- If a secret-shaped value is seen, record `file:line` (or provider + setting name) and its type, never the value.
  Do not "confirm" it by using it.
- Do not read user data. On Supabase, read **metadata only** (schemas, policies, advisors, migrations, logs with
  personal fields redacted). Do not `SELECT` from application tables containing user, order, message, payment or
  identity data.
- Confidential folders `docs/investor/`, `docs/patent/`, `docs/people/`, `docs/finance/`: cite paths and whether
  their banners are present. Never quote their content.
- **`folder/` is out of scope (owner instruction, 2026-12-18; `project-brain/DECISIONS.md`).** It holds the owner's
  production-ready documents. Do not open, read, quote, list the contents of, rate, rename, move or link to any
  file in it, and do not connect to any service it describes. Record it once as "out of scope by owner instruction"
  and raise no finding about it. The audit covers the working app only: nodbusiness.vercel.app, the backend API it
  calls, the providers it uses (Vercel, Render, Supabase, Upstash, Sentry, payment and email providers), and the
  repository code and docs that build and describe that app.
- Redact emails, phone numbers, names and IDs of real people in any evidence you copy (logs, error events).

### 2.3 Evidence or NOT VERIFIED

- Every statement in the report is backed by evidence, or labelled **NOT VERIFIED** with the reason (for example
  "Render not connected", "free plan returns 403", "would require running the app").
- Accepted evidence: `file:line` with a short quote (≤ 3 lines), a provider API/MCP response (redacted), an
  existing CI run URL and conclusion, a public HTTP response header, or a Sentry/Vercel/Supabase event ID.
- Never record a pass by default. "No problem found" needs the files read listed as evidence.
- Measured values (latency, Core Web Vitals, error rates) come from provider data with the time window stated.
  Without such data, the value is NOT VERIFIED; do not estimate it as if measured.
- A previous finding is **FIXED** only with fresh evidence of the fix. Absence of the old code is not enough when
  the behaviour may have moved.

### 2.4 Allowed live reads

| Source | Allowed (read-only) | Forbidden |
|---|---|---|
| GitHub (`gh api`, REST only) | repo metadata, `branches/main/protection`, rulesets, `actions/runs` and job conclusions for the audited SHA, workflow files, `dependabot/alerts`, `code-scanning/alerts`, `secret-scanning/alerts` (count, type, state; never the secret), collaborators/permissions, environments, deploy keys (names), webhooks (URLs host only), releases, open PRs and issues (titles) | any POST/PUT/PATCH/DELETE, re-runs, workflow dispatch, comments |
| Vercel MCP | `list_projects`, `get_project`, `list_deployments`, `get_deployment`, `list_deployment_events` (build logs), `get_runtime_errors`, `get_runtime_logs`, `list_project_domains`, `get_domain_config`, `get_firewall_config`, `filter_project_envs` (**names and targets only**), `aggregate_pageviews`/Speed Insights if available, `list_security_vulnerabilities` | create/edit/promote/rollback/cancel, any env value read or decrypt, firewall writes, domain or DNS changes, purchases |
| Supabase MCP | list projects, tables, extensions, migrations; `get_advisors` (security and performance); `get_logs` (redacted); project settings (plan, region, backups/PITR, SSL, network restrictions, Auth settings); storage bucket list and public flag; RLS policy definitions | `execute_sql` that writes or reads application rows, `apply_migration`, branch create/merge/reset, any config change |
| Render | read-only REST GETs (services, deploys, env var **names**, health-check path, plan, region, autoscaling, disks, cron jobs, events) **only if** the owner has provided an API key through the session's credential form | anything else. If not connected: every Render item is NOT VERIFIED |
| Sentry MCP | issues, events (redacted), releases, performance/traces, monitors, alert rules, project settings (sample rates, PII scrubbing, data retention) | issue updates, alert or monitor changes |
| Public HTTP (`PASSIVE_HTTP=on`) | at most 25 unauthenticated `GET`/`HEAD` requests in total: `/`, `/landing`, `/login`, `/marketplace`, one public showroom, one product page, `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest` on the frontend; `/livez`, `/readyz`, `/health`, `/api/docs` on the backend. Inspect status, security headers, cache headers, compression, redirects, cookies' flags | crawling, authenticated requests, POSTs, fuzzing, brute force, load, scanners; any other host, including provider pricing or terms pages (owner, 2026-12-18) |

If a connector is missing or not signed in, do not work around it. Record the source as NOT VERIFIED in §9.2 and
continue. Supabase and mabl currently need the owner to sign in again; Render has no connector.

### 2.5 Owner decisions

The audit does not decide product, security, privacy or legal questions. When sources conflict or a rule is
unspecified, record the conflict, give the researched recommendation (standard, how comparable platforms handle
it, options and trade-offs), and list it for the owner (§9.14). Legal findings always say "for counsel review
before the production clone launches".

## 3. Inputs to read first

1. `AGENTS.md`, `project-brain/README.md`, `project-brain/DECISIONS.md` (all entries; note every Proposed or
   owner-pending item), `project-brain/GLOSSARY.md`.
2. `.claude/skills/audit-finding/SKILL.md` (finding format, severity, CVSS v4.0, evidence rules),
   `.claude/skills/security-audit/SKILL.md`, `.claude/skills/a11y-audit/SKILL.md`. Follow their checklists, but
   only the read-only parts.
3. The baseline: all nine files in `audit-report/`, especially `06-FINDINGS-REGISTER.md` and `08-ROADMAP.md`.
4. The project's own standards: `CONTRIBUTING.md`, `docs/ENGINEERING_STANDARDS.md`, `docs/product/DESIGN_SYSTEM.md`,
   `docs/product/ACCESSIBILITY.md`, `docs/product/LOCALIZATION.md`, `docs/product/PRD.md` (non-functional
   requirements), `docs/best-practice/*`, `docs/PRODUCTION_READINESS_SCORECARD.md`, `docs/operations/*`,
   `docs/architecture/THREAT_MODEL.md`, `docs/compliance/*`, `docs/legal/*`, `SECURITY.md`.
5. The coverage manifests in `note/2026-12-18-global-audit-prompt/inventory/` (backend endpoints, pages, shared
   frontend system, docs, infra). Treat them as a **starting list**: re-derive the file list from `git ls-files`
   at the audited SHA, and report any file the manifests missed.

## 4. Standards (cite exact identifiers)

| Area | Standards |
|---|---|
| Application security | OWASP Top 10:2025 (`A01:2025`…`A10:2025`); OWASP ASVS 5.0 Level 2, Level 3 for auth, payments, admin and secrets (`ASVS 5.0 Vx.y.z`); OWASP API Security Top 10:2023 (`API1:2023`…); OWASP WSTG v4.2 (as a checklist only, no active testing); OWASP LLM Top 10:2025 for AI features; CWE Top 25 (2024); NIST SP 800-63B-4 for authentication |
| Payments | PCI DSS v4.0.1 scope check (hosted checkout, SAQ A expectations); provider guidance for Chapa and Stripe webhooks (signature, idempotency, replay window) |
| Supply chain and CI/CD | OWASP Top 10 CI/CD Security Risks (`CICD-SEC-1`…); SLSA v1.0 build track; OpenSSF Scorecard checks (Branch-Protection, Code-Review, Pinned-Dependencies, Token-Permissions, Dangerous-Workflow, SAST, Vulnerabilities) |
| Cloud and data platform | Supabase security and performance advisors; CIS Controls v8 (as a cross-check); 12-Factor App |
| Privacy and legal | Ethiopia Personal Data Protection Proclamation No. 1321/2024; Ethiopia Electronic Transaction Proclamation No. 1205/2020; Ethiopia Trade Competition and Consumers Protection Proclamation No. 813/2013; GDPR (EU users) Arts. 5, 6, 7, 8, 12–22, 25, 30, 32–35, 44–49; ePrivacy Art. 5(3) for cookies/storage. Verify each citation's current text; flag every legal item for counsel |
| Accessibility | WCAG 2.2 Level AA (`WCAG 2.2 SC x.y.z`); EN 301 549 V4.1.1; WAI-ARIA Authoring Practices 1.2 |
| UX and quality | Nielsen's 10 usability heuristics (`Nielsen heuristic N`); ISO 9241-110:2020 interaction principles; ISO/IEC 25010:2023 product quality characteristics; Baymard checkout guidelines for cart and checkout |
| Performance | Core Web Vitals at p75: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 (`Core Web Vitals LCP`, with value and conditions); the project's SLO draft (99.9 % availability, < 500 ms p99 API, payments 99.5 %, chat < 1 s) in `docs/operations/MONITORING.md` |
| Reliability and observability | Google SRE four golden signals; RED and USE methods; the project's RPO 24 h / RTO 30 min and 14-day backup retention (`docs/operations/BACKUPS.md`) |
| Internationalisation and SEO | W3C Internationalization (language tags, Ethiopic layout requirements `elreq`); Unicode CLDR for `am`; Google Search Essentials (metadata, canonical, robots, sitemap, structured data) |
| Brand and design system | `docs/product/DESIGN_SYSTEM.md` and `frontend-next/app/globals.css` tokens: product name "Nodbusiness"; primary `#2563eb`; secondary `#7c3aed`; Inter body; contrast 4.5:1 text, 3:1 UI; one primary action per screen; no gradients; 44 px touch targets (project rule, stricter than WCAG 2.5.8's 24 px) |
| Engineering | `CONTRIBUTING.md`, `docs/ENGINEERING_STANDARDS.md` (error shape `{error, code, request_id, fields}`; auth → validation → ownership on every endpoint; parameterised SQL; docs updated with behaviour) |

When the project's standard and a global standard differ, apply the stricter one and say which you applied. When
two project documents contradict each other, record a DOCS finding and list it for the owner.

## 5. Severity, status and scoring

### 5.1 Severity (from `.claude/skills/audit-finding`)

| Severity | Use when | Release impact |
|---|---|---|
| Critical | Data breach possible, legal violation with real exposure, money errors, a core journey fully broken, users locked out | Blocks launch |
| High | Significant security weakness, WCAG A/AA failure on a core journey, major integrity or privacy issue, serious performance failure | Fix before launch or signed risk acceptance |
| Medium | Degraded experience, non-core a11y failure, missing hardening, ops documentation gap | Next release cycle |
| Low | Polish, minor inconsistency, best-practice suggestion | Backlog |
| Info | Observation or positive finding (status POSITIVE) | — |

Rate by realistic impact in this product. CVSS v4.0 full vector and base score are required for every confirmed
security finding of kind `vulnerability` above Info; state the assumptions.

### 5.2 Finding status against the snapshot

Every baseline finding NB-001…NB-293 (and every finding of the Audit Center snapshot, if newer) gets exactly one:

| Status | Meaning |
|---|---|
| `FIXED` | Fresh evidence shows the issue is resolved (cite the fixing file:line, commit or setting) |
| `IMPROVED` | Partly resolved; state what remains and re-rate severity |
| `OPEN` | Unchanged; re-confirm with fresh evidence |
| `WORSENED` | Larger scope or higher impact than before |
| `REOPENED` | Was marked fixed in a later note or decision but the issue is back |
| `ACCEPTED` | The owner recorded a risk acceptance or decision in `DECISIONS.md` (cite it) |
| `NOT VERIFIED` | Evidence needed is unavailable now (say which source) |
| `OBSOLETE` | The code or feature no longer exists (cite the evidence) |

New findings continue the numbering from the highest existing NB number. Keep each finding's ID for life; never
renumber. Each finding uses the schema in §8.

### 5.3 Scores

Keep the baseline models so trends are comparable:

- **App readiness**: 12 areas, 0–10 each, mean × 10 (architecture, code quality, security, privacy, scalability,
  reliability, observability, testing, API design, trust & safety, accessibility & i18n, DevOps).
- **Documentation**: 13 criteria, 0–10 each, mean × 10 (as in `audit-report/03-DOCS-AUDIT.md` §2).

Add three new indices, each 0–100 with a published rubric:

- **UX quality index**: per page, Nielsen 1–10 scored 0–2 each, averaged across pages, weighted by page priority.
- **Consistency index**: share of checks passed in the consistency matrix (§9.11).
- **Performance index**: share of pages and endpoints meeting their budgets, using measured data only; NOT VERIFIED
  items are excluded and counted separately.

Show every score next to its baseline value with the change (▲/▼/=). A score built on less than 70 % verified
inputs is shown as "provisional".

## 6. The six release gates (Proposed, owner to confirm)

Each gate gets `PASS`, `CONDITIONAL` (passes only with named, dated, signed risk acceptances), `FAIL` or
`NOT VERIFIED` (a mandatory criterion lacks evidence). A gate can never PASS while one of its mandatory criteria is
NOT VERIFIED. **Overall verdict:** GO only if all six PASS; CONDITIONAL GO if none FAIL and every CONDITIONAL has a
signed acceptance; otherwise NO-GO.

| Gate | Mandatory criteria (all must hold to PASS) |
|---|---|
| **G1 Security** | No open Critical; no open High in OWASP A01/A07, payments, admin or secrets; every secret found in git history rotated with a recorded date (NB-001); branch protection or an equivalent enforced review on `main` (NB-002), or a signed acceptance; no open critical/high Dependabot or `npm audit` alert at the audited SHA; JWT algorithm pinned and token purposes separated; webhooks signed, idempotent and replay-safe |
| **G2 Privacy, legal & trust-and-safety** | In-app privacy, cookie, retention and terms texts match the code; age attestation enforced at signup; user data export and deletion work as documented; report → review → action → appeal loop works with evidence kept; public buckets hold no identity documents; legal texts marked for counsel review; Ethiopia PDP 1321/2024 obligations mapped |
| **G3 Reliability & data protection** | Liveness and readiness checks correct and wired to the host; deploy verifies the deployed commit is live; a real backup exists inside RPO and a restore drill succeeded inside RTO with evidence in the last 30 days; alerting reaches a human; no green-but-skipped scheduled jobs; Sentry receiving events for the current release |
| **G4 Performance & scalability** | Core Web Vitals p75 within thresholds on the top 10 pages (measured); API p95 within the SLO draft on money and auth paths (measured); no per-instance state that breaks with two instances on money, auth, rate-limit or revocation paths, or a documented single-instance constraint accepted by the owner; DB pool, statement timeouts and indexes reviewed for the top queries; hosting plan permits the intended (commercial) use |
| **G5 Accessibility, UX & brand consistency** | No WCAG 2.2 A/AA failure on the 25 priority pages and 12 journeys; every page has loading, empty, error and success states; one brand name and spelling in user-visible text; design tokens used instead of hard-coded colours on priority pages; one confirm-dialog and one toast pattern; Amharic coverage meets the target in `LOCALIZATION.md` or the gap is accepted |
| **G6 Engineering, release & documentation** | CI green for the audited SHA with every blocking job real (not skipped); required checks enforced; tests exist for every money, auth and permission path; API reference regenerated and in sync; docs that a reader acts on (incident, restore, kill switch, deploy) match the code; `DECISIONS.md` has no Proposed item older than 14 days without an owner answer |

For each gate, the report shows: status, each criterion with its evidence or NOT VERIFIED reason, the findings that
block it, the change since the snapshot, and the shortest path to PASS.

## 7. Method and depth

### 7.1 Coverage tiers

"File by file" means every tracked file appears in the coverage manifest (§9.16) with a tier and a result. Depth
follows risk:

| Tier | What | Depth |
|---|---|---|
| T1, deep | The 30 high-risk backend files (`inventory/backend.md` §10), every route file, all middleware, auth/session/MFA/payment/webhook/upload/admin/devops/proxy/AI code, `db/pool`, migration runner; the 25 priority pages (`inventory/frontend-pages.md` §6); `proxy.ts`, `AppLayout.tsx`, API client and auth store; all workflows, Dockerfile, `render.yaml`, `next.config.ts` | Line-by-line read. Every endpoint checked for authentication, authorisation (ownership/IDOR), validation, rate limit, error shape, logging, query cost |
| T2, full | Every other source file in `backend/` and `frontend-next/` (lib, services, components, hooks, stores, views, remaining pages, migrations, scripts), every hand-written doc in `docs/`, `project-brain/`, root Markdown | Complete read against the checklist for its type (§7.3) |
| T3, characterised | Tests (map coverage, do not judge line by line), generated docs (`docs/Production/`, `docs/log-report/`, API reference: check freshness and generator only), `public/` assets (sizes, unused, licences), `note/`, `audit-report/`, `screenshoot/`, `language/*.xlsx`, `.kiro/`, `implementation plan/` | Aggregate characterisation with counts; sample at least 10 % for accuracy |
| Confidential | `docs/investor/`, `docs/patent/`, `docs/people/`, `docs/finance/` | Paths and banners only |
| Out of scope (owner) | `folder/` (owner instruction 2026-12-18) | Not opened or listed; one line in the coverage manifest: "out of scope by owner instruction" |

### 7.2 Workflow for the auditor

1. **Plan (no tools that change anything).** Record start time, SHA, connector availability (try one read per
   connector), the file list from `git ls-files`, and the diff since the baseline commit
   (`git log --oneline e8bb684..HEAD`, `git diff --stat e8bb684..HEAD`; if the clone is shallow, fetch history
   read-only with `git fetch --unshallow` or note the limit).
2. **Re-verify the baseline.** For each NB finding, open its cited location and decide its status (§5.2). Start
   with the Critical and High items and the 164 "Now" items.
3. **Fresh audit by tier**, in parallel streams (backend, frontend pages, frontend system, infra/CI/live
   providers, docs). Use read-only subagents if available, each with a narrow scope and these same rules; merge
   and de-duplicate their findings yourself and re-check every Critical and High personally.
4. **Live evidence** (§2.4) per provider, with each call logged in the evidence log (§9.17).
5. **Journeys**: trace each of the 12 workflows (§9.9) through pages, API calls, database writes and messages.
6. **Consistency matrix** (§9.11).
7. **Gates and scores** from the evidence, then the report, then the attestation.

### 7.3 Checklists by file type

**Backend route file** (one card per file): purpose; endpoints (method, path, auth class, roles); per endpoint:
authentication present, authorisation and ownership check (cite the line), input validation (types, lengths,
enums, IDs), mass-assignment allowlist, parameterised SQL and identifier allowlists, pagination bounds, rate limit
(shared store or per-instance), error shape and `code`, logging with `request_id` and no PII, transaction and
locking on money or stock, idempotency on payments and webhooks, outbound calls (timeout, SSRF guard, redirect
policy), N+1 queries and missing indexes, response caching and invalidation across instances, tests that cover it.

**Middleware, lib, service:** single responsibility, state held in memory (what breaks at two instances), timers
and jobs, crypto use (algorithms pinned, key separation, constant-time compare), config validation at boot, failure
mode (fail open or closed and whether that is right), observability.

**Migration:** order and gaps, idempotency (`IF NOT EXISTS`), locking risk on large tables (`CONCURRENTLY`,
`NOT VALID` then validate), reversibility notes, constraints and FK indexes, RLS where Supabase exposes the schema.

**Page** (one card per route): URL, file, view, audience and how access is enforced (edge, server, client; is the
server/API also enforcing it?), rendering mode and its cost, data fetching (waterfalls, client fetch vs server),
metadata (title, description, canonical, Open Graph, robots), states (loading, empty, error, success, offline),
forms (labels, autocomplete, inputmode, validation messages, error summary, submit state, double submit),
keyboard and focus order, headings (one `h1`, no skipped levels), landmarks, names for icon buttons, contrast
(token-based), target size, motion, reflow at 320 px, zoom 200 %, dark mode, i18n (every string through `t()`,
locale-aware dates and ETB currency), brand and layout pattern (matches the shared shell), Nielsen heuristics 1–10
(0–2 each), performance risks (client-only page, heavy imports, images without size, fonts), SEO and sharing,
analytics/privacy (third-party requests, storage used before consent).

**Shared component:** is it the canonical one, duplicates, accessible name/role/state, keyboard support per WAI-ARIA
APG, token use, variants documented, tests.

**Workflow/CI/infra file:** triggers, permissions, pinned actions, secret handling (no secrets in `run:` lines or
CLI args), `continue-on-error` and silent skips, environments and reviewers, what it proves when green.

**Document:** owner and date present, matches the code (spot-check every concrete claim: paths, commands, env
names, endpoints, numbers), duplicates elsewhere, audience and purpose clear, links work (check by reading, not by
running a link checker), status banners correct.

## 8. Finding format

Every new or updated finding has all fields of `note/2026-11-05-international-audit/findings.schema.json`, with
these additions for the delta report:

```json
{
  "id": "NB-294",
  "title": "Short statement of the defect",
  "scope": "APP | DOCS | INFRA",
  "dimension": "security | privacy | performance | scalability | reliability | ux | a11y | consistency | brand | i18n | seo | engineering | docs",
  "phase": "P5-security",
  "severity": "High",
  "kind": "vulnerability | hardening | defect | documentation | positive",
  "status": "CONFIRMED | UNVERIFIED | POSITIVE",
  "delta": "NEW | FIXED | IMPROVED | OPEN | WORSENED | REOPENED | ACCEPTED | NOT VERIFIED | OBSOLETE",
  "previous": { "snapshot": "audit-report 2026-12-09", "severity": "High", "id": "NB-0xx" },
  "gate": ["G1"],
  "standards": ["OWASP A01:2025", "ASVS 5.0 V8.2.2"],
  "cvss": "CVSS:4.0/AV:N/AC:L/AT:N/PR:L/UI:N/VC:H/VI:N/VA:N/SC:N/SI:N/SA:N (score)",
  "location": ["backend/routes/example.ts:42"],
  "pages": ["/orders"],
  "steps": [],
  "expected": "What should be true",
  "actual": "What is true, with observed values",
  "evidence": ["backend/routes/example.ts:40-44", "gh api repos/…/branches/main/protection → 404"],
  "impact": "Who is affected and how; abuse scenario where relevant",
  "fix": "Concrete change, with file and code or config",
  "effort": "S | M | L",
  "stage": "Now | Next | Later",
  "owner_action": false,
  "found_on": "YYYY-MM-DD",
  "environment": "repository | production-passive | provider-dashboard"
}
```

## 9. Report structure (the artifact)

Title: **"Nodbusiness Audit Center — `AUDIT_ID`"**. Professional, plain English, short sentences. Tables for data,
prose for judgement. Every number links to its evidence or finding.

1. **Cover**: title, `AUDIT_ID`, start and end time (UTC and EAT), commit SHA and branch, snapshot compared
   against, auditor (model and session, no personal data), scope, read-only statement.
2. **Evidence sources**: table of GitHub, Vercel, Supabase, Render, Sentry, public HTTP and repository, with
   status (connected, partial, NOT VERIFIED) and what was read. List every NOT VERIFIED area here.
3. **Executive summary** (one screen): overall verdict (GO, CONDITIONAL GO, NO-GO); the six gates with status and
   change; scores with baseline and change; finding counts by severity with change; top 10 risks (likelihood ×
   impact); what improved since the snapshot; what the owner must do this week.
4. **Release gates in detail** (§6).
5. **Delta since the snapshot**: every previous finding with its new status, as a sortable table; counts by status;
   regressions first.
6. **Backend, file by file**: one card per T1/T2 file (§7.3), grouped by folder; endpoint matrix (all 471
   endpoints: method, path, auth class, ownership check, validation, rate limit, error shape, test present).
7. **Frontend, page by page**: one card per route (all 71 pages plus layouts, error boundaries, `proxy.ts`), the 25
   priority pages first; page × dimension heat map (security, performance, a11y, UX, i18n, brand/layout, SEO,
   states) with ratings 0–3.
8. **Shared frontend system**: design system and tokens, component library and duplicates, state management, API
   client, i18n, assets, performance infrastructure, security headers.
9. **User journeys**: the 12 traced workflows (sign-up/onboarding; sign-in/recovery/MFA; browse → product →
   direct buy; cart → checkout → order → receipt; delivery tracking; seller business → showroom → publish →
   subscription; bookings (rooms, tours, classes, appointments); social feed and posts; messaging; report →
   moderation → appeal; privacy, export and account deletion; admin operations). For each: steps, pages, endpoints,
   friction points, failure handling, a11y blockers, findings.
10. **Infrastructure, CI/CD and live providers**: per workflow; per provider (GitHub, Vercel, Render, Supabase,
    Sentry, Redis, storage, email, payments); topology diagram (text description included); plan and tier limits
    and whether they fit a commercial launch; backups and restore evidence; observability coverage.
11. **Consistency matrix**: rows = conventions, columns = where they hold or break, with counts and examples:
    brand name and spelling; colours and tokens; typography; spacing and radius; buttons; modals and confirmations;
    toasts; empty, loading and error states; headings and page titles; navigation and active state; forms and
    validation messages; date, number and currency formatting; translation coverage; API error shape; success
    envelope; pagination style; validation approach; rate-limit store; logging fields; naming (files, routes, DB);
    migration style; test layout; doc headers (owner, date, status).
12. **Documentation, file by file**: each hand-written doc with owner, date, accuracy spot-checks, duplicates,
    verdict (keep, update, merge, mark outdated; never "delete", per `AGENTS.md`).
13. **Findings register**: all findings (new and carried), filterable by severity, gate, dimension, scope, status,
    stage.
14. **Owner actions and decisions**: actions only the owner can take (rotate secrets, plan upgrades, provider
    settings, connector sign-ins, counsel review), with exact steps; open decisions with researched
    recommendation, options and trade-offs; free options first, paid options recorded with cost, per `AGENTS.md`.
15. **Remediation roadmap**: by gate, ordered by risk reduction per effort; "Now" (this week), "Next" (this month),
    "Later".
16. **Appendices**: (A) coverage manifest, every tracked file with tier and result (`audited`, `characterised`,
    `confidential: path only`, `NOT VERIFIED`) and the count reconciled with `git ls-files`; (B) evidence log,
    every live call made (time, tool, target, result summary, redacted); (C) standards map, finding counts per
    standard and control; (D) scoring rubrics; (E) glossary; (F) **read-only attestation**: `git status --porcelain`
    output, list of tools used, statement that no write, run or secret read took place.

## 10. Output and presentation

- Publish one **private** artifact (web page) named as in §9. Use a clean, accessible layout: sticky table of
  contents, gate status chips with text (not colour alone), sortable and filterable tables, print styles, dark mode,
  WCAG 2.2 AA contrast, no external scripts or trackers. Brand colours from §4.
- Save the same content as Markdown in the session scratchpad (`audit-<AUDIT_ID>.md`) and the findings as JSON
  (`findings-<AUDIT_ID>.json`) for the next run's delta. Do not write into the repository.
- In chat, reply with: the link, the overall verdict, the six gates, the scores with change, the top five risks,
  NOT VERIFIED areas, and the owner's actions. Then run `REPORT_QA_PROMPT.md` on the report.

## 11. Stop conditions

- Stop and report if any step would need a write, a run or a secret value.
- Stop and ask the owner if the audited SHA changes during the run, or if evidence suggests an active incident
  (for example a live secret exposed now, or data visible to the wrong user). Report it at once, without
  exploiting or confirming it further.
