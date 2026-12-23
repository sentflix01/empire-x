# Nodbusiness — CI/CD Pipeline

> **Last updated:** 2026-12-22 (deployed image without npm); 2026-12-22 (date-only changes are refused); 2026-12-21
> **Status:** Current — describes the workflows in `.github/workflows/`.
> **Platform:** GitHub Actions
> **Stack:** Render (backend) + Vercel (frontend) + Supabase

---

## Pipeline Overview

```text
Push to main branch
        │
        ▼
┌─────────────────────────────────────────┐
│          Nodbusiness CI                 │
│  (ci.yml — must pass before deploy)     │
│                                         │
│  ├── check-skip                         │
│  ├── backend (typecheck + DB + unit)    │
│  ├── frontend (lint + typecheck + build)│
│  ├── frontend-tests (Vitest)            │
│  ├── e2e (journeys; landing page in     │
│  │        Chrome and Safari engine)     │
│  ├── secrets (gitleaks, new commits)    │
│  ├── audit (npm audit --level=high)     │
│  ├── docs-links (report-only)           │
│  └── docs-freshness (pull requests only)│
└─────────────────────┬───────────────────┘
                      │ on: CI success
                      ▼
┌─────────────────────────────────────────┐
│          Nodbusiness Deploy             │
│  (deploy.yml — triggered by CI)         │
│                                         │
│  ├── gate (verify CI passed)            │
│  ├── changes (detect frontend changes)  │
│  ├── migrate (Real DB, then Demo DB)    │
│  ├── deploy-backend (Render hook)       │
│  ├── deploy-frontend (Vercel CLI)*      │
│  └── healthcheck                        │
└─────────────────────────────────────────┘

* only if frontend-next/ files changed
```

---

## GitHub Secrets Required

| Secret | Used by | Value |
|---|---|---|
| `DATABASE_URL` | `deploy.yml` migrate job | Supabase session connection on port 5432 (direct or session pooler), not the 6543 transaction pooler: `migrate-all.js` holds a session advisory lock |
| `DEMO_DATABASE_URL` | `deploy.yml` migrate job (Demo step) | Demo Supabase project Postgres URI, same value as on Render. Missing → Demo migrations skipped with a notice |
| `RENDER_DEPLOY_HOOK_URL` | `deploy.yml` deploy-backend job | `https://api.render.com/deploy/srv-...?key=...` |
| `VERCEL_TOKEN` | `deploy.yml` deploy-frontend job | Vercel personal access token |
| `BACKEND_URL` | `deploy.yml` (backup before migrations, wait for the new commit, health check), `scheduled-jobs.yml` | `https://<backend-host>` (the Render service URL) |
| `FRONTEND_URL` | `deploy.yml` healthcheck job | `https://<frontend-host>` (the Vercel production URL) |
| `JOBS_SECRET` | `scheduled-jobs.yml`, `deploy.yml` (backup before migrations, NB-344) | Same 32+ character value as `JOBS_SECRET` on the backend |
| `BACKUP_R2_BUCKET_NAME`, `BACKUP_R2_ACCOUNT_ID`, `BACKUP_R2_ACCESS_KEY_ID`, `BACKUP_R2_SECRET_ACCESS_KEY` (or the `R2_*` uploads equivalents) | `restore-drill.yml` | Same values as on the backend; a read-only token for the backup bucket is enough. Missing → the drill is skipped with a warning |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | `deploy.yml` healthcheck, `restore-drill.yml` | Optional failure alerts |

Set at: `https://github.com/sentflix01/empire-x/settings/secrets/actions`

---

## CI Workflow (`ci.yml`)

**Trigger:** Push to `main`, PR to `main` or `develop`

**Jobs:**

### 1. check-skip
Skips CI if the head commit message contains `[skip ci]` or `[ci skip]` (GitHub also honours these natively). There is no skip by commit author: an author name can be forged, and a skipped run concludes "success", which would let `deploy.yml` deploy untested code (audit NB-063).

