# Nodbusiness — Complete Deployment Guide

> Follow this guide from top to bottom. Every step is in order.
> **Stack:** Render (backend) · Vercel (frontend) · Supabase Postgres + Storage · optional Upstash Redis · optional Cloudflare R2
> **Last updated:** 2026-12-05
> **Status:** Current — how to stand up the Render + Vercel + Supabase stack.
> **Estimated total time:** 1–2 hours

---

## What you will have at the end

```text
Internet
    │
    ├── Vercel (Next.js frontend)
    │   https://nodbusiness.vercel.app
    │
    └── Render (Node.js backend)
        https://nodbusiness-backend-9psf.onrender.com
              │
        ┌─────┼──────────┐
        ▼     ▼          ▼
    Supabase           Upstash      Cloudflare R2
   Postgres+Storage    Redis (opt.) (optional)
```

---

## Pre-flight checklist — have these accounts ready before starting

- [ ] GitHub account (already have — code lives here)
- [ ] Render account — sign up at render.com (free, no card required)
- [ ] Vercel account — sign up at vercel.com (free, no card required)
- [ ] Supabase account — sign up at supabase.com (free)
- [ ] Upstash account — sign up at upstash.com (free, no card) — optional
- [ ] Cloudflare account — optional (R2 fallback storage / backups)
- [ ] Email: SMTP account (production uses SMTP) or Resend
- [ ] Sentry account — sign up at sentry.io (free)
- [ ] Stripe account — dashboard.stripe.com

---

## Generate your secrets

Generate each value with the command shown, save it in a password manager **before proceeding**, and use it when adding env vars to Render. Never paste real values into this file.

> **Security note (2026-10-15):** earlier versions of this guide and of `DEPLOYMENT_VARIABLES.md` published concrete values for these secrets. They remain in git history. If any of them was ever used in an environment, rotate it (new JWT_SECRET signs everyone out; a new EXTERNAL_API_ENCRYPTION_KEY requires re-entering stored external-API credentials; new VAPID keys require users to re-enable push).

```bash
JWT_SECRET=<generate: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))">

EXTERNAL_API_ENCRYPTION_KEY=<generate: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))">

OTP_SALT=<generate: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))">

VAPID_PUBLIC_KEY=<generate: npx web-push generate-vapid-keys>

VAPID_PRIVATE_KEY=<generate: npx web-push generate-vapid-keys>

VAPID_EMAIL=mailto:admin@yourdomain.com
```

⚠️ **Never commit these to Git.**

---

## PART 1 — Supabase Database (20 minutes)

### Step 2.1 — Create your Supabase project

1. Go to https://supabase.com → **New project**
2. Organization: your personal org (or create one)
3. Name: `nodbusiness`
4. Database password: generate a strong password — **save it in your password manager**
5. Region: **East US (North Virginia)** — closest to where most traffic will be processed initially
6. Click **Create new project** — takes about 2 minutes to provision

### Step 2.2 — Get your connection strings

1. Project dashboard → **Project Settings** (gear icon, left sidebar)
2. Click **Database** in the left menu
3. Scroll to **Connection string** section
4. You need **two** URLs:

**URL A — Direct connection (for migrations and pg_dump):**
- Toggle Connection pooling to **OFF**
- Copy the URI — it looks like:
  ```text
  postgresql://postgres:[YOUR_PASSWORD]@db.XXXXXXXX.supabase.co:5432/postgres?sslmode=require
  ```
- Add `&channel_binding=require` to the end:
  ```text
  postgresql://postgres:[YOUR_PASSWORD]@db.XXXXXXXX.supabase.co:5432/postgres?sslmode=require&channel_binding=require
  ```
- **Label this: `DATABASE_DIRECT_URL`** — save in password manager

**URL B — Pooler connection (for the live app):**
- Toggle Connection pooling to **ON**
- Select **Transaction** mode
- Copy the URI — it looks like:
  ```text
  postgresql://postgres.XXXXXXXX:[YOUR_PASSWORD]@aws-0-us-east-1.pooler.supabase.com:6543/postgres?sslmode=require
  ```
- **Label this: `DATABASE_URL`** — save in password manager

### Step 2.3 — Run database migrations

Open a terminal in the project root:

```bash
cd backend
DATABASE_URL="<paste your DATABASE_DIRECT_URL here>" node db/migrate-all.js
```

You should see each migration print `✅ Migration N complete.` — all 28 migrations.

