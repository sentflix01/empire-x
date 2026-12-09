# Nodbusiness — Deployment Guide

> **Last updated:** 2026-12-05
> **Stack:** Render (backend) + Vercel (frontend) + Supabase + Upstash + Resend

---

## Overview

Every push to `main` triggers the full deploy pipeline automatically:

```text
Merge a PR into main
    │
    ▼
GitHub Actions: Nodbusiness CI (ci.yml)
    ├── Backend: typecheck, migrations + test:db, Jest
    ├── Frontend: lint, typecheck, build, check:css, Vitest
    ├── Playwright e2e
    ├── Docs freshness
    └── Security audit (fails on high/critical advisories)
    │
    ▼ (only if CI passes)
    ├── Nodbusiness Deploy (deploy.yml)
    │     ├── Run DB migrations → Supabase
    │     ├── Deploy backend → Render (via deploy hook)
    │     ├── Deploy frontend → Vercel (only if frontend-next/ changed)
    │     └── Health check (GET /health + frontend URL)
    └── Docs sync (docs-sync.yml) — regenerates generated docs
```

Other workflows: `scheduled-jobs.yml` (every 15 min and daily, calls the backend's internal job
endpoint), `supabase-keepalive.yml` (every 5 days), `e2e-messaging.yml` (PRs touching chat),
`db-migrate-to-supabase.yml` (manual). Details: [CI_CD_PIPELINE.md](../infrastructure/CI_CD_PIPELINE.md).

---

## Automatic Deploy (Normal Flow)

Work on a branch and open a pull request; `main` changes only through merged PRs
(see [CONTRIBUTING.md](../../CONTRIBUTING.md)). Stage files by name so an untracked `.env`
can never be committed:

```bash
git switch -c feat/short-description
git add path/to/changed-file.ts path/to/other-file.md
git commit -m "feat: describe the change"
git push -u origin feat/short-description
# open a PR; the deploy starts when it is merged into main
```

Watch progress: `https://github.com/sentflix01/empire-x/actions`

Expected times:
- CI: ~3-4 minutes
- Deploy: ~5-8 minutes (Render Docker build + Vercel build)
- Total push to live: ~8-12 minutes

---

## Manual Deploy — Backend Only

**Via Render dashboard:**
1. Go to https://dashboard.render.com
2. Click `nodbusiness-backend`
3. Click **"Manual Deploy"** → **"Deploy latest commit"**

**Via deploy hook (curl):**
```bash
curl -X POST "https://api.render.com/deploy/srv-<service-id>?key=<deploy-key>"
```

---

## Manual Deploy — Frontend Only

```bash
cd frontend-next
vercel --prod --token=$VERCEL_TOKEN
```

Or via Vercel dashboard:
1. Go to https://vercel.com → nodbusiness project
2. Deployments → latest → three-dot menu → **Redeploy**

---

## Run Migrations Manually

**From local machine (requires `backend/.env` with `DATABASE_URL`):**

```bash
cd backend
node db/migrate-all.js
```

**From GitHub Actions (manual trigger):**
1. Go to https://github.com/sentflix01/empire-x/actions
2. Click **"DB migrate → PostgreSQL (manual)"** workflow
3. Click **"Run workflow"** → **Run**

---

## Admin Account Provisioning

Do not run development account scripts against a hosted database. The former
`create-admin.js` workflow that reset fixed passwords has been removed. For a
production deployment, provision or reset an administrator through the hosting
provider's secure access procedure using a unique password stored in a secret
manager. The repository's `create-admin.js` is restricted to fresh local
development databases and refuses to modify existing accounts.

---

## Rollback — Backend

**Option A: Render dashboard (fastest — ~60 seconds)**
1. Render → nodbusiness-backend → **Deploys**
2. Find last known-good deployment
3. Click three-dot menu → **"Redeploy"**

**Option B: Git revert (re-runs full pipeline)**
```bash
git revert HEAD
git push origin main
```

---

## Rollback — Frontend

**Option A: Vercel dashboard (fastest — ~10 seconds)**
1. Vercel → nodbusiness → **Deployments**
2. Find last known-good deployment (green "Ready")
3. Click three-dot menu → **"Promote to Production"**

**Option B: Git revert**
```bash
git revert HEAD
git push origin main
```

---

## First-Time Setup (New Environment)

If you need to set up a completely fresh deployment from scratch:

### Step 1 — Render (Backend)

1. Go to https://dashboard.render.com → New → Web Service
2. Connect GitHub repo `sentflix01/empire-x`
3. Settings:
   - Name: `nodbusiness-backend`
   - Runtime: Docker
   - Dockerfile: `./backend/Dockerfile`
   - Docker context: `./backend`
   - Region: Frankfurt (EU Central)
   - Plan: Free
