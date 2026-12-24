# Nodbusiness — Deployment and Rollback

> **Last updated:** 2026-12-22 (statement timeout, NB-311; region, NB-348); 2026-12-22 (backup before migrations, NB-344; frontend after backend, NB-343); 2026-12-09
> **The single procedure** for deploying, rolling back and first-time setup
> (audit NB-099, NB-159, NB-171). Other pages link here instead of copying it.
> **Stack:** Render (backend, Docker) · Vercel (frontend) · Supabase Postgres + Storage · optional Upstash Redis · Cloudflare R2 (backups) · SMTP/Resend email
> **Variables and secrets:** [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md) (the only list).

This deployment is the **pre-launch reference** used by the development and
testing teams, on **free tiers** (Render free, Vercel Hobby, Supabase free).
The production app will be a clone of it; what the clone must change is in
the [Production clone checklist](#production-clone-checklist).

---

## 1. How a change reaches production

```text
PR merged into main
    │
    ▼
Nodbusiness CI (ci.yml): backend typecheck + migrations + test:db + Jest;
frontend lint, typecheck, build, check:css, Vitest; Playwright e2e;
docs freshness + env reference check (PRs); secret scan; npm audit
    │ success on the main push only
    ▼
Nodbusiness Deploy (deploy.yml), one at a time, never cancelled:
    1. gate      — the CI run must be a green push on this repo's main
    2. migrate   — node db/migrate-all.js on Supabase (and the Demo DB if set)
    3. backend   — Render deploy hook (Render auto-deploy is OFF in render.yaml)
    4. frontend  — Vercel CLI build + deploy --prod, only if frontend-next/ changed
                   since the last successful frontend deploy, and only after the
                   backend runs the new commit (NB-343). Vercel's own Git deploys
                   for main are off (frontend-next/vercel.json).
    5. health    — GET /health and the frontend URL; Telegram alert on failure
```

Pushes to `main` that only touch `docs/**` or `*.md` do **not** run CI and
therefore do not deploy. Other workflows: `scheduled-jobs.yml` (every 15 min
and daily, including the database backup), `storage-backup.yml` (daily,
off until its secrets exist), `restore-drill.yml` (weekly),
`supabase-keepalive.yml` (every 5 days), `e2e-messaging.yml`,
`db-migrate-to-supabase.yml` (manual). Details:
[CI_CD_PIPELINE.md](../infrastructure/CI_CD_PIPELINE.md).

## 2. Normal deploy

Work on a branch and open a pull request; `main` changes only through merged
PRs ([CONTRIBUTING.md](../../CONTRIBUTING.md)). Stage files by name so an
untracked `.env` can never be committed:

```bash
git switch -c feat/short-description
git add path/to/changed-file.ts path/to/other-file.md
git commit -m "feat: describe the change"
git push -u origin feat/short-description
# open a PR; the deploy starts when it is merged into main
```

Watch it at GitHub → Actions. CI takes a few minutes; the deploy 5–10 minutes
(Render Docker build, Vercel build). **Never push directly to `main`**, not
even for a rollback or a "force redeploy" commit: it skips review, and a
docs-only or empty commit does not even start CI.

## 3. Manual deploys (exception only)

> ⚠️ **These bypass CI and the migration job.** If the commit adds a
> migration, run it first ([§ 4](#4-database-migrations)), or the new code
> starts against the old schema.

- **Backend, same commit again** (for example after an environment change):
  Render → `nodbusiness-backend` → **Manual Deploy** → **Deploy latest commit**,
  or `curl -X POST "$RENDER_DEPLOY_HOOK_URL"`. Both deploy the latest commit of
  `main`.
- **Frontend, same deployment again:** Vercel → Deployments → the current
  production deployment → **Redeploy**. Do not use `vercel --prod` from a
  laptop: it builds whatever is in your working tree.
- **Re-run the whole pipeline for a commit:** GitHub → Actions →
  *Nodbusiness Deploy* → the **newest** run → **Re-run all jobs**.
- **"Deploy stopped: a newer version is already live":** the deploy guard
  (since 22 Dec 2026) refused to publish an older commit over a newer one. A
  re-run always publishes the code as it was at that run. Use the newest run
  instead; to go back on purpose, see [§ 5](#5-rollback). Runs created before
  the guard was merged have no guard: do not re-run them. GitHub allows
  re-runs for 30 days, so this ends about 30 days after the merge.
- **Frontend refused by the daily limit** (`api-deployments-free-per-day` in
  the log; the free plan allows 100 deployments a day, previews included):
  wait until Vercel accepts deployments again, then open the same run →
  **Re-run failed jobs**.

## 4. Database migrations

- **Forward-only.** `backend/db/migrate-all.js` applies new `migrateNN.js`
  files in order, records each in `migration_ledger`, and holds a
  session-level advisory lock so only one run touches a database at a time.
  There are no down-migrations; a rollback of the app **never** rolls back the
  schema.
- **Write migrations so the previous app version still works** (expand →
  migrate → contract): add columns/tables first, make them nullable or
  defaulted, deploy code that uses them, and drop old columns only in a later
  release once no deployed version reads them. Then a rollback of the app
  (§ 5) is always safe.
- **Backup first (since 2026-12-21, NB-344):** when migrations are pending, `deploy.yml` makes a database
  backup and stops if it fails ([BACKUPS.md](BACKUPS.md#backup-before-migrations-since-2026-12-21-audit-nb-344)).
- **A bad migration** is fixed by a new forward migration in a PR. If data
  was destroyed, restore from backup ([BACKUPS.md](BACKUPS.md)); Supabase free
  has no point-in-time recovery.
- **Connection:** the GitHub `DATABASE_URL` secret must be the Supabase
  **session pooler (port 5432)**, not the 6543 transaction pooler the app uses
  ([ENVIRONMENT_VARIABLES.md § Database](ENVIRONMENT_VARIABLES.md#database)).
- **Run by hand** (first setup, staging, or the manual workflow
  *DB migrate → PostgreSQL (manual)* in GitHub Actions):

  ```bash
  cd backend
  DATABASE_URL='<session pooler URL>' node db/migrate-all.js
  ```

Full procedures: [MIGRATION_GUIDE.md](../infrastructure/MIGRATION_GUIDE.md).

### Statement timeout

The server asks for a 10-second limit per query. Supabase's transaction pooler (port 6543) ignores that request, and the
default there is up to 2 minutes (NB-311). The server checks what it really gets at every start, logs a warning, and shows
it in Admin → System Health (`statement_timeout`). If it does not say `10s`, run once in the Supabase SQL editor, with
the role from `DATABASE_URL` (the part before the dot in the user name):

```sql
ALTER ROLE <app_role> SET statement_timeout = '10s';
```

Then restart the backend. **Do this only when the server has its own role.** If migrations and `pg_dump` use the same
role (usually `postgres`), they would stop after 10 seconds too; use `'60s'` there and check the next backup. Undo:
`ALTER ROLE <app_role> RESET statement_timeout;`

## 5. Rollback

Roll back first, investigate second. (Procedure proposed in DECISIONS
2026-12-09 "One environment reference … one deploy-and-rollback procedure",
owner to confirm.) Neither platform rolls back the
database: only roll back across a migration that kept the old code working
(§ 4).

### 5a. Backend — Render "Rollback"

1. Render → `nodbusiness-backend` → **Events** (deploy list).
2. Find the last good **successful** deploy → **Rollback** → **Rollback to
   this deploy**. Render starts a new deploy from that deploy's stored image;
   no rebuild, no migrations.
3. Check `/livez`, `/readyz` and `/health` (§ 8).

Limits on the free plan: only the **two most recent previous deploys** keep
their build artifacts; older ones need a revert PR (5c). A dashboard rollback
also turns Render auto-deploy off (it is already off here). Environment
variables are **not** rolled back: if an env change caused the incident, set
the old value and use **Save and deploy**.

### 5b. Frontend — Vercel Instant Rollback

1. Vercel → `nodbusiness` → **Deployments** → the previous production
   deployment → **⋯** → **Instant Rollback** (or Project → **Instant
   Rollback** button). CLI: `vercel rollback` (no argument = previous
   production deployment).
2. It takes seconds; no rebuild.

Limits on Hobby (free): only the **immediately previous** production
deployment. To go back further without waiting for a revert PR:

1. GitHub → Settings → Secrets and variables → Actions → **Variables** → add
   `ALLOW_OLDER_DEPLOY` with the **full 40-character SHA** of the last good
   commit. The deploy guard then lets that one commit replace a newer
   frontend; any other value changes nothing.
2. Actions → *Nodbusiness Deploy* → the run of that commit → **Re-run all
   jobs** (up to 30 days old). The backend job stops at the guard: that is
   expected, the backend goes back with § 5a.
3. **Delete the variable**, then continue with 5c.

After an Instant Rollback Vercel stops assigning the production domain to
new production deployments, so the next `deploy.yml` run will **not** go live
until someone clicks **Undo Rollback** or promotes the fixed deployment
(Deployments → **⋯** → **Promote**). Do that as part of step 5c.

### 5c. Fix forward — revert PR with an expedited review

1. `git switch -c revert/<short> origin/main && git revert <bad-sha>`
   (or `git revert -m 1 <merge-sha>` for a merge commit), push, open a PR
   titled `revert: …`.
2. One reviewer, CI must pass as usual; merge.
3. The normal pipeline deploys it. Then, if 5b was used, **Undo Rollback**
   or promote the new deployment in Vercel.

Record the incident ([INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md)).

## 6. Environment variable changes

- **Render:** Environment → edit → **Save and deploy** (restarts with the new
  value, no rebuild) or **Save, rebuild, and deploy**. **Save only** stores it
  and applies nothing until the next deploy. Render never changes a running
  instance's environment in place.
- **Vercel:** `NEXT_PUBLIC_*` values are built into the JavaScript: redeploy
  (§ 3) after a change. Server-only values apply to new deployments too.
- Update [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md) and the
  `.env*.example` templates in the same PR when a name is added or removed;
  CI checks them.

## 7. First-time setup (new environment or the production clone)

Do the steps in order. Values and formats: [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md).
Generate each secret, keep it in a password manager, never commit it:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"   # JWT_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # OTP_SALT, JOBS_SECRET, EXTERNAL_API_ENCRYPTION_KEY, API_PROXY_SECRET
npx web-push generate-vapid-keys                                           # VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY
```

1. **Supabase** — new project. **Region: the same as the backend** (Render `frankfurt` → AWS `eu-central-1`); it cannot be changed
   later. The reference database is in `eu-west-1` (Ireland), so every query travels between two countries (NB-348). Ask the
   lawyer about storage in Ethiopia first (Art. 22 of Proclamation 1321/2024).
   Copy the **transaction pooler** URL (6543, for Render) and the **session
   pooler** URL (5432, for GitHub and migrations). Run the migrations with the
   session URL (§ 4). Storage → create buckets: `uploads` (public),
   `private-documents` and `payment-receipts` (**private**). Settings → API
   Keys → create a server-only `sb_secret_` key for `SUPABASE_STORAGE_KEY`.
2. **Cloudflare R2** (free tier) — a **private** bucket for backups and two
   API tokens scoped to it (read/write for Render and the storage backup,
   read-only for the restore drill): `BACKUP_R2_*`.
3. **Upstash Redis** (optional, free) — `rediss://` URL → `REDIS_URL`.
4. **Email** — SMTP or Resend ([ENVIRONMENT_VARIABLES.md § Email](ENVIRONMENT_VARIABLES.md#email)).
   `NODE_ENV=production` never prints codes, so sign-up fails without one.
5. **Render** — New → Blueprint (reads `render.yaml`) or Web Service: Docker,
   `./backend/Dockerfile`, context `./backend`, free plan, health check
   `/livez`, auto-deploy **off**. Add the backend variables. Settings →
   **Deploy Hook** → `RENDER_DEPLOY_HOOK_URL`.
6. **Google OAuth** — Web client; origins `https://<frontend>` and
   `http://localhost:3002`; redirect URIs `<origin>/auth/google/callback` (a
   frontend page). Same client ID in Render and Vercel.
7. **Billing webhooks** (plan billing only) — Stripe endpoint
   `https://<api-host>/api/subscriptions/webhook` (events
   `checkout.session.completed`, `customer.subscription.updated`,
   `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`)
   → `STRIPE_SUBSCRIPTION_WEBHOOK_SECRET`; Chapa
   `https://<api-host>/api/subscriptions/webhook/chapa` → `CHAPA_WEBHOOK_SECRET`.
8. **Sentry** (free) — one Node project (`SENTRY_DSN`), one Next.js project
   (`NEXT_PUBLIC_SENTRY_DSN`).
9. **Vercel** — import the repo, root `frontend-next`, Node.js 22.x, add the
   frontend variables, then Account → Tokens → `VERCEL_TOKEN`. Put the project
   ID and team scope into `deploy.yml` (`vercel link`). Details and domains:
   [VERCEL_SETUP.md](VERCEL_SETUP.md).
10. **GitHub secrets** — every row of
    [ENVIRONMENT_VARIABLES.md § GitHub Actions secrets](ENVIRONMENT_VARIABLES.md#github-actions-secrets);
    deploy jobs read them from the `production` environment or the repository.
11. **Keep-alive** — Render free sleeps after 15 minutes without inbound
    requests. Ping `/livez` from an external free cron (cron-job.org, every
    1–10 min). UptimeRobot (free) monitors `/health` every 5 minutes. The
    backend's self-ping and the 15-minute `scheduled-jobs.yml` are not
    enough on their own.
12. **Admin account** — provision through the provider's secure access with a
    unique password; never run the local `create-admin.js` / seed scripts
    against a hosted database.
13. **Verify** — `node scripts/smoke-test.js https://<api-host> --verbose`
    (first call may take 30–60 s while Render wakes), then by hand: sign up
    (OTP email arrives), Google sign-in, post, upload a photo (URL on
    `*.supabase.co`), chat message, a Stripe test-mode plan purchase (card
    `4242 4242 4242 4242`).

Staging backends for previews: [STAGING_PREVIEWS.md](STAGING_PREVIEWS.md).
Demo workspace: [DEMO_WORKSPACE_DEPLOYMENT.md](DEMO_WORKSPACE_DEPLOYMENT.md).

## 8. Health check

```bash
curl https://nodbusiness-backend-9psf.onrender.com/livez    # process up (Render's health check)
curl https://nodbusiness-backend-9psf.onrender.com/readyz   # database + Redis ready
curl https://nodbusiness-backend-9psf.onrender.com/health
```

`/livez` checks the process only, so a database blip does not restart a
healthy instance. `ai`, `email` and `storage` in `/health` are shown to admins
only (`-H "Authorization: Bearer <token>"`, or
`SMOKE_ADMIN_TOKEN=<token> node scripts/smoke-test.js <url>`).

A healthy answer looks like `{"status":"ok","services":{"database":"connected","redis":"connected","ai":"gemini","email":"smtp","storage":"supabase"}}`.

| `/health` field | Not OK means |
|---|---|
| `database` ≠ `connected` | Check Render `DATABASE_URL` |
| `redis` ≠ `connected` | Check `REDIS_URL` (optional; Upstash quota may be used up) |
| `email` = `misconfigured` | Check `SMTP_*` or `RESEND_API_KEY` |
| `storage` = `local` | Supabase storage variables missing or wrong |

| Symptom | Fix |
|---|---|
| First request takes 30–60 s | Render free sleep; check the keep-alive cron |
| CORS error / cannot sign in | Render `FRONTEND_URL` must exactly match the frontend origin |
| Google sign-in fails | Same client ID in Render and Vercel; origin and callback on the OAuth client |
| Vercel build fails on a variable | Add the `NEXT_PUBLIC_*` variable, redeploy |
| New Vercel deploys do not go live | An Instant Rollback is active: Undo Rollback (§ 5b) |
| Deploy hook returns 400/404 | Re-copy it from Render → service → Settings → Deploy Hook into `RENDER_DEPLOY_HOOK_URL` |
| Vercel step fails on auth | `VERCEL_TOKEN` missing or expired: create a new one (Account Settings → Tokens) |
| Health job fails right after deploy | Render free still starting (30–60 s); check Render logs |

## 9. Deployment checklist

- [ ] The PR passed every CI gate in [CONTRIBUTING.md](../../CONTRIBUTING.md)
- [ ] New migrations are backward-compatible with the running app (§ 4)
- [ ] New or removed variables are in ENVIRONMENT_VARIABLES.md and the templates
- [ ] `/health` returns `status: ok` after deploy; no errors in Render logs for 2 minutes
- [ ] Feature flags as intended (`stripe_payments` / `chapa_payments` only with keys set)
- [ ] Google OAuth origins and redirect URIs match the live URLs

## Production clone checklist

The clone copies this repository and this procedure. Before it takes real
users and real payments it must change the items below (owner decisions and
spending; DECISIONS 2026-12-09, `audit-report/08-ROADMAP.md` T1/T2/X3).
Everything else stays the same.

| Area | Reference app (free) | Production clone |
|---|---|---|
| Frontend hosting | Vercel Hobby: non-commercial use only; Instant Rollback to the previous deployment only | **Vercel Pro** before accepting payments (commercial use, rollback to any deployment) |
| Backend hosting | Render free: sleeps after 15 min, keeps 2 previous deploys | **Render Starter or higher** (always on, longer rollback history); drop the keep-alive cron |
| Database | Supabase free: daily backups, no PITR, pauses when idle | **Supabase Pro + PITR**; remove `supabase-keepalive.yml` |
| Storage backup | `storage-backup.yml` to R2 free tier (10 GB) | Same job, with R2 capacity sized; or provider-side replication |
| Branch protection | Not available on a free private repo; CI is the gate | **Required reviews and status checks on `main`** (paid plan for private repos) |
| Domain and email | `*.vercel.app`, `*.onrender.com`; Gmail SMTP | Own domain on both; Resend (or similar) with a verified domain, SPF/DKIM/DMARC; update `FRONTEND_URL`, `NEXT_PUBLIC_APP_URL`, Google OAuth |
| Staging | Optional second free stack for previews | A permanent staging stack on the same plans as production |
| Secrets | Reference values | **All new secrets**: never reuse a reference-app key, password or `JWT_SECRET` |
| Payments | Test keys | Live Stripe/Chapa keys and webhooks registered for the production host; System Health must say `payments: live keys` (NB-449) |
| Region | Render Frankfurt, Supabase Ireland (`eu-west-1`) | Both in the same region (NB-348) |
| Monitoring | Free Sentry, UptimeRobot | Paging alerts to an on-call rota ([ON_CALL.md](ON_CALL.md)); SLOs measured |
| Legal | Draft texts | Lawyer review of the legal and policy texts before launch |