Verify it worked:
```bash
DATABASE_URL="<paste your DATABASE_DIRECT_URL here>" node -e "
const { Pool } = require('pg');
const p = new Pool({ connectionString: process.env.DATABASE_URL });
p.query('SELECT count(*) FROM information_schema.tables WHERE table_schema=\'public\'')
  .then(r => { console.log('Tables created:', r.rows[0].count); p.end(); });
"
```
Expected output: `Tables created: 50` (or higher)

---

## PART 3 — Upstash Redis (10 minutes)

### Step 3.1 — Create Redis database

1. Go to https://console.upstash.com → **Create Database**
2. Name: `nodbusiness`
3. Type: **Redis**
4. Region: **EU-West-1** (Frankfurt) — good latency from both Africa and Europe
5. TLS: **Enabled** (always on)
6. Click **Create**

### Step 3.2 — Get connection URL

1. Click your new database
2. Click **Connect** tab
3. Under **ioredis** section, copy the connection URL — it starts with `rediss://`
4. It looks like:
   ```text
   rediss://default:XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX@eu1-XXXXX.upstash.io:6380
   ```
5. **Label this: `REDIS_URL`** — save in password manager

---

## PART 4 — Supabase Storage (10 minutes)

Production stores uploads in Supabase Storage (`backend/middleware/upload.ts`
tries it first; see ADR-017). Use the same Supabase project as the database.

### Step 4.1 — Create the buckets

1. Supabase dashboard → **Storage** → **New bucket**
2. `uploads` — **public** (profile photos, product images)
3. `payment-receipts` — **private** (direct-order payment receipts, served only through signed URLs)
4. Optional: `private-documents` — **private** (verification documents)

### Step 4.2 — Keys and variables

1. Project Settings → **API** → copy the project URL → `SUPABASE_URL`
2. Copy a server-side secret key (`sb_secret_…`) → `SUPABASE_STORAGE_KEY` (never expose it to the frontend)
3. Set `SUPABASE_BUCKET=uploads`, `RECEIPTS_SUPABASE_BUCKET=payment-receipts`
   (and `PRIVATE_SUPABASE_BUCKET` if you created it)

### Optional — Cloudflare R2

R2 is only a fallback when Supabase Storage is not configured, and a target
for database backups. To use it, create a bucket and an API token in the
Cloudflare dashboard and set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`,
`R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` and `R2_PUBLIC_URL`
(details: [CDN_AND_STORAGE.md](CDN_AND_STORAGE.md)).

---

## PART 5 — Email (10 minutes)

Production sends over SMTP. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`,
`SMTP_USER`, `SMTP_PASS` and `EMAIL_FROM`. Alternatively use Resend: create
an API key at resend.com and set `RESEND_API_KEY` (SMTP, if set, becomes its
fallback). Never put a placeholder key in production: every send would fail.
Provider order: [ENVIRONMENT_VARIABLES.md § Email](../operations/ENVIRONMENT_VARIABLES.md).

---

## PART 6 — Sentry Error Tracking (10 minutes)

1. Go to https://sentry.io → **New Project** → **Node.js** → Name: `nodbusiness-backend`
2. Copy DSN → save as `SENTRY_DSN`
3. Create second project: **Next.js** → Name: `nodbusiness-frontend`
4. Copy DSN → save as `NEXT_PUBLIC_SENTRY_DSN`

---

## PART 7 — Render Backend (15 minutes)

### Step 7.1 — Create Render account

1. Go to https://render.com → **Sign up** (free, no card required)
2. Click **"Sign in with GitHub"** → authorize Render

### Step 7.2 — Create the backend Web Service

1. Dashboard → **New** → **Web Service**
2. Connect your GitHub repo: `sentflix01/empire-x`
3. Configure:

| Setting | Value |
|---|---|
| **Name** | `nodbusiness-backend` |
| **Root directory** | `backend` |
| **Runtime** | `Docker` (as in `render.yaml`: `dockerfilePath: ./backend/Dockerfile`, `dockerContext: ./backend`) |
| **Build / start** | Defined by `backend/Dockerfile` (it runs `npm run build` and starts `node dist/index.js`) |
| **Instance type** | Free |

4. Click **Create Web Service**
5. Copy the service URL (e.g. `https://nodbusiness-backend-9psf.onrender.com`) → save as `BACKEND_URL`

### Step 7.3 — Add environment variables