4. Add all environment variables (see `docs/operations/ENVIRONMENT_VARIABLES.md`)
5. Deploy

### Step 2 — Supabase (Database)

1. Create project at https://supabase.com
2. Note the project URL and service_role key
3. Run migrations: `node db/migrate-all.js`
4. Provision the first administrator through the provider's secure procedure; do not run local development bootstrap scripts against Supabase.

### Step 3 — Upstash (Redis)

1. Create database at https://console.upstash.com
2. Region: eu-central-1 (Frankfurt)
3. Copy `rediss://` URL → add as `REDIS_URL` in Render

### Step 4 — Vercel (Frontend)

1. Go to https://vercel.com → New Project
2. Import `sentflix01/empire-x`, root directory `frontend-next`
3. Add environment variables (see `ENVIRONMENT_VARIABLES.md`)
4. Deploy

### Step 5 — GitHub Secrets

Add to `sentflix01/empire-x` → Settings → Secrets → Actions:
- `DATABASE_URL` — Supabase pooler URL
- `RENDER_DEPLOY_HOOK_URL` — from Render → service → Settings → Deploy Hook
- `VERCEL_TOKEN` — from Vercel → Account Settings → Tokens
- `BACKEND_URL` — your Render service URL
- `FRONTEND_URL` — your Vercel URL

### Step 6 — Google OAuth

In Google Cloud Console → your OAuth 2.0 client:
- Add `https://<frontend-host>/auth/google/callback` (the Vercel URL, e.g. `https://nodbusiness.vercel.app/auth/google/callback`) to **Authorized redirect URIs**. The callback is a frontend page; there is no backend callback route
- Add Vercel URL to **Authorized JavaScript origins**

### Step 7 — Keep-alive

Render's free plan sleeps after 15 minutes without inbound requests.

- **Supported mechanism:** an external ping of `/livez` (or `/health`) more often than every
  15 minutes. Production uses cron-job.org (every 1 minute; every 5–10 minutes is enough).
- **Monitoring, not keep-alive:** UptimeRobot checks `/health` every 5 minutes and emails on downtime.
- **Not to rely on:** the backend's own self-ping (`index.ts`, every 10 minutes) reaches the public
  URL only when `API_URL` or `BACKEND_URL` is set, and `scheduled-jobs.yml` runs every 15 minutes,
  which is not quite often enough on its own and is often delayed by GitHub.

---

## Environment Variable Changes

**Backend env var change (Render):**
1. Render → nodbusiness-backend → Environment
2. Edit variable
3. Click **"Save, rebuild, and deploy"** (if variable is baked into the image — most are not)
   OR just **"Save changes"** (Render hot-reloads env vars without rebuild for most cases)

> `NEXT_PUBLIC_*` variables in Vercel require a **frontend redeploy** because they are baked into the JavaScript bundle at build time.

---

## Health Check

After any deploy:

```bash
curl https://nodbusiness-backend-9psf.onrender.com/livez    # process up (Render's health check)
curl https://nodbusiness-backend-9psf.onrender.com/readyz   # database + Redis ready
curl https://nodbusiness-backend-9psf.onrender.com/health
```

Render's `healthCheckPath` is `/livez` (`render.yaml`): it checks the process
only, so a database blip does not restart a healthy instance. `ai`, `email`
and `storage` in `/health` are shown to admins only; send an admin access
token (`-H "Authorization: Bearer <token>"`) to see them, or run
`SMOKE_ADMIN_TOKEN=<token> node scripts/smoke-test.js <url>`.

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2026-09-22T...",
  "version": "1.0.0",
  "services": {
    "database": "connected",
    "redis": "connected",
    "ai": "gemini",
    "email": "smtp",
    "storage": "supabase"
  }
}
```

If `database` is not `connected` — check `DATABASE_URL` in Render env vars.
If `redis` is not `connected` — check `REDIS_URL` (Redis is optional; the Upstash quota may be used up).
If `email` is `misconfigured` — check the SMTP_* variables (or `RESEND_API_KEY`).
If `storage` is `local` — Supabase storage vars are missing or wrong.

---

## Deployment Checklist

Before every production deploy to real users:

- [ ] The PR passed every CI gate in [CONTRIBUTING.md](../../CONTRIBUTING.md): backend typecheck,
      Jest and `test:db`; frontend lint, typecheck, Vitest, build and `check:css`; Playwright e2e
- [ ] No high/critical npm vulnerabilities (CI "Security audit" job)
- [ ] Health check returns `status: ok` after deploy
- [ ] No errors in Render logs for first 2 minutes after deploy
- [ ] Admin accounts provisioned with unique passwords (no default passwords exist)
- [ ] Feature flags set correctly (`stripe_payments` / `chapa_payments` only with live keys set)
- [ ] Google OAuth redirect URIs match the live URLs
