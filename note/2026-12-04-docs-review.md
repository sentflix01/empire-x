# Review of `docs/` against the code — 2026-12-04

Scope: everything under `docs/` on `main` at `d120409` (1,902 files: 258
hand-written pages, 781 generated `Production/` pages, 862 generated
`log-report/` pages, `backend/openapi.json`). Each claim below was checked
against the code on the same commit; the commands are repeatable (see
"Method" at the end).

## Verdict

The handbook is large and was well kept until about 23 November. Since then
39 code commits have landed and the docs have not followed. More important
than the age: a small number of pages are **wrong in ways that matter** —
legal pages name the wrong data processors, two documented settings do
nothing, the funding documents disagree with each other by a factor of 200,
and a PCI evidence file cites ten policies that do not exist. Those come
first; the rest is maintenance.

| Severity | Count | Meaning |
|---|---|---|
| P0 | 4 | Wrong information with legal, security or money consequences |
| P1 | 6 | Wrong information that misleads a developer or operator |
| P2 | 5 | Stale or incomplete, but not misleading |
| P3 | 3 | Hygiene |

---

## P0 — fix before anyone relies on these pages

### P0-1 Privacy Policy, DPA and GDPR register name the wrong processors

`docs/legal/PRIVACY_POLICY.md`, `docs/legal/DPA_TEMPLATE.md`,
`docs/compliance/GDPR_AUDIT.md` (§7) and
`docs/compliance/ETHIOPIA_DATA_PROTECTION.md` list **Neon, Railway, SendGrid,
Firebase and Flutterwave**. None of these is used by the code. They omit
processors the code does send personal data to: **Supabase** (database),
**Render** (API), **Resend** (email), **Sentry** (errors), **OpenAI, Gemini,
Anthropic** (AI features) and, in the privacy policy, **Vercel**.

The in-app agreement (`frontend-next/views/ServiceAgreement.tsx`) already
names Supabase, Render, Sentry and the AI providers, so the published policy
and the product disagree. `GDPR_AUDIT.md` also states "Transfer Impact
Assessments: Completed for all high-risk transfers"; no TIA exists in the
repository.

Fix: one sub-processor register (provider, purpose, data, region, transfer
mechanism) that the privacy policy, DPA and GDPR/Ethiopia pages all link to;
remove the TIA claim until the assessments exist. Needs legal review before
publication.

### P0-2 Two documented settings have no effect

`docs/operations/ENVIRONMENT_VARIABLES.md`:

- `JWT_EXPIRES_IN` is documented as the refresh-token lifetime. The code
  reads **`JWT_REFRESH_EXPIRES_IN`** (`backend/routes/auth.ts:146`). An
  operator shortening sessions by following the doc changes nothing; the
  refresh lifetime stays 7 days.
- `VAPID_EMAIL` is documented (and listed in `render.yaml`). The code reads
  **`VAPID_SUBJECT`** (`backend/routes/push.ts:13`) and otherwise falls back
  to `mailto:support@nodbusiness.app`.

Fix: correct the names in the doc, `render.yaml` and `.env*.example` (or
accept both names in code). This is a doc fix with a security edge, so it is
first in the queue.

### P0-3 Funding documents disagree on infrastructure cost by ~200×

- `docs/investor/pitch/FINANCIAL_PROJECTIONS.md:111` — infrastructure
  "Railway + Neon + Vercel", **$400/month, $4,800/year**.
- `docs/finance/FINANCIAL_MODEL.md:96` — **$24K** in year 1.
- The production blueprint (`folder/real/20-infrastructure-budget/`, branch
  `claude/nodbusiness-blueprint-folder`) — about **$1.12M** for the first 12
  months of a launch sized for a million users.

These cannot all go to investors. Which one is right depends on an owner
decision (launch scale and stack), so this review does not pick one.

### P0-4 PCI evidence file cites evidence that does not exist

`docs/compliance/PCI_SAQ_A_EVIDENCE.md` points to `docs/security/` and ten
files in it (security policy, risk assessment, encryption and access-control
policies, vendor register, `PEN_TEST_2026.md`, scan results, audit-log
sample), plus `scripts/verify-backup.js`,
`docs/infrastructure/NETWORK_DIAGRAM.md` and
`docs/people/BACKGROUND_CHECK_POLICY.md`. **None exist.** An SAQ-A
attestation built on this file would assert controls that have no
documentary evidence.

Fix: mark each item as "not yet written" with an owner, or remove the
reference; do not sign the SAQ until each is real.

---

## P1 — misleads a developer or operator

### P1-1 Generated docs have stopped reaching `main`

`docs-sync.yml` regenerates `docs/Production/`, `docs/log-report/` and the
API reference after every green CI run, but pushes them to the `docs-sync`
branch, and they only reach `main` through a pull request. None has been
opened since #281 (23 Nov). The branch now holds **111 changed files**
(51 Production pages, 59 log reports, `API_REFERENCE.md`) that `main` lacks.

