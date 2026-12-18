# Empire X / Nodbusiness: infrastructure, CI/CD and configuration inventory (read-only)

Repo: `sentflix01/empire-x` (private, per DEPLOYMENT.md:283 and DECISIONS.md:1964). Local HEAD `0581839` (2026-12-18), branch `claude/beautiful-faraday-k20goa`.
Scope read: `.github/**`, `render.yaml`, `docker-compose.yml`, `backend/Dockerfile`, root `package.json`, `scripts/`, `skills-lock.json`, `.claude/settings.json`, `.gitleaks.toml`, 4 env templates (names only), `SECURITY.md`, `DEPLOYMENT_VARIABLES.md`, `GITHUB_SECRETS_*.md`, `docs/operations/*`, `docs/infrastructure/*`, `backend/lib/health.ts`, `backend/lib/sentry.ts`, `backend/index.ts`, `frontend-next/lib/sentry.ts`, `frontend-next/instrumentation*.ts`, `frontend-next/next.config.ts`.
Nothing was modified or run. No network calls were made.

Not present: `vercel.json` (anywhere), CODEOWNERS, `.github/ISSUE_TEMPLATE/`, PR template, CodeQL or any code-scanning workflow. `skills-lock.json` is empty (`"skills": {}`). `.github/copilot-instructions.md` exists.

---

## 1. Workflows (`.github/workflows/`)

Every `uses:` is pinned to a full commit SHA with a version comment: checkout v7.0.1, setup-node v7.1.0, cache v6.1.0, upload-artifact v7.0.2. Every workflow sets top-level `permissions: contents: read`. Self-hosted runners: none (all `ubuntu-latest`).

| Workflow | Triggers | Jobs → what they check | Extra perms | Secrets (names) | continue-on-error |
|---|---|---|---|---|---|
| `ci.yml` "Nodbusiness CI" | push main (paths-ignore docs/**, **/*.md, db-migrate wf); PR → main, develop; dispatch. concurrency cancel-in-progress | `check-skip` ([skip ci] marker via env var); `backend`: tsc, migrate, `npm run test:db` on runner Postgres 16, jest (Node 22, 15 min); `frontend`: lint, tsc, `typecheck:strict` ratchet, `next build`, `check:css` (Node 22); `frontend-tests`: Vitest (Node **24**); `docs-freshness` (PR only): docs dated ≤31 d, API reference regenerated, `check-env-reference.cjs`; `docs-links` (report-only); `secrets`: gitleaks 8.29.1 (sha256-verified) over new commits; `e2e` matrix (journeys / landing-chromium / landing-webkit; Playwright on a prod build + runner Postgres; `check-no-skips`); `audit`: `npm audit --package-lock-only` high+ for backend, frontend and the pinned Vercel CLI, empty ignore list | none | none (CI-only dummy values inline: DB URL, JWT_SECRET, `NEXT_PUBLIC_*` placeholders) | `docs-links` job (ci.yml:236); upload-artifact steps (ci.yml:433, 445) |
| `deploy.yml` "Nodbusiness Deploy" | `workflow_run` of "Nodbusiness CI" completed on main. concurrency `deploy-production`, no cancel | `gate`: CI event=push, same repo, branch main, conclusion success; `changes`: frontend diff since the last successful "Deploy Frontend" run (uses `gh api` actions runs); `migrate` (environment `production`): checks the CA file, `verify-db.js`, `db/migrate-all.js`, then the Demo DB migrations if the secret is set; `deploy-backend` (env production): POST to the Render deploy hook with `ref=<sha>`; `deploy-frontend` (env production): pinned Vercel CLI from `.github/tools/vercel-cli`, `vercel link --project prj_ah82N44ivm8dp4SlWN3qgdXSdiot --scope sentflixs-projects`, pull/build/deploy `--prod` with 2 tries; `healthcheck`: sleeps 30 s, then calls `$BACKEND_URL/health` and the frontend root (200/307/308 accepted), sends Telegram on fail | `changes`: actions: read | DATABASE_URL, DEMO_DATABASE_URL, RENDER_DEPLOY_HOOK_URL, VERCEL_TOKEN, BACKEND_URL, FRONTEND_URL, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID | `healthcheck` job (deploy.yml:299): informational only |
| `db-migrate-to-supabase.yml` | dispatch only | `node db/migrate-all.js` then `db/check-supabase.js` | none | DATABASE_URL | none |
| `e2e-messaging.yml` | dispatch; PR→main on messaging paths | two-person messaging Playwright on phone, iPhone, tablet, desktop | none | none | upload step (line 135) |
| `onboarding.yml` | PR on setup files; cron `41 5 * * 1`; dispatch | `local-postgres` (`scripts/onboarding-check.sh`); `docker-compose` (compose up, migrate, seed, login through /api rewrite) | none | none | `docker-compose` job (line 90) and the upload step (line 77) |
| `restore-drill.yml` | cron `23 4 * * 1` (Mon); dispatch | gets the newest `backups/nodbusiness-*.sql.gz` from private R2; fails if older than 48 h; restores into a `postgres:17` service; `npm run backup:verify`; deletes the dump; Telegram on failure. **Skips with a warning if the secrets are missing** | none | BACKUP_R2_BUCKET_NAME, BACKUP_R2_ACCOUNT_ID/R2_ACCOUNT_ID, BACKUP_R2_ACCESS_KEY_ID/R2_ACCESS_KEY_ID, BACKUP_R2_SECRET_ACCESS_KEY/R2_SECRET_ACCESS_KEY, TELEGRAM_* | none |
| `scheduled-jobs.yml` | cron `*/15 * * * *` (frequent) and `23 1 * * *` (daily); dispatch | wakes `$BACKEND_URL/health`, then `POST /api/internal/jobs/<job>` with Bearer JOBS_SECRET. Frequent: subscription-lifecycle, direct-order-expiry, stories-cleanup, auth-state-cleanup, business-deletions, alert-checks, appointment-reminders. Daily: database-backup, showroom-digests, moderation-purge. A 409 lasting over 1 h fails the run. **Exits 0 if the secrets are unset** | none | JOBS_SECRET, BACKEND_URL | none |
| `storage-backup.yml` | cron `47 2 * * *`; dispatch (dry_run) | `backend/scripts/backup-storage.js` copies Supabase Storage into the R2 backup bucket. **Off (warning only) until the secrets exist** | none | SUPABASE_URL, SUPABASE_STORAGE_KEY, SUPABASE_BUCKET, PRIVATE_SUPABASE_BUCKET, RECEIPTS_SUPABASE_BUCKET, BACKUP_R2_* (R2_* fallback), TELEGRAM_* | none |
| `supabase-keepalive.yml` | cron `0 8 */5 * *`; dispatch | `psql "$DATABASE_URL" SELECT now()` | none | DATABASE_URL | ping step (line 52); a missing secret exits 0 |