In Render → your service → **Environment** tab, add the backend variables listed in [ENVIRONMENT_VARIABLES.md](../operations/ENVIRONMENT_VARIABLES.md).

**Minimum required to start:**
```text
NODE_ENV         = production
DATABASE_URL     = <Supabase pooler URL, port 6543>
JWT_SECRET       = <generate: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))">
FRONTEND_URL     = https://nodbusiness.vercel.app
OTP_SALT         = <generate: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))">
EXTERNAL_API_ENCRYPTION_KEY = <generate: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))">
FF_STRIPE_PAYMENTS = true
FF_CHAPA_PAYMENTS  = true
SUPABASE_URL, SUPABASE_STORAGE_KEY, SUPABASE_BUCKET, RECEIPTS_SUPABASE_BUCKET   (Part 4)
```

### Step 7.4 — Get the Render deploy hook URL

1. Render → your service → **Settings** tab
2. Scroll to **Deploy Hook** → copy the URL
3. Save as `RENDER_DEPLOY_HOOK_URL` → add to GitHub Secrets

---

## PART 8 — Google OAuth (10 minutes)

1. Go to https://console.cloud.google.com → create project `Nodbusiness`
2. **APIs & Services** → **Credentials** → **+ Create Credentials** → **OAuth 2.0 Client IDs**
3. Application type: **Web application**, Name: `Nodbusiness Dev`
4. **Authorized JavaScript origins:**
   ```text
   https://nodbusiness.vercel.app
   http://localhost:3002
   ```
5. **Authorized redirect URIs:**
   ```text
   https://nodbusiness.vercel.app/auth/google/callback
   http://localhost:3002/auth/google/callback
   ```
6. Click **Create** → copy the **Client ID** → save as `GOOGLE_CLIENT_ID`
7. Add to Render env vars: `GOOGLE_CLIENT_ID = ...`

---

## PART 9 — Subscription Billing Webhooks (10 minutes)

Stripe and Chapa only bill **business subscriptions**. Orders are paid to the
seller directly, so there is no order checkout webhook (platform model of
2026-10-16).

**Stripe (USD plans)**
1. https://dashboard.stripe.com → **Developers** → **Webhooks** → **+ Add endpoint**
2. Endpoint URL: `https://<api-host>/api/subscriptions/webhook`
3. Events: `checkout.session.completed`, `customer.subscription.updated`,
   `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`
4. Copy the signing secret → Render: `STRIPE_SUBSCRIPTION_WEBHOOK_SECRET = whsec_...`

**Chapa (ETB plans)**
1. Chapa dashboard → **Settings** → **Webhooks**
2. URL: `https://<api-host>/api/subscriptions/webhook/chapa`
3. Set a webhook secret there and the same value in Render: `CHAPA_WEBHOOK_SECRET`
4. Render: `CHAPA_SECRET_KEY` (live key) and `API_URL = https://<api-host>`

`<api-host>` today is the Render host, e.g. `nodbusiness-backend-9psf.onrender.com`.

---

## PART 10 — Vercel Frontend (10 minutes)

### Step 10.1 — Create Vercel account

Go to https://vercel.com → **Sign up** → **Continue with GitHub**

### Step 10.2 — Import project

1. Dashboard → **New Project** → **Import Git Repository** → select `sentflix01/empire-x`
2. Configure:

| Setting | Value |
|---|---|
| **Root directory** | `frontend-next` |
| **Framework preset** | Next.js (auto-detected) |
| **Build command** | `npm run build` (default) |
| **Node.js version** | `20.x` |

### Step 10.3 — Add environment variables

```text
NEXT_PUBLIC_API_BASE_URL         = https://nodbusiness-backend-9psf.onrender.com
NEXT_PUBLIC_APP_URL              = https://nodbusiness.vercel.app
NEXT_PUBLIC_GOOGLE_CLIENT_ID     = <same as backend GOOGLE_CLIENT_ID>
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = pk_test_...
NEXT_PUBLIC_VAPID_PUBLIC_KEY     = <generate: npx web-push generate-vapid-keys>
NEXT_PUBLIC_SENTRY_DSN           = <paste your frontend SENTRY_DSN>
```

4. Click **Deploy** → your app is live at `https://nodbusiness.vercel.app`

### Step 10.4 — Get Vercel token for GitHub Actions

1. Vercel → profile → **Account Settings** → **Tokens** → **Create**
2. Name: `github-actions` → copy the token → save as `VERCEL_TOKEN`

---