Fix: open a PR from `docs-sync` now; then either open one on a schedule or
let the workflow open/update the PR itself.

### P1-2 `docs/backend/API.md` covers 124 of 319 endpoints and documents removed ones

The generated `openapi.json` has 319 paths; **195** are not mentioned in
`API.md`. `API.md` still documents **14 paths that no longer exist**,
including the whole `/api/mewacho/*` surface, `/api/referral/apply` and
`/api/social/block`. Its header ("Every endpoint documented", production base
URL `https://api.nodbusiness.app`) is not true today.

Fix: make the generated reference (`API_REFERENCE.md` / `openapi.json`) the
single endpoint list; reduce `API.md` to conventions (auth, errors,
pagination, versioning) and link to it.

### P1-3 Database docs miss half the schema

The migrations create **97 tables**. `docs/backend/DATABASE.md` does not
mention **52** of them and `docs/architecture/ERD.md` does not mention **49**
— including money and security tables: `user_mfa`, `audit_logs`,
`commissions`, `profile_owner_payouts*`, `order_inventory_reservations`,
`business_api_keys`, `business_webhooks`, `webhook_events`. `DATABASE.md`
says "90 migrations, `migrate.js` to `migrate91.js`"; the latest is
`migrate92.js`.

Fix: generate the table list (name, columns, owning migration) from the
migrations, as `Production/backend/db/migrations.md` already partly does, and
keep only conventions and money/security notes by hand.

### P1-4 Onboarding sends new developers to files that are gone

`docs/ONBOARDING.md` (reviewed 2026-11-13) lists key files as `.js` —
`backend/index.js`, `utils/crud.js`, `lib/ai.js`, `lib/featureFlags.js`,
`lib/queue.js`, `middleware/auth.js` — all now `.ts`. Its "add a feature"
recipe uses `require('./routes/feature')`, `nodemon` and `migrate9.js`; the
backend is TypeScript run by `tsx`, and new migrations are `migrate93.js`
onward. It asks new people to "create a Mewacho group" and lists Mewacho
files; Mewacho has been removed from the code. The setup commands themselves
(ports 3001/3002, `npm run migrate`, `docker compose up`) are still correct.

The same `.js` paths appear in `ENGINEERING_STANDARDS.md`, `ADR.md`,
`THREAT_MODEL.md` and `TECHNICAL_DEBT.md` (16 references in all). Mewacho is
still described in 12 hand-written docs.

### P1-5 One production domain is not decided, and the docs use four

`nodbusiness.app` (53 docs, 15 code files), `nodbusiness.com` (13 docs),
`nodbusiness.vercel.app` (12 docs, 7 code files), `onrender.com` (15 docs)
and `empirex.app` (1 doc, in the VAPID example). `API.md` gives
`api.nodbusiness.app` as production. Users, email links, OAuth redirect URIs
and the CSP all depend on this. Owner decision needed; then one
`docs/operations/DOMAINS.md` that the others link to.

### P1-6 Main is missing fixes already written on the working branch

On `main`, `TECHNICAL_DEBT.md` TD-022 still recommends storing backups in the
public uploads bucket, and TD-011/TD-026 are "Not started". The corrected
docs (and code) are on `claude/sweet-volta-a7tv90`, not yet merged.

---

## P2 — stale or incomplete

1. **Readiness scorecard** (`PRODUCTION_READINESS_SCORECARD.md`, 2026-08-24)
   quotes "23 suites / 293 backend + 17 files / 103 frontend + 8 E2E" and
   "371 endpoints". Today: **183** backend test files, **140** frontend test
   files (945 tests), **27** E2E specs, **319** paths / 392 operations. It
   grades Documentation **A**; this review would not.
2. **Environment variables**: 54 variables the code reads are not in
   `ENVIRONMENT_VARIABLES.md` — operational ones include `API_PROXY_SECRET`,
   `CHAPA_WEBHOOK_SECRET`, `JOBS_SECRET`, `ADMIN_ONLY_MODE`,
   `DEMO_ENABLED`/`DEMO_*`, `ENABLE_QUEUE_WORKERS`/`_PRODUCERS`,
   `ENABLE_SOCKET_REDIS_ADAPTER`, `DATABASE_URL_REQUIRE_TLS`,
   `AI_*_LIMIT_PER_HOUR`, `CLOUDFLARE_AI_TOKEN`; the rest are test/E2E
   switches. Documented but read by nothing: `COMMISSION_RATE`,
   `DB_POOL_MIN`, `GOOGLE_CLIENT_SECRET`, `STORAGE_SUPABASE_URL`,
   `UPSTASH_REDIS_REST_URL`/`_TOKEN`, `NEXT_PUBLIC_APP_VERSION`,
   `NEXT_PUBLIC_CHAPA_PUBLIC_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`,
   `NEXT_PUBLIC_VAPID_PUBLIC_KEY`.