`dependabot.yml`: npm `/backend` weekly Mon (limit 5, grouped minor+patch, ignores typescript major and uuid major); npm `/frontend-next` weekly (ignores typescript major); npm `/.github/tools/vercel-cli` weekly (limit 2); github-actions `/` monthly. No `docker` ecosystem, so `node:22-alpine` and `postgres` images are not tracked.

---

## 2. Deployment topology (as documented; live state NOT VERIFIED)

| Component | Provider / plan | Region | Source |
|---|---|---|---|
| Frontend (Next.js 16, SSR) | Vercel **Hobby**, project `nodbusiness`, id `prj_ah82N44ivm8dp4SlWN3qgdXSdiot`, scope `sentflixs-projects`, root `frontend-next`, Node 22.x | global CDN | VERCEL_SETUP.md:9-21, deploy.yml:242 |
| Backend (Express + Socket.IO + BullMQ, Docker `node:22-alpine`, port 10000, non-root uid 1001) | Render web service `nodbusiness-backend`, **plan free** (0.1 CPU / 512 MB, sleeps after 15 min), `autoDeployTrigger: 'off'`, branch main | Frankfurt (docs). **render.yaml has no `region:` key** | render.yaml:17-43, CURRENT_STATE.md:41-56 |
| Database | Supabase Postgres, Free; runtime uses the transaction pooler on port 6543, CI uses the session pooler on 5432; CA `certs/prod-ca-2021.crt` | AWS eu-west-1 | CURRENT_STATE.md:27, ENVIRONMENT_VARIABLES.md:50-57 |
| Demo DB / Storage | separate Supabase project (optional) | ? | DEMO_WORKSPACE_DEPLOYMENT.md |
| Redis | Upstash free (500K commands/day), optional | eu-central-1 | CURRENT_STATE.md:28,102-108 |
| File storage | Supabase Storage: buckets `uploads` (public), `private-documents`, `payment-receipts` | eu-west-1 | ENVIRONMENT_VARIABLES.md:125-147 |
| Backups | Cloudflare R2 private bucket `nodbusiness-db-backups` (pg_dump gzip, 14-day retention, newest 3 kept). Supabase Free has no restorable backups and no PITR | — | BACKUPS.md:9-17,161-175 |
| Email | Gmail SMTP live (per `/health` of 2026-12-04); Resend supported | — | ENVIRONMENT_VARIABLES.md:102 |
| Payments | Chapa (ETB) and Stripe (USD) plan billing; test keys on the reference app | — | ENVIRONMENT_VARIABLES.md:180-199 |
| AI | Gemini (default here), OpenAI/Anthropic optional, Cloudflare Workers AI classifier | — | CURRENT_STATE.md |
| Error tracking | Sentry free | — | MONITORING.md:116 |
| Uptime / keep-alive | UptimeRobot (5 min, `/health`, email alerts); cron-job.org (1 min, `/health`); backend self-ping `/livez` every 10 min; DB `SELECT 1` every 4 min | — | MONITORING.md:23-60, index.ts:519-533 |
| CI/CD | GitHub Actions free (private-repo minutes) | — | |