## PART 11 — GitHub Actions Secrets (5 minutes)

Go to: **GitHub → repo → Settings → Secrets and variables → Actions → New repository secret**

| Secret Name | Value |
|---|---|
| `DATABASE_URL` | Supabase direct URI (port 5432) — for migrations |
| `RENDER_DEPLOY_HOOK_URL` | From Part 7.4 |
| `VERCEL_TOKEN` | From Part 10.4 |
| `BACKEND_URL` | `https://<backend-host>` (the Render service URL) |
| `FRONTEND_URL` | `https://nodbusiness.vercel.app` |
| `TELEGRAM_BOT_TOKEN` | Optional |
| `TELEGRAM_CHAT_ID` | Optional |

---

## PART 12 — Smoke Test (5 minutes)

```bash
node scripts/smoke-test.js https://nodbusiness-backend-9psf.onrender.com --verbose
```

> **Note on Render free tier:** The first health check may show a slow response (30–60s) if the service is waking from sleep. This is normal on the free tier. Run the test again after the service is fully awake.

---

## PART 13 — End-to-End Verification

Work through this flow to confirm everything works:

1. Open https://nodbusiness.vercel.app
2. Register → OTP code arrives in terminal (if Resend not set) or email
3. Login with Google → should redirect back correctly
4. Create a post → appears in feed
5. Upload a profile photo → URL should be `pub-xxx.r2.dev/...` (not `/uploads/`)
6. Send a chat message → real-time delivery via Socket.IO
7. Place a direct order (buyer pays the seller; order checkout through Stripe/Chapa is retired), and test a USD plan purchase in Stripe test mode with card `4242 4242 4242 4242`

---

## Quick Reference — All Your Values

Placeholders only. Keep the real values in a password manager or the provider
dashboards; never write them, or parts of them, into this file.

```text
RENDER_BACKEND_URL       = https://<backend-host>.onrender.com
VERCEL_FRONTEND_URL      = https://nodbusiness.vercel.app
DATABASE_DIRECT_URL      = postgresql://postgres:[PASS]@db.XXX.supabase.co:5432/postgres?sslmode=require
DATABASE_URL             = postgresql://postgres.XXX:[PASS]@aws-0-us-east-1.pooler.supabase.com:6543/postgres?sslmode=require
JWT_SECRET               = <generated: openssl rand -hex 32>
EXTERNAL_API_ENCRYPTION_KEY = <generated: openssl rand -hex 32>
OTP_SALT                 = <generated: openssl rand -hex 32>
VAPID_PUBLIC_KEY         = <from: npx web-push generate-vapid-keys>
VAPID_PRIVATE_KEY        = <from: npx web-push generate-vapid-keys>
REDIS_URL                = rediss://...
R2_ACCOUNT_ID            =
R2_ACCESS_KEY_ID         =
R2_SECRET_ACCESS_KEY     =
R2_PUBLIC_URL            = https://pub-xxx.r2.dev
RESEND_API_KEY           = re_...
SENTRY_DSN               = https://...@sentry.io/...
NEXT_PUBLIC_SENTRY_DSN   = https://...@sentry.io/...
GOOGLE_CLIENT_ID         = xxx.apps.googleusercontent.com
STRIPE_SECRET_KEY        = sk_test_...
STRIPE_WEBHOOK_SECRET    = whsec_...
RENDER_DEPLOY_HOOK_URL   =
VERCEL_TOKEN             =
```

---

## Troubleshooting

| Issue | Cause | Fix |
|---|---|---|
| Backend wakes slowly (30–60s) | Render free tier sleeps after 15min idle | Expected — upgrade to Render Starter ($7/mo) for always-on |
| `Missing DATABASE_URL` | Not set in Render env vars | Add to Render → service → Environment |
| Uploads fail | R2 vars not set | Add all `R2_*` vars to Render |
| Google login fails | `GOOGLE_CLIENT_ID` missing | Add to both Render AND Vercel env vars |
| CORS error | `FRONTEND_URL` mismatch | Ensure Render `FRONTEND_URL` exactly matches Vercel URL |
| Vercel build fails | Missing `NEXT_PUBLIC_*` var | Add missing var in Vercel → Settings → Environment Variables |
| Supabase pauses | 7 days inactivity | `supabase-keepalive.yml` cron handles this automatically |
   ```text
   https://pub-XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX.r2.dev
   ```
5. **Label this: `R2_PUBLIC_URL`** — save in password manager