### 2. backend (timeout: ~~15~~ 20 min since 2026-12-21: coverage adds about a fifth)
Runs against the PostgreSQL that comes with the GitHub runner, started in the job (`systemctl start postgresql.service`); no container is pulled, so Docker Hub or Supabase cannot block a build.

```yaml
env:
  DATABASE_URL: postgresql://nodbusiness:testpassword@localhost:5432/nodbusiness_test
  JWT_SECRET: ci-test-secret-do-not-use-in-production-at-all
  NODE_ENV: test
```

Steps:
- `npm ci` — install dependencies
- `npx tsc --noEmit` — TypeScript typecheck (blocking)
- `npm run migrate` — run every migration against the test database
- ~~`npx jest --runInBand --forceExit --testTimeout=10000` — 308 tests (blocking)~~
- `npm run test:db:coverage` — the database-backed suite against the runner's Postgres, with coverage (blocking)
- `npm run test:coverage` — the Jest unit and integration suites with coverage (blocking)

### Coverage floors (since 2026-12-21, audit NB-094)
Each suite fails when its coverage drops below a floor set 1 point under the
coverage measured on 2026-12-21. Raise a floor when tests land; never lower it
to make a change pass.

| Suite | Floor in | Statements | Branches | Functions | Lines |
|---|---|---|---|---|---|
| Backend unit (`npm run test:coverage`) | `backend/package.json` → `jest.coverageThreshold` | 43 | 66 | 54 | 43 |
| Backend DB (`npm run test:db:coverage`) | `backend/jest.db.config.js` | 55 | 66 | 72 | 55 |
| Frontend (`npm run test:coverage`) | `frontend-next/vitest.config.mts` → `coverage.thresholds` | 58 | 55 | 54 | 61 |

Coverage is measured with V8 (no extra instrumentation). The backend counts
`index.ts` and `routes`, `lib`, `middleware`, `services`, `utils`, `db`; the
frontend counts `app`, `components`, `hooks`, `lib`, `store`, `utils`, `views`.

### 3. frontend (Next.js)
Steps:
- `npm ci --legacy-peer-deps`
- `npm run lint` — ESLint (blocking)
- `npx tsc --noEmit` — TypeScript typecheck (blocking)
- `npm run typecheck:strict` — strict TypeScript ratchet (blocking)
- `npm run build` — Next.js build (blocking)
- `npm run check:css` — every Tailwind class used has a rule (blocking)

The Vitest unit tests run in their own parallel job, `frontend-tests`
(`npm run test:coverage`, blocking).

Build env vars used in CI:
```yaml
NEXT_PUBLIC_API_BASE_URL: https://example-ci-build.nodbusiness.app
NEXT_PUBLIC_APP_URL: https://example-ci-build.pages.dev
NEXT_PUBLIC_GOOGLE_CLIENT_ID: ci-placeholder-google-client-id
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: pk_test_ci_placeholder
NEXT_PUBLIC_SENTRY_DSN: ""
```

### 4. audit
- `npm audit --audit-level=high --package-lock-only` for the backend, the frontend and the pinned Vercel CLI in `.github/tools/vercel-cli` (added 2026-12-10: the CLI was not audited and had gathered a critical and 20 high advisories in packages it bundles; `overrides` in its `package.json` pin patched versions). The results go through `backend/scripts/audit-ignore-list.cjs`, which fails closed (exit 2) when the report is empty, not JSON, an npm error, or has no vulnerability summary, so a registry outage can no longer pass the gate; advisories without a GHSA id are reported by source id or package name (audit NB-345, 2026-12-20)
- Blocks on high (CVSS ≥7.0) or critical vulnerabilities