Health paths: Render `healthCheckPath: /livez` (render.yaml:41). Dockerfile `HEALTHCHECK` on `:10000/health` (Dockerfile:57-58). Compose uses `:3001/health`.
Scaling: no `numInstances`, `scaling` or `preDeployCommand` in render.yaml. Redis adapter and queue workers are off by default (`ENABLE_*`).
Cron: see the workflow table. The backend also runs in-process schedules in production. Backups: daily at 01:23 UTC via scheduled-jobs, hourly in-process fallback, weekly restore drill, daily storage copy (off without secrets).
Rollback: Render rollback (2 previous deploys on free), Vercel Instant Rollback (previous deploy only on Hobby) (DEPLOYMENT.md:107-150).

---

## 3. Environment variable NAMES per service

The single reference is `docs/operations/ENVIRONMENT_VARIABLES.md`. It is enforced by `scripts/check-env-reference.cjs` (a CI step plus a Jest test). `DEPLOYMENT_VARIABLES.md`, `GITHUB_SECRETS_SETUP.md` and `GITHUB_SECRETS_COPY_PASTE.md` are now pointer stubs (2026-12-09).

**Backend (Render).**
- Server: NODE_ENV, PORT (do not set), LOG_LEVEL, API_URL, BACKEND_URL, ADMIN_ONLY_MODE, ENABLE_STARTUP_CACHE_WARM
- Database: DATABASE_URL, DATABASE_SCHEMA, DATABASE_URL_REQUIRE_TLS, DB_SSL_CA_FILE, DB_POOL_MAX, DB_CONNECTION_TIMEOUT_MS, BACKUP_DATABASE_URL, BACKUP_FORCE_IPV4
- Auth: JWT_SECRET, AGE_REFUSAL_HOLD_SECONDS, OTP_SALT, JWT_REFRESH_EXPIRES_IN, GOOGLE_CLIENT_ID, MFA_ENCRYPTION_KEY, ADMIN_MFA_REQUIRED, EXTERNAL_API_ENCRYPTION_KEY, API_PROXY_SECRET, JOBS_SECRET
- CORS: FRONTEND_URL
- Email: RESEND_API_KEY, EMAIL_FROM, SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS
- Redis: REDIS_URL, RATE_LIMIT_STORE, REDIS_TLS_REJECT_UNAUTHORIZED, ENABLE_QUEUE_PRODUCERS, ENABLE_QUEUE_WORKERS, ENABLE_SOCKET_REDIS_ADAPTER
- Storage: SUPABASE_URL, SUPABASE_API_URL, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_STORAGE_KEY, SUPABASE_BUCKET, PRIVATE_SUPABASE_BUCKET, RECEIPTS_SUPABASE_BUCKET, PRIVATE_UPLOAD_DIR, UPLOAD_DIR, MAX_FILE_SIZE_MB, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, R2_PUBLIC_URL
- Backups: BACKUP_R2_BUCKET_NAME, BACKUP_R2_ACCOUNT_ID, BACKUP_R2_ACCESS_KEY_ID, BACKUP_R2_SECRET_ACCESS_KEY, BACKUP_RETENTION_DAYS, BACKUP_SCHEDULE_ENABLED
- AI: AI_PROVIDER, AI_FALLBACK_PROVIDER, AI_REQUEST_TIMEOUT_MS, AI_GENERATE_LIMIT_PER_HOUR, AI_CHAT_LIMIT_PER_HOUR, GEMINI_API_KEY, GEMINI_MODEL, GEMINI_FALLBACK_MODEL, GEMINI_RETRY_DELAY_MS, OPENAI_API_KEY, OPENAI_MODEL, ANTHROPIC_API_KEY, ANTHROPIC_MODEL, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_AI_TOKEN
- Payments: CHAPA_SECRET_KEY, CHAPA_WEBHOOK_SECRET, STRIPE_SECRET_KEY, STRIPE_SUBSCRIPTION_WEBHOOK_SECRET, STRIPE_WEBHOOK_SECRET, STRIPE_CURRENCY, STRIPE_ETB_TO_USD_RATE, STRIPE_TEST_SECRET_KEY, STRIPE_TEST_WEBHOOK_SECRET, STRIPE_TEST_SUBSCRIPTION_WEBHOOK_SECRET, and the 6 STRIPE_PRICE_{NORMAL,PREMIUM,PRO}_MONTHLY_{ETB,USD}
- Notifications: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, TELEGRAM_BOT_TOKEN
- Observability: SENTRY_DSN
- Flags: FF_CHAPA_PAYMENTS, FF_STRIPE_PAYMENTS, FF_PERSONALIZED_FEED, FF_VIDEO_POSTS, FF_COMMUNITY_GROUPS, FF_LIVE_STREAMING, FF_STORIES
- Schedules: DIRECT_ORDER_EXPIRY_ENABLED, BUSINESS_DELETION_JOB_ENABLED, BUSINESS_SUBSCRIPTION_SCHEDULE_ENABLED, DIGEST_SCHEDULE_ENABLED
- Demo: DEMO_ENABLED, DEMO_SESSION_SECRET, DEMO_DATABASE_URL, DEMO_DATABASE_URL_REQUIRE_TLS, DEMO_DB_SCHEMA, DEMO_DB_SSL_CA_FILE, DEMO_DB_POOL_MAX, DEMO_SUPABASE_URL, DEMO_SUPABASE_STORAGE_KEY, DEMO_SUPABASE_BUCKET
- Set by the platform: RENDER_GIT_COMMIT