3. **CI/CD doc** (`infrastructure/CI_CD_PIPELINE.md`) does not describe
   `scheduled-jobs.yml`.
4. **Decision records** cite files that do not exist:
   `decisions/showroom-external-api-implementation.md` (7 backend files:
   `credentialEncryption`, `ssrfValidator`, `proxyGateway`, `externalSources`,
   `proxy`…) and `patent/FILING_PACKAGE.md` /
   `TRADE_SECRET_REGISTER.md` (`aiPricing`, `qualityScore`,
   `discoveryRanking`, `templatePricing`, `routes/templates`,
   `routes/marketplace`). For the patent pages this matters: a filing should
   describe what is built, or say plainly that it is not.
5. **Old version numbers**: `growth/INTERNATIONALISATION.md` says Tailwind v3
   (4.3 installed); `TECHNICAL_DEBT.md` mentions Node 20/24 and
   TypeScript 7 (Node 22, TypeScript 5.9); `showroom-external-api-decisions.md`
   says Node 18.

## P3 — hygiene

1. **Roadmap placeholders**: all 155 broken links are in the
   `strategy/v*/README.md` files, pointing to per-feature `audit.md` /
   `tasks.md` pages that were never written. Either write them or turn the
   links into a plain list.
2. **Freshness**: 235 of 258 hand-written pages carry no "Last reviewed"
   date; `DOCS_FRESHNESS.md` was last generated 2026-11-08; four key pages
   were last reviewed in August (`SLO.md`, `SEVERITY_LEVELS.md`,
   `CURRENCY_AND_COMMISSION.md`, the scorecard). Two documented scripts do not
   exist: `npm run i18n:check`, `npm run test:contract`.
3. **Index**: `docs/README.md` still shows the original 20-page tree; 119
   non-roadmap pages (all of `compliance/`, `legal/`, `investor/`, `patent/`,
   `people/`, `trust-safety/`…) are linked from neither it nor
   `project-brain/README.md`. The investor update template uses realistic
   example numbers ("August 2026 | 2,847 MAU"); mark them as examples so they
   are not mistaken for reported traction.

Generated `docs/Production/` keeps 58 pages for deleted source files
(Mewacho, jobs, events, courses, tasks…). They carry a "historical" banner by
design; acceptable, but consider moving them under `Production/_archive/`.

---

## Recommended order

| # | Work | Size | Who decides |
|---|---|---|---|
| 1 | P0-2 env var names (doc + `render.yaml` + examples) | 30 min | — |
| 2 | P1-1 merge `docs-sync`; make the workflow open the PR | 1 h | — |
| 3 | P1-6 merge the working branch (backups, rate limits, Sentry) | review | owner |
| 4 | P0-1 single sub-processor register; legal pages link to it | 1 day + counsel | owner + counsel |
| 5 | P0-3 one infrastructure budget across investor/finance docs | — | **owner** |
| 6 | P1-5 production domain | — | **owner** |
| 7 | P0-4 PCI evidence: mark missing items, assign owners | 2 h | owner |
| 8 | P1-2/P1-3 generate endpoint and table lists; trim hand-written pages | 1–2 days | — |
| 9 | P1-4 ONBOARDING, ADR, standards: `.ts` paths, remove Mewacho | 2 h | — |
| 10 | P2/P3 env table, scorecard, versions, index, dates, roadmap links | 1 day | — |

To stop this recurring: add a CI check (the script below) that fails on
backticked repo paths that do not exist and on env vars read in code but not
documented, and let `docs-sync` open its own PR.

## Method

Checked on a clean checkout of `origin/main` (`d120409`):

- links and backticked paths: every relative link and every
  `` `backend/…` ``, `` `frontend-next/…` ``, `` `docs/…` ``, `` `scripts/…` ``
  path resolved on disk (generated folders excluded);
- env vars: every `process.env.X` in `backend/` and `frontend-next/`
  (tests excluded) against `ENVIRONMENT_VARIABLES.md`, then each unused one
  searched in workflows, `render.yaml` and examples (`FF_*` flags are read
  dynamically and were excluded);
- endpoints: `docs/backend/openapi.json` paths against `API.md`;
- tables: `CREATE TABLE` names in the migrations against `DATABASE.md` and
  `ERD.md`;
- processors: provider names in the legal pages against providers imported by
  backend code and named in `ServiceAgreement.tsx`;
- generated docs: `git diff origin/main origin/docs-sync` and the
  `docs-sync.yml` run history.

The checker is a single Python script kept outside the repository; it can be
added as `scripts/docs-check.py` when item 10 is taken up.