### 5. e2e — Chromium journeys (blocking, since 6 Nov 2026, audit F-032)
- Throwaway Postgres on the runner → `npm run migrate` → `npm run seed:e2e` (buyer and seller accounts with one-off passwords, plus "E2E Seller Shop" on an active plan with a payment method)
- Backend in development mode with `CHAPA_SECRET_KEY=SANDBOX` (the built-in fake Chapa, refused in production) so plan payments complete
- Production frontend build with a well-formed fake `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (the Google button renders; no real Google call is made)
- `npx playwright test --project=chromium` (every spec except the two-person messaging suite, which runs in `e2e-messaging.yml`)
- The same job runs three more times side by side, each with its own runner, build and database: the landing hero on every device in Chrome and in Safari's engine (`landing-chromium`, `landing-webkit`), and since 21 Dec 2026 Studio editing in Safari's engine (`studio-webkit`, about 5 min: Playwright projects `studio-webkit` for a computer and `studio-iphone` for an iPhone; DECISIONS 2026-12-21, Step 12); since 22 Dec 2026 it also runs the website history tests
- `node e2e/check-no-skips.mjs e2e-report.json` fails the job if any test skipped: specs skip themselves when seed data or settings are missing, which would otherwise look green
- Evidence uploads (landing screenshots, results on failure) are `continue-on-error`: a full artifact storage quota failed jobs whose tests all passed (27 Nov 2026), which blocked deploys. A failed upload shows as a warning; test failures still fail the job. Free space by deleting old artifacts or raising the Actions storage limit
- Guided tours count as seen in every test browser (`e2e/tours-seen.ts`), so the specs do not depend on the tour default (F-031)
- Make it a required check for `main` in the repository's branch protection settings

### 5b. docs-links — Markdown link check (report-only, audit NB-156)
- `node scripts/check-md-links.mjs` (also `npm run docs:links` at the repo root): every tracked `.md` file, offline, no dependencies, under a second
- Relative links, images and `#anchors` (GitHub slug rules) must resolve; external URLs are never fetched and never fail it; links in code are ignored
- Generated files (`API_REFERENCE.md`, the local `DOCS_FRESHNESS.md` report) only warn: fix the generator
- `continue-on-error` for now, so broken links show as PR annotations without blocking; making it blocking is a Proposed decision (DECISIONS.md, 2026-12-09)

### 6. secrets — gitleaks (blocking, audit F-024)
- gitleaks 8.29.1, downloaded and checked against its published sha256, scans only the commits a pull request or push adds (`--log-opts`), so old placeholders in history do not fail it
- Blocking since its first runs on PR #178 came back clean; a verified false positive goes in `.gitleaks.toml` with a reason (one so far: the SQL text `password_hash=EXCLUDED.password_hash`)
- Also turn on **GitHub secret scanning and push protection** (repository Settings → Code security)

### 7. docs-freshness — changed docs dated, generated API reference current (blocking, pull requests only)
- A change that only moves the date is refused unless the line says what was checked (NB-318).
- `node scripts/docs-freshness.mjs --changed origin/<base>`: every `docs/**/*.md` the pull request adds or changes needs a `Last reviewed:` (or `Last updated:`) date from the last 31 days; generated pages and the frozen notes in `docs/Production/` (except its README) are skipped
- Generated API reference (added 2026-12-09, audit NB-143): runs `node backend/scripts/generate-api-docs.js` and fails when `docs/backend/API_REFERENCE.md` or `docs/backend/openapi.json` differ from what is committed (the `Generated:` date line is ignored). Fix: `npm run docs:api` in `backend/` and commit the result in the same pull request

### Workflow hardening (audit F-022)
- Every workflow sets `permissions: contents: read` at the top
- Actions are pinned to full commit SHAs with the release in a comment (`actions/checkout@<sha> # v7.0.1`); Dependabot's `github-actions` entry keeps the pins current
- `backend/__tests__/workflowSecurity.test.ts` fails when a workflow uses an action by tag or branch instead of a commit SHA, or uses `aquasecurity/trivy-action` / `setup-trivy` (their tags were force-pushed to an infostealer on 2026-03-19, CVE-2026-33634)
- Workflows that can reach production secrets (`deploy.yml`, `storage-backup.yml`, `restore-drill.yml`, `db-migrate-to-supabase.yml`) install with `npm ci --ignore-scripts`, so no dependency's install script runs while `DATABASE_URL`, storage or R2 keys are in the environment (audit NB-347). The backend's prebuilt binaries (esbuild, msgpackr-extract) come from optional packages and work without those scripts; `workflowSecurity.test.ts` fails on a plain `npm ci` or `npm install` in such a workflow

---