**Frontend (Vercel).** NEXT_PUBLIC_API_BASE_URL, NEXT_PUBLIC_APP_URL, NEXT_PUBLIC_GOOGLE_CLIENT_ID, NEXT_PUBLIC_IMAGE_HOSTS, API_PROXY_SECRET (server-only), NEXT_PUBLIC_SENTRY_DSN, NEXT_PUBLIC_SENTRY_ENVIRONMENT, NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE, SENTRY_DSN, SENTRY_ENVIRONMENT, SENTRY_TRACES_SAMPLE_RATE, SENTRY_ENABLE_TRACING, SENTRY_AUTH_TOKEN, SENTRY_ORG, SENTRY_PROJECT. Set by the platform: VERCEL_ENV, VERCEL_GIT_COMMIT_SHA, NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA, NEXT_RUNTIME. Documented as "remove from Vercel": NEXT_PUBLIC_VAPID_PUBLIC_KEY, NEXT_PUBLIC_APP_VERSION, NEXT_PUBLIC_CHAPA_PUBLIC_KEY, NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY (VERCEL_SETUP.md:34-36).

**GitHub Actions secrets (20).** DATABASE_URL, DEMO_DATABASE_URL, RENDER_DEPLOY_HOOK_URL, VERCEL_TOKEN, BACKEND_URL, FRONTEND_URL, JOBS_SECRET, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, BACKUP_R2_BUCKET_NAME, BACKUP_R2_ACCOUNT_ID, BACKUP_R2_ACCESS_KEY_ID, BACKUP_R2_SECRET_ACCESS_KEY, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, SUPABASE_URL, SUPABASE_STORAGE_KEY, SUPABASE_BUCKET, PRIVATE_SUPABASE_BUCKET, RECEIPTS_SUPABASE_BUCKET. Old secrets documented as safe to delete: COOLIFY_WEBHOOK_URL, COOLIFY_TOKEN, SUPABASE_DATABASE_URL, SOURCE_DATABASE_URL. The deploy jobs use the GitHub environment `production`.

**Templates.** Every name in `backend/.env.example`, `backend/.env.production.example` and `frontend-next/.env.example` is in the reference table. In the other direction, the reference lists names that `backend/.env.example` does not: AGE_REFUSAL_HOLD_SECONDS, FF_PERSONALIZED_FEED, FF_VIDEO_POSTS, FF_COMMUNITY_GROUPS, FF_LIVE_STREAMING, NEXT_PUBLIC_SUPABASE_URL. `frontend-next/.env.local.example` has only 3 names.
- `render.yaml` declares 12 active keys: NODE_ENV, DATABASE_URL, DB_SSL_CA_FILE, JWT_SECRET (generateValue), OTP_SALT (generateValue), FRONTEND_URL, RESEND_API_KEY, EMAIL_FROM, GOOGLE_CLIENT_ID, LOG_LEVEL, FF_CHAPA_PAYMENTS, FF_STRIPE_PAYMENTS. About 23 more are commented out.
- `render.yaml` does not declare these production-required variables at all: SUPABASE_URL, SUPABASE_STORAGE_KEY, SUPABASE_BUCKET, PRIVATE_SUPABASE_BUCKET, JOBS_SECRET, API_PROXY_SECRET, API_URL/BACKEND_URL, SMTP_*, CHAPA_WEBHOOK_SECRET, BACKUP_DATABASE_URL, BACKUP_FORCE_IPV4.

Secret-shaped values in tracked files: none real found.
- `backend/.env.production.example:47` and `backend/.env.example:52` hold Resend-key-shaped placeholders (`re_` plus x-style filler).
- `backend/test/dbPool.test.js:8,13,18,29` and `backend/test/showroomDigest.test.js:67,69` hold Supabase Postgres URLs with fake refs and passwords (test fixtures).
- Hard-coded CI-only credentials: `docker-compose.yml:24,67,69`, `ci.yml:63-64,310-312` (DB password, JWT_SECRET) and `restore-drill.yml:55,162`. These are clearly marked dev or test values.

---

## 4. Observability

- **Backend Sentry** (`backend/lib/sentry.ts:48-70`)
  - DSN from env `SENTRY_DSN`; off when unset.
  - `tracesSampleRate` is 0.2 in production and 1.0 otherwise. No profiling.
  - `environment` = NODE_ENV; `release` = `RENDER_GIT_COMMIT`, or `nodbusiness-backend@<pkg version>` as fallback.
  - `ignoreErrors`: TokenExpiredError, JsonWebTokenError, NotFoundError. Privacy options are spread in.
- **Frontend Sentry** (`frontend-next/lib/sentry.ts`)
  - Browser DSN `NEXT_PUBLIC_SENTRY_DSN`; server/edge DSN `SENTRY_DSN`, falling back to the public one.
  - Traces: production default 0.1, otherwise 0; can be overridden by env; browser tracing needs `SENTRY_ENABLE_TRACING=true`.
  - `sendDefaultPii: false`; Session Replay off. The SDK lazy-loads in the browser (`instrumentation-client.ts`); server and edge use `instrumentation.ts` with `onRequestError`.
  - Source-map upload uses `withSentryConfig` and needs SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT. Release = `VERCEL_GIT_COMMIT_SHA`.
  - The doc notes that production held a literal `[SENSITIVE]` DSN until December 2026 (ENVIRONMENT_VARIABLES.md:272).
- **Logging:** pino (`backend/lib/logger.ts`), with pino-pretty in dev, `requestId` and `httpLogger` middleware. Logs are only in Render (7-day retention on free) and Vercel. No log drain or aggregation (MONITORING.md:304).
- **Health endpoints** (`backend/lib/health.ts`, `index.ts:128-129,343,420`):
  - `GET /livez`: process only.
  - `GET /readyz`: DB `SELECT 1` with a 3 s timeout, plus Redis status; 503 when not ready.
  - `GET /health` and `/api/health`: status, timestamp, version, database, redis. AI, email and storage details are shown to admins only.
  - `GET /metrics` and `/api/metrics`: admin only, pool counts.
  - Probes are registered before CORS and body parsing.
- **Telemetry:** a `telemetry_events` table (`lib/telemetry.ts`) feeds the Admin DevOps panel.
- **Alerting:**
  - `lib/alerts.ts` checks error spikes (50/100 per hour), payment success (<95%, <90%), backup older than 50 h, and Redis. It pages admins by Telegram with email fallback, and runs every 15 min via the `alert-checks` job.
  - Workflow failures alert to Telegram (TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID secrets) from deploy-health, restore-drill and storage-backup, plus GitHub's own scheduled-run failure emails.
  - UptimeRobot sends email.
  - A Sentry alert rule (">10 new errors/h") is recommended but unchecked in MONITORING.md:291-297.
- **SLOs:** documented as targets only; "measurement wiring (to implement)" (SLO.md:65).
- **Metrics/APM:** none beyond Sentry tracing.

---

## 5. Read-only live checks for the auditor

### GitHub (`gh api`, GET only; OWNER/REPO = sentflix01/empire-x)