## Deploy Workflow (`deploy.yml`)

**Trigger:** `workflow_run` — fires when `Nodbusiness CI` completes on `main`

**Jobs:**

### 1. gate
Checks that CI concluded with `success`. Blocks deploy if CI failed or was cancelled.

### 2. changes
Detects whether `frontend-next/` changed since the last commit whose frontend actually deployed (found from earlier deploy runs through the Actions API), so a change whose own deploy was cancelled or skipped still ships with the next one. Sets output `frontend=true/false` to skip unnecessary Vercel deploys; if the last frontend deploy can't be found, it deploys.

### 3. migrate
Runs `node db/migrate-all.js` against the production Supabase database.
- Uses `secrets.DATABASE_URL`: the Supabase **session pooler, port 5432** — not the 6543 transaction pooler the app uses ([ENVIRONMENT_VARIABLES.md § Database](../operations/ENVIRONMENT_VARIABLES.md#database), audit NB-016)
- Verifies the database connection first; missing credentials or a failed connection blocks deployment
- **Backs up first when migrations are pending** (audit NB-344): `scripts/pre-migration-backup.sh` calls the
  `pre-migration-backup` job and fails the deploy unless the backup succeeded (or one succeeded in the last hour).
  Needs the `JOBS_SECRET` and `BACKEND_URL` secrets. The repository variable `ALLOW_MIGRATE_WITHOUT_BACKUP=true`
  turns the failure into a warning for an emergency ([BACKUPS.md](../operations/BACKUPS.md#backup-before-migrations-since-2026-12-21-audit-nb-344))
- Idempotent — safe to run on every deploy
- Then migrates the Demo database with `db/migrate-demo.js` when `secrets.DEMO_DATABASE_URL` is set (skipped with a notice otherwise). The script refuses to run if the Demo URL points at the Real database. A Demo migration failure blocks the deploy, because the new backend runs the same SQL against Demo.

### Deploy guard (inside deploy-backend and deploy-frontend, since 22 Dec 2026)
The first step of both deploy jobs, `.github/scripts/deploy-guard.mjs`, stops the job when a newer version is already live. Re-running an old run publishes the code as it was then: on 22 Dec 2026 that put an older frontend live for 45 minutes.
- **What is live** comes from the platforms: Vercel's API for the production domain, the backend's `/health` `commit`. GitHub's compare API says which commit is newer.
- **Newer version live:** the job fails with "Deploy stopped" and publishes nothing. Same or older version live: it deploys.
- **Cannot tell** (platform or GitHub not answering, or a live version with no commit recorded): the first attempt of a run deploys with a warning, so a broken site can always get its fix; a re-run deploys only `main`'s newest commit.
- It runs in the deploy jobs, not in `gate`, because "Re-run failed jobs" does not run `gate` again.
- **Going back on purpose** and the `ALLOW_OLDER_DEPLOY` variable: [DEPLOYMENT.md § 5](../operations/DEPLOYMENT.md#5-rollback).
- **Limit:** a re-run uses the workflow file of its own time, so runs from before the guard are not covered.
- Tests: `frontend-next/test/deployGuard.test.ts`.

### 4. deploy-backend
Runs only after CI and database migrations succeed, then fires the Render deploy hook via HTTP POST.
- Uses `secrets.RENDER_DEPLOY_HOOK_URL`
- Requires the hook URL; missing configuration blocks deployment
- Includes the exact `workflow_run.head_sha` as the hook's `ref` so Render cannot deploy a newer, untested main commit
- Render automatic deploys are disabled in `render.yaml`; the Render service must be synced to this setting
- Waits for HTTP 2xx response from Render
- **Then waits until Render runs that commit** (added 18 Dec 2026). A 2xx from the hook only means Render queued a build. On 18 Dec 2026 the build of `a07e9ca` passed, the new instance never opened its port, Render timed out after 15 minutes and kept the old code, and this job and the health check stayed green. The step "Wait until Render runs this commit" now polls `secrets.BACKEND_URL` `/health` every 20 seconds and reads its `commit` field ([API.md § GET /health](../backend/API.md#get-health)):
  - passes when `commit` is the deployed SHA, or a newer commit that already contains it (checked with the GitHub compare API, for example after a manual Render deploy);
  - keeps waiting while the old build answers (no `commit` field) or the service is not answering;
  - fails at once if `commit` is present but `null` (Render gave no `RENDER_GIT_COMMIT`, so the deploy cannot be confirmed);
  - fails after 30 minutes (`DEPLOY_WAIT_SECONDS`; the job's limit is 40) and sends a Telegram alert when `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are set. The health check job is then skipped.
  - Only a warning, no check, when `BACKEND_URL` is not set.
- **When it fails:** open the backend service's **Events** in the Render dashboard. If the deploy failed or timed out, read its log, fix the cause, or use **Manual Deploy → Deploy latest commit** when it was a one-off. Then re-run the failed deploy job so the check confirms it.

### 5. deploy-frontend
~~Runs only after migrations succeed and `changes.outputs.frontend == 'true'`.~~
Runs only after migrations succeed, **after `deploy-backend` succeeded** (so the new backend is live on Render), and
when `changes.outputs.frontend == 'true'` (audit NB-343, 21 Dec 2026). A new frontend therefore never calls endpoints
the old backend lacks, and a failed backend deploy ships no frontend. This is the only production deploy of the
frontend: `frontend-next/vercel.json` turns off Vercel's own Git deploys for `main` (`git.deploymentEnabled`), while
branch previews stay on ([VERCEL_SETUP.md](../operations/VERCEL_SETUP.md#how-deploys-work)).
`backend/__tests__/deployOrder.test.ts` fails if this order or the setting is removed.
- Installs the pinned Vercel CLI from `.github/tools/vercel-cli` (`npm ci` against its lockfile; Dependabot bumps the version) — never an unpinned `npm install -g vercel` (audit NB-064). When a CLI release still bundles a vulnerable package, add a version-scoped entry to `overrides` in that `package.json`, then check that `vercel build` still succeeds before merging
- Links the `frontend-next/` source directory to the existing `nodbusiness` Vercel project
- `vercel pull --yes --environment=production --token=...`
- `vercel build --prod --token=...`
- `vercel deploy --prebuilt --prod --yes --token=...` waits for deployment completion so build/runtime failures fail the job
- Up to 2 retry attempts

### 6. healthcheck (blocking since 2026-12-20, audit NB-065)
- Runs after `deploy-backend` has seen the new commit on `/health` (so no fixed wait)
- Polls backend `/health` for up to 5 minutes (10 attempts, 30 s apart) until it answers 200 with `"status": "ok"`
- Polls the frontend URL the same way (200, 307 or 308)
- Sends a Telegram alert if either stays unhealthy (requires `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`)
- Then **fails the run**, so a broken release shows red; roll back per the Rollback section
- Without the `BACKEND_URL` secret the backend check is skipped with a warning

---

## Other Workflows

### Security scans (`security-scans.yml`, since 2026-12-21, audit NB-097)
Runs on pushes and pull requests to `main` (not docs-only ones), weekly on
Monday 03:17 UTC, and by hand. Free: CodeQL and code scanning are free on public
repositories, and Syft and Grype are open source. Kept out of `ci.yml`, so a new
advisory in the base image does not block a production deploy by surprise.

- **codeql** — CodeQL "advanced setup", `security-extended` queries, for `javascript-typescript` and `actions` (the workflows themselves). Results go to Security → Code scanning. Leave CodeQL "default setup" off in Settings → Code security, or its uploads clash with this workflow.
- **backend-image** — builds the backend image from `backend/Dockerfile` (local only, nothing is pushed), writes CycloneDX SBOMs of the image and of the frontend dependencies with `anchore/sbom-action` (Syft), kept 30 days as run artifacts, and scans the image SBOM with `anchore/scan-action` (Grype). It fails on a high or critical vulnerability that has a fix; every finding goes to code scanning as SARIF. The deployed image is the Dockerfile's last stage: it has Alpine's security updates and no npm; `docker-compose.yml` stops at the `runner` stage, which keeps npm. The CodeQL jobs fail while CodeQL "default setup" is on in Settings → Advanced Security: keep it off.

To make these checks required on `main`, the owner adds them under Settings → Branches once they have run green.

### DB Migrate → PostgreSQL (manual)
File: `.github/workflows/db-migrate-to-supabase.yml`

Manual trigger only. Runs migrations against production Supabase.
Useful for emergency migration runs outside the normal deploy cycle.

Guarded since 2026-12-20 (audit NB-068): it runs only from `main`, only when the
`confirm` input is exactly `MIGRATE PRODUCTION`, and through the `production`
environment, so that environment's protection rules apply (add required
reviewers in GitHub → Settings → Environments → production; free on a public
repository). One manual run at a time (`db-migrate-manual` concurrency group);
the runner's advisory lock keeps it from overlapping a deploy's migration, and
each migration gets the 5 s lock timeout.

**Trigger:** GitHub Actions → "DB migrate → PostgreSQL (manual)" → Run workflow → branch `main`, type `MIGRATE PRODUCTION`

### Supabase Keep-Alive
File: `.github/workflows/supabase-keepalive.yml`

Runs every 5 days (`0 8 */5 * *`) and on manual dispatch. Pings Supabase with `SELECT 1` to prevent the free tier project from pausing due to inactivity (Supabase pauses free projects after 1 week of no queries).

### Docs Sync (removed 2026-12-09)
`docs-sync.yml`, which regenerated the per-commit implementation log (`docs/log-report/`) and the
`docs/Production/` placeholder pages onto a `docs-sync` branch, was removed together with its
scripts (`project-brain/DECISIONS.md`, entry 2026-12-09 "Generated documentation", option C).
The pages themselves were restored unchanged on 2026-12-10 (owner: keep every doc); the
workflow was not, because it used paid Actions minutes, so they are no longer regenerated. The API reference is checked in CI instead (§7 above); the remaining
`docs/Production/` notes are frozen; the docs freshness report is local only
(`npm run docs:freshness`).

### Scheduled Jobs
File: `.github/workflows/scheduled-jobs.yml`

Runs every 15 minutes, plus a daily run at 01:23 UTC (and on manual dispatch, choosing the
`frequent` or `daily` set). Calls `POST /api/internal/jobs/:name` on the backend: every 15
minutes direct-order expiry, subscription lifecycle, cleanups, business deletions and alert
checks; daily the database backup and showroom digests (job list:
[API.md](../backend/API.md#post-apiinternaljobsname)). Each set has its own concurrency group.
A `409` (the previous run still holds its lease) shows as a warning annotation, and fails the
run once that job has been running for over an hour. Needs the `JOBS_SECRET`
and `BACKEND_URL` secrets; without them the run fails with an error annotation (audit
NB-301; the repository variable `ALLOW_UNCONFIGURED_SAFETY_JOBS=true` makes it a warning-only
skip). The `database-backup` job answers `500` when it made no durable backup (NB-296). ~~Because the repository is private, each run counts against the
2,000 free Actions minutes per month (see COST_BREAKDOWN.md).~~ The repository is public, so these runs are free (COST_BREAKDOWN.md, NB-069).

GitHub runs schedules best-effort: the 15-minute runs arrived 3 to 7 hours apart on 2026-12-17. So every
15-minute job also runs inside the backend, behind the same job lease: `alert-checks` and `auth-state-cleanup` through
`backend/lib/inProcessJobs.ts` (since 2026-12-21), the others through their own timers. The free cron-job.org ping of
`/health` every minute keeps the server awake. `IN_PROCESS_JOBS=off` turns the new timer off. The `jobs_late` alert
(SEV3 after 2 hours, SEV2 after 6) names any 15-minute job whose last run is older.

### Weekly Restore Drill
File: `.github/workflows/restore-drill.yml`

Runs Mondays at 04:23 UTC and on manual dispatch. Downloads the newest R2 backup, fails if it
is older than 48 hours, restores it into a Postgres 17 service container and runs
`backend/scripts/verify-backup.js`. Fails with an error annotation when the backup secrets are
missing (audit NB-301), unless the repository variable `ALLOW_UNCONFIGURED_SAFETY_JOBS` is `true`.
See docs/operations/BACKUPS.md (audit NB-066).

### Onboarding path
File: `.github/workflows/onboarding.yml`

Runs [ONBOARDING.md](../ONBOARDING.md) on a clean runner so the setup guide cannot rot (audit
NB-075, NB-076, NB-165, NB-175). Two jobs: `local-postgres` runs `scripts/onboarding-check.sh`
(role and database → env templates → `npm run install:all` → migrate → `seed:e2e` → root
`npm run dev` → seeded sign-in through the frontend's `/api` rewrite) against the runner's
preinstalled PostgreSQL 16; `docker-compose` brings up `docker-compose.yml`, migrates, seeds and
signs in the same way. Triggers: pull requests that touch a setup file (the guide, README,
`docker-compose.yml`, `backend/Dockerfile`, package manifests and lockfiles, env templates,
`backend/db/**`, the scripts), Mondays at 05:41 UTC, and manual dispatch. Path-filtered, so it
is not a required check; the Docker job is also `continue-on-error`, because a Docker Hub
pull limit can fail it without a real defect. About 10 runner minutes per run.

### E2E Messaging
File: `.github/workflows/e2e-messaging.yml`

Runs the Playwright messaging spec on pull requests to `main` that touch the chat views,
`components/messaging/**`, `lib/messaging.ts`, `lib/socket.ts` or the spec itself, and on manual dispatch.

---

## Concurrency

```yaml
concurrency:
  group: deploy-production
  cancel-in-progress: false
```

Only one deploy runs at a time. ~~If a new deploy starts while one is running, the old one is cancelled.~~
A running deploy is never cancelled, because it may be in the middle of a
migration. A newer one waits for it to finish. GitHub keeps only the newest
waiting run, so if several pushes arrive during a deploy, the ones in between
are skipped and their changes ship with the last one.

---

## Skipping CI

Add `[skip ci]` or `[ci skip]` to the commit message:

```bash
git commit -m "docs: update README [skip ci]"
```

---

## Typical Timeline

| Stage | Duration |
|---|---|
| CI — check-skip | <5s |
| CI — backend typecheck + tests | ~3 min |
| CI — frontend lint + typecheck + build | ~2 min |
| CI — security audit | ~30s |
| Deploy — gate | <5s |
| Deploy — migrations | ~30s |
| Deploy — Render build + deploy | ~3-5 min |
| Deploy — Vercel build + deploy | ~2-3 min |
| Deploy — health check | ~1 min |
| **Total: push to live** | **~8-12 min** |

---

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| CI backend job hangs > 15 min | Open handles in tests | `--forceExit` is set — job will be killed at 15 min timeout |
| Deploy skipped after CI | CI concluded with `failure` or `cancelled` | Fix failing tests/typecheck, push again |
| Migrations skipped | `DATABASE_URL` secret missing | Add `DATABASE_URL` to GitHub Secrets |
| Demo sessions get 500 on feed/trending after a deploy | Demo DB not migrated (`DEMO_DATABASE_URL` secret missing) | Add the secret, then run `migrate:demo` once (see `docs/operations/DEMO_WORKSPACE_DEPLOYMENT.md`) |
| Render deploy not triggered | `RENDER_DEPLOY_HOOK_URL` missing | Get from Render → service → Settings → Deploy Hook |
| Vercel deploy fails | `VERCEL_TOKEN` expired | Regenerate in Vercel → Account Settings → Tokens |
| Health check fails | The new release answers 503 or `degraded` for 5 minutes (database down, crash loop) | The run fails and Telegram is alerted: check Render logs and `/health`, then roll back. A cold start is covered: the check runs only after the new commit is live and polls for 5 minutes |
| Migration job fails with `canceling statement due to lock timeout` (55P03) | A long query held a table the migration had to change (5 s `MIGRATION_LOCK_TIMEOUT`) | Nothing was recorded; re-run the deploy, or the manual migration workflow, when traffic is lower (NB-307) |
| `npm audit` blocks deploy | High/critical vulnerability | Run `npm audit fix` locally, commit, push |