| Check | Path | Free private-repo likelihood |
|---|---|---|
| Repo meta (visibility, default branch, security_and_analysis) | `repos/{o}/{r}` | OK |
| Branch protection | `repos/{o}/{r}/branches/main/protection` | **Likely 403/404**: needs Pro or Team for private repos (docs say not available) |
| Rulesets | `repos/{o}/{r}/rulesets`, `repos/{o}/{r}/rules/branches/main` | Rulesets on private repos need a paid plan; likely empty or 403 |
| Environments and protection rules | `repos/{o}/{r}/environments`, `.../environments/production` | Listing OK; required reviewers on private repos are paid-only |
| Secret NAMES (never values) | `repos/{o}/{r}/actions/secrets`, `.../environments/production/secrets`, `repos/{o}/{r}/actions/variables` | OK (names and updated_at only) |
| Actions settings | `repos/{o}/{r}/actions/permissions`, `.../actions/permissions/workflow` (default token perms), `.../actions/permissions/selected-actions` | OK |
| Workflow runs | `repos/{o}/{r}/actions/runs?branch=main&per_page=50`, `.../actions/workflows/{ci,deploy,scheduled-jobs,restore-drill,storage-backup,supabase-keepalive,onboarding}.yml/runs?per_page=20`, `.../actions/runs/{id}/jobs` | OK. Use these for "restore drill SKIPPED vs passed", "storage backup configured?" and the scheduled-jobs failure rate |
| Actions usage and caches | `repos/{o}/{r}/actions/cache/usage`, `repos/{o}/{r}/actions/artifacts?per_page=100` | OK. Billing endpoint `users/{o}/settings/billing/actions` needs the user scope and may be blocked |
| Dependabot alerts | `repos/{o}/{r}/dependabot/alerts?state=open` | Free on private repos if enabled; 403 if disabled |
| Dependabot PRs | `repos/{o}/{r}/pulls?state=open` (filter user `dependabot[bot]`) | OK |
| Code scanning | `repos/{o}/{r}/code-scanning/alerts`, `.../code-scanning/default-setup` | **Likely 403**: GHAS (Code Security) needed for private repos, and no CodeQL workflow exists |
| Secret scanning | `repos/{o}/{r}/secret-scanning/alerts` | **Likely 404/403** without GHAS Secret Protection on a private repo |
| Vulnerability alerts flag | `repos/{o}/{r}/vulnerability-alerts` (204 = on) | OK |
| Security advisories (repo) | `repos/{o}/{r}/security-advisories` | OK |
| Collaborators, deploy keys, webhooks | `repos/{o}/{r}/collaborators`, `.../keys`, `.../hooks` | Needs admin scope |
| Commit status of HEAD | `repos/{o}/{r}/commits/main/check-runs`, `.../commits/main/status` | OK |
| Releases and tags | `repos/{o}/{r}/releases`, `.../tags` | OK |
| Community profile | `repos/{o}/{r}/community/profile` | Public repos only; **404 on private** |

### Vercel (MCP read-only tools)

- Project: `get_project`. Check framework, rootDirectory, Node version, git link, auto-deploy and production branch, deployment protection, `ssoProtection`, skew protection.
- Deployments: `list_deployments`, `get_deployment`, `list_deployment_events`. Check the last production deployment, its commit SHA against GitHub main, and status.
- Env var **names and targets only**: `filter_project_envs` or `get_project_env`. Never decrypt.
- Domains: `list_project_domains`, `get_domain_config`, `list_aliases`, `list_certs`.
- Firewall: `get_firewall_config`, `get_active_attack_status`, `list_bypass_ip`.
- Errors and logs: `get_runtime_errors`, `get_runtime_logs`.
- Observability: `get_observability_configuration_projects`; Speed Insights and Web Analytics via `count_pageviews` and `aggregate_events`.
- Security: `list_security_vulnerabilities`.
- Other: `list_drains`, `get_rolling_release_config`, `list_team_members`.
- Likely blocked or empty on Hobby: custom WAF rules beyond basic, log drains, rolling releases, observability Plus, access groups and team members (Hobby is a personal scope), longer log retention.

### Render (no MCP; dashboard or REST `api.render.com/v1`, GET only, owner API key; NOT VERIFIED unless provided)

- `GET /services?name=nodbusiness-backend`: plan, region, autoDeploy, healthCheckPath, branch, image.
- `GET /services/{id}/deploys?limit=20`: commit of the live deploy, status.
- `GET /services/{id}/env-vars`: **names only; the response contains values, so the auditor must redact or skip.**
- `GET /services/{id}/custom-domains`; `/events`; `/instances`.
- Logs API `GET /logs?resource={id}`.
- Metrics (cpu, memory, http): free tier has limited history.
- Notification settings.
- Free tier has no autoscaling, no persistent disk, no preview environments and no private networking. Log retention is 7 days.

### Supabase (MCP currently needs re-authentication; read-only SQL and advisors)

- Project: plan, region, Postgres version, status (paused?).
- Security and performance advisors: `get_advisors` (security, performance). Covers RLS-disabled tables in `public`, `security_definer` views, mutable search_path, leaked-password protection, unindexed FKs, unused indexes.
- RLS: `select schemaname, tablename, rowsecurity from pg_tables where schemaname='public'`; `select * from pg_policies`.
- Grants to `anon` and `authenticated` on public tables. This matters because the backend connects as `postgres` through the pooler and the Data API may be exposed.
- Extensions; `migration_ledger` latest rows against the repo's migration files.
- Connection usage: `pg_stat_activity` counts. `pg_stat_statements` for top queries, if enabled.
- Storage buckets and their `public` flag: `select id, public from storage.buckets`. Expected: `uploads` public, `private-documents` and `payment-receipts` private.
- Auth settings are likely unused (custom JWT auth), so confirm whether Supabase Auth or the Data API is enabled.
- Network restrictions and SSL enforcement.
- Backups and PITR: the Free plan has **none**. Expect "not available", which confirms the docs.
- Logs: API, Postgres and pooler logs (retention is short on free).
- Demo project: the same checks, plus confirm it is isolated from the Real project.

### Sentry (MCP read-only)

- `find_organizations`, `find_projects` (expect backend and frontend projects).
- `search_issues` for unresolved issues in the last 14 or 30 days per project; `find_releases`, to compare the latest release SHA with the deployed commit.
- `find_alert_rules`, `find_metric_monitors`, `find_uptime_monitors`, `find_monitors` (cron monitors are likely none).
- `find_dsns`: existence only, do not print the keys.
- Project settings: data scrubbing and "prevent storing IP".
- `find_dropped_events` for quota.
- Free (Developer) plan: one user, limited alerts, 30-day retention.

### Unauthenticated HTTP GET (if the auditor is allowed; otherwise NOT VERIFIED)

- Backend: `https://nodbusiness-backend-9psf.onrender.com/livez`, `/readyz`, `/health`, `/api/docs`.
- Frontend: `https://nodbusiness.vercel.app/`, `/landing`, `/robots.txt`, `/sitemap.xml`, `/manifest.json`.
- Response headers to check: CSP (nonce, set in `proxy.ts`), HSTS (backend sets it via helmet, index.ts:218; frontend relies on Vercel's default), X-Frame-Options, COOP.

### Not reachable by any connected integration

UptimeRobot, cron-job.org, Upstash, Cloudflare R2, Gmail SMTP/Resend, Stripe, Chapa, Google OAuth console, Telegram. Mark these NOT VERIFIED; GitHub Actions run logs give indirect evidence for R2 (restore drill) and the JOBS endpoint.

---

## 6. Public URLs and domains referenced

- Frontend production: `https://nodbusiness.vercel.app`. Branch and preview URLs follow `nodbusiness-git-<branch>-sentflixs-projects.vercel.app` and `nodbusiness-<hash>-sentflixs-projects.vercel.app`.
- Backend: `https://nodbusiness-backend-9psf.onrender.com`, with `/livez`, `/readyz`, `/health`, `/api/health` and `/api/docs`.
- Scheduled jobs: `POST <backend>/api/internal/jobs/<name>` (Bearer; do not call).
- Planned or aspirational domains, not live per the docs: `nodbusiness.app`, `api.nodbusiness.app`, `docs.nodbusiness.app`. CI placeholder: `example-ci-build.nodbusiness.app`.
- Contact: `support@nodbusiness.app` (VAPID subject). Security contact: a Gmail address in SECURITY.md:12.
- GitHub: `https://github.com/sentflix01/empire-x`.

---

## 7. Configuration inconsistencies

1. **Region not pinned.** render.yaml (whole file) has no `region:`. A fresh Blueprint sync defaults to Oregon, while the docs say Frankfurt (CURRENT_STATE.md:26,49) and the DB is in eu-west-1. The production clone would get cross-Atlantic DB latency.
2. **Health path mismatch.**
   - Docker `HEALTHCHECK` probes `/health` (Dockerfile:57-58), which queries the DB; Render probes `/livez` (render.yaml:41).
   - The deploy post-check also uses `/health` (deploy.yml:313-315), and cron-job.org and UptimeRobot hit `/health` every 1 and 5 min (MONITORING.md:30,50), although MONITORING.md:26 says `/livez` is enough.
   - The post-deploy check sleeps 30 s and does not verify that the deployed commit is live: `/health` returns the package version, not the SHA.
3. **Branch protection claim conflicts.** ci.yml:10-11 says "main requires these checks", but DEPLOYMENT.md:283 and DECISIONS.md:1964 say branch protection is unavailable on the free private repo. CI_CD_PIPELINE.md:115,126 tell the reader to enable required checks and secret scanning.
4. **Supabase backup claim conflicts.** DEPLOYMENT.md:281 says "Supabase free: daily backups"; BACKUPS.md:16,163-165 says the free plan has no restorable backups and no PITR.
5. **Removed variable still set in CI.** `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` is listed as removed (ENVIRONMENT_VARIABLES.md:372; VERCEL_SETUP.md:34) but is still set in ci.yml:149,365 and e2e-messaging.yml:84.
6. **Email sender mismatch.** render.yaml:78-82 declares `RESEND_API_KEY` and `EMAIL_FROM=onboarding@resend.dev` (Resend's sandbox sender), while production sends over Gmail SMTP (ENVIRONMENT_VARIABLES.md:102). render.yaml has no SMTP_* keys and omits the required SUPABASE_*, PRIVATE_SUPABASE_BUCKET, JOBS_SECRET, API_PROXY_SECRET and CHAPA_WEBHOOK_SECRET (see §3).
7. **Self-ping can be a no-op.** If neither `API_URL` nor `BACKEND_URL` is set on Render, the self-ping falls back to `http://localhost:PORT` (index.ts:524), which does not prevent sleep. Neither variable is in render.yaml.
8. **Stale provider text.** db-migrate-to-supabase.yml:7-8,38 still talks about Neon. It has no `environment: production` (deploy.yml uses it for DATABASE_URL), so if the secret exists only at environment level this job sees it empty. It also does not set `DB_SSL_CA_FILE` (deploy.yml:142 does), has no shared concurrency group with deploy.yml, and is excluded from CI's push trigger (ci.yml:9).
9. **Secrets interpolated into shell.** `${{ secrets.DATABASE_URL }}` is expanded straight into `run:` scripts (supabase-keepalive.yml:32,44; db-migrate-to-supabase.yml:35), the pattern GitHub hardening advice warns against. `VERCEL_TOKEN` is passed as a CLI argument (deploy.yml:242,246,269,277) instead of the env var. GitHub masks these in logs, but they appear in process arguments.
10. **Node and Postgres version spread.**
    - Node: CI frontend tests on Node 24 (ci.yml:174); build, Docker and Vercel on Node 22.
    - Postgres: compose postgres:16-alpine (docker-compose.yml:19); CI runner PG16; restore drill postgres:17 (restore-drill.yml:52); Alpine client in the Dockerfile is unversioned (Dockerfile:21). The Supabase server version is NOT VERIFIED.
11. **Unpinned images.** Base images are not digest-pinned (Dockerfile:2,13; compose), and Dependabot has no `docker` ecosystem.
12. **Dev dependencies shipped.** The runtime image copies the full builder `node_modules`, including devDependencies (Dockerfile:28); there is no `npm prune --omit=dev`.
13. **Silent skips look green.** Scheduled jobs, the restore drill, the storage backup and keep-alive all exit successfully when secrets are missing (scheduled-jobs.yml:61-64; restore-drill.yml:83-85; storage-backup.yml:59-61; supabase-keepalive.yml:32-36). A green run is not evidence; the auditor must read step output or annotations.
14. **Possible double production deploy (NOT VERIFIED).** Vercel previews exist per PR (VERCEL_SETUP.md:44), so the Git integration is connected, but there is no `vercel.json` with `git.deploymentEnabled` to stop Vercel auto-deploying `main` itself. The docs claim "the push itself does not deploy" (VERCEL_SETUP.md:42). Verify in the project's Git settings.
15. **Stale `/health` example.** ENVIRONMENT_VARIABLES.md:102 and CURRENT_STATE.md:30,117 cite `/health` → `services.email: "smtp"` as public evidence, but health.ts now shows provider fields only to admins, so a public check can no longer confirm the email provider.
16. **Uptime alerting is one person's email.** UptimeRobot alerts go to one account email; the Sentry alert rule is not confirmed (MONITORING.md:293-297). SLO measurement is "to implement" (SLO.md:65).
17. **Two frontend env templates diverge.** `frontend-next/.env.local.example` (3 names) and `.env.example` (15 names). ENVIRONMENT_VARIABLES.md:349 says to copy `.env.example`, while the onboarding workflow tracks `.env.local.example` (onboarding.yml:29).
18. **Stale Railway comment.** `trust proxy` is set to 1 with a comment mentioning Railway (index.ts:70); Render is the host.
