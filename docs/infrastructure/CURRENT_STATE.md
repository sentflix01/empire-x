# Nodbusiness — Current Infrastructure State

> **Last updated:** 2026-12-23 (backup rows); 2026-12-21 (background workers, Redis quota, migration and test counts; audit NB-172); 2026-12-09 (re-checked against `render.yaml`, `backend/Dockerfile`, `backend/lib/featureFlags.ts`, `backend/lib/subscriptionPlans.ts` and the live `/health` of 2026-12-04)
> Values that live only in provider dashboards (live email provider, flag overrides) can change without a commit: trust `/health` and the dashboards over this page.
> **Status:** Live in production (development/demo phase)
> **Monthly cost:** $0

---

## Live URLs

| Layer | URL |
|---|---|
| **Frontend** | https://nodbusiness.vercel.app |
| **Backend API** | https://nodbusiness-backend-9psf.onrender.com |
| **Backend Health** | https://nodbusiness-backend-9psf.onrender.com/health |
| **Database** | Supabase — project `your-project-ref` |

---

## Full Stack Snapshot

| Service | Provider | Plan | Region | Status |
|---|---|---|---|---|
| Frontend | Vercel Hobby | Free | Global CDN | ✅ Live |
| Backend | Render Web Service | Free | Frankfurt EU Central | ✅ Live |
| Database | Supabase PostgreSQL | Free | AWS eu-west-1 | ✅ Connected |
| Redis | Upstash Redis | Free | AWS eu-central-1 (Frankfurt) | Optional — app runs without it |
| File Storage | Supabase Storage | Free | AWS eu-west-1 | ✅ Ready |
| Email | SMTP (live per `/health`: `email: smtp`); Resend supported | — | Global | ✅ Configured |
| AI | Google Gemini (`gemini-flash-latest` by default; Flash-Lite fallback) | Free | Global | ✅ Configured |
| Auth (Google) | Google Cloud OAuth 2.0 | Free | Global | ✅ Configured |
| Error Tracking | Sentry | Free | Global | ✅ Configured |
| Keep-alive | cron-job.org | Free | Global | ✅ Pinging every 1 min |
| Uptime Monitor | UptimeRobot | Free | Global | ✅ Monitoring every 5 min |
| CI/CD | GitHub Actions | Free | Global | ✅ Wired |

---

## Backend Service Details

| Field | Value |
|---|---|
| Service name | `nodbusiness-backend` |
| Service ID | `srv-<service-id>` (Render dashboard) |
| Runtime | Docker |
| Dockerfile | `backend/Dockerfile` |
| Docker context | `backend/` |
| Region | Frankfurt (EU Central) |
| Instance type | Free (0.1 CPU, 512MB RAM) |
| Auto-deploy | **Off** (`render.yaml` `autoDeployTrigger: 'off'`). Deploys run from GitHub Actions `deploy.yml` after CI passes on `main`; a push alone does not deploy |
| Deploy hook | Set (used by GitHub Actions) |
| PORT | 10000 (Render-assigned) |
| Node.js version | 22 (`node:22-alpine3.24`, `backend/Dockerfile`) |

**What's running:**
- Express HTTP server on port 10000
- Socket.IO WebSocket server (real-time chat, presence, notifications)
- ~~BullMQ background workers (email, notifications, webhooks, usage recalc)~~ **Off by default.** They start only in production with `REDIS_URL`, `ENABLE_QUEUE_PRODUCERS=true` and `ENABLE_QUEUE_WORKERS=true` (ADR-008), none of which `render.yaml` sets. The work runs in the web process instead; order emails are retried from the `email_outbox` table
- Scheduled jobs: in-process schedules (direct-order expiry, subscription lifecycle, showroom digests, story cleanup) plus `.github/workflows/scheduled-jobs.yml`, which calls `POST /api/internal/jobs/:name` every 15 minutes, and daily for the database backup and showroom digests (needs `JOBS_SECRET`)
- Self-ping (built into `index.ts`); external keep-alive below

---

## Frontend Service Details

| Field | Value |
|---|---|
| Project name | `nodbusiness` |
| Platform | Vercel Hobby |
| Framework | Next.js 16.4 (SSR mode) |
| Repository | `sentflix01/empire-x` → `frontend-next/` |
| Production branch | `main` |
| Production URL | https://nodbusiness.vercel.app |
| Build command | `next build` |
| Node.js version | 22 (CI uses Node 22) |

---

## Database Details

| Field | Value |
|---|---|
| Provider | Supabase |
| Project ref | `your-project-ref` |
| Project URL | https://your-project-ref.supabase.co |
| Region | AWS eu-west-1 (Ireland) |
| PostgreSQL version | 15 |
| Migrations | `backend/db/migrate*.js`, run in numeric order by `db/migrate-all.js` (ledger table `migration_ledger`) |
| Storage bucket | `uploads` (public) |
| Connection (app) | Pooler port 6543 (transaction mode) |
| Connection (migrations) | Session pooler, port 5432 (`migrate-all.js` uses a session advisory lock); the owner must confirm the GitHub `DATABASE_URL` secret uses it ([ENVIRONMENT_VARIABLES.md § Database](../operations/ENVIRONMENT_VARIABLES.md#database)) |
| SSL | Required (`sslmode=require`) |
| IPv4 | Pooler address (also for backups) + `dns.setDefaultResultOrder('ipv4first')` in pool.ts |

---

## Redis Details

| Field | Value |
|---|---|
| Provider | Upstash |
| Database name | `nodbusiness` |
| Endpoint | `<db-name>.upstash.io` (Upstash console) |
| Port | 6379 |
| Region | AWS eu-central-1 (Frankfurt) |
| TLS | Enabled (`rediss://`) |
| Free tier limit | 500K commands per **month**, 250 MB ([upstash.com/pricing/redis](https://upstash.com/pricing/redis), checked 2026-12-21; ~~500K a day~~) |
| Used for (when `REDIS_URL` is set) | JWT revocation (Postgres fallback), user cache, shared counts for sensitive rate limiters (`RATE_LIMIT_STORE`, default `auth`), BullMQ queues, Socket.IO adapter. `render.yaml` leaves `REDIS_URL` commented out; check the Render dashboard |

---

## Email Details

| Field | Value |
|---|---|
| Provider | SMTP in production (`/health` → `services.email: "smtp"`, 2026-12-04). Resend is used instead when `RESEND_API_KEY` is set, with SMTP as fallback (`backend/utils/mailer.ts`) |
| From address | `EMAIL_FROM` (set in the Render dashboard) |
| Used for | OTP verification, password reset, order confirmations, weekly digests |

---

## AI Details

| Field | Value |
|---|---|
| Provider | Google Gemini |
| Model | `gemini-flash-latest` (default; `gemini-1.5-flash` was shut down by Google). `GEMINI_MODEL` overrides; OpenAI/Anthropic selectable with `AI_PROVIDER` |
| Used for | Product description generation, AI chat assistant |

---

## Authentication Details

| Field | Value |
|---|---|
| Google OAuth Client ID | `<project-number>-….apps.googleusercontent.com` (Vercel/Render env) |
| Authorized JS origins | `http://localhost:3002`, `https://nodbusiness.vercel.app` |
| Authorized redirect URIs | `http://localhost:3002/auth/google/callback`, `https://nodbusiness.vercel.app/auth/google/callback` (a **frontend** page, `frontend-next/app/(auth)/auth/google/callback/page.tsx`; the backend has no Google callback route) |
| JWT access token TTL | 15 minutes |
| JWT refresh token TTL | 7 days (HttpOnly cookie) |

---

## Admin and Demo Accounts

Account existence and credentials are environment-specific and are not recorded
in this repository. The local account bootstrap requires unique passwords via
environment variables, creates only missing accounts on a local database, and
never prints passwords. Production account provisioning belongs in the hosting
provider's secure procedure.

---

## GitHub Actions Secrets

The full list (deploy, scheduled jobs, backups, restore drill, storage
backup, alerts) and the value of each is in
[ENVIRONMENT_VARIABLES.md § GitHub Actions secrets](../operations/ENVIRONMENT_VARIABLES.md#github-actions-secrets).
`DATABASE_URL` there is the Supabase **session pooler (port 5432)**, not the
app's 6543 pooler (audit NB-016).

---

## CI/CD Pipeline

Every push to `main`:
1. **Nodbusiness CI** (`ci.yml`) — backend typecheck, migrations, `test:db`, Jest; frontend lint, typecheck (incl. strict), build, `check:css`, Vitest; Playwright e2e; docs freshness
2. On CI pass → **Nodbusiness Deploy** fires automatically:
   - Runs DB migrations against Supabase
   - Triggers Render deploy via deploy hook
   - Deploys frontend to Vercel (if `frontend-next/` changed)
   - Runs health check on both URLs

---

## Keep-Alive

| Service | URL monitored | Interval |
|---|---|---|
| cron-job.org | `.../health` | Every 1 minute |
| UptimeRobot | `.../health` | Every 5 minutes (with email alerts) |

Render free tier spins down after 15 min of inactivity. These monitors prevent that.

---

## Subscription Plans (Business Features)

Source of truth: `backend/lib/subscriptionPlans.ts` and
`docs/decisions/platform-model-decisions.md` (2026-10-16).

| Plan | Price | Notes |
|---|---|---|
| Premium | ETB 700 / month (USD $9) | Webhooks, API keys, analytics, bulk import |
| Pro | ETB 1,500 / month (USD $19) | Everything in Premium plus live location tracking |
| Enterprise | Custom | Negotiated; external API data coming soon |
| Normal (closed) | ETB 100 / month (USD $1) | No longer sold since 2026-12-22; moves to Free when the paid time ends |

The Free level publishes one small website (5 basic sections, 50 products, one
Free business per account). An unpublished draft is deleted after 3 days. When a
plan ends, a small website moves to Free; a bigger one gets 24 h grace, is hidden, then deleted on
day 10. Nodbusiness takes 0% commission; buyers pay sellers directly.

---

## Feature Flags (Current State)

Defaults come from `DEFAULT_FLAGS` in `backend/lib/featureFlags.ts`; an
`FF_<NAME>` environment variable overrides a default. `render.yaml` sets
`FF_CHAPA_PAYMENTS=true` and `FF_STRIPE_PAYMENTS=true` (used for plan
billing only). Selected flags:

| Flag | Default | In production |
|---|---|---|
| `chapa_payments` | off | **on** (`render.yaml`) |
| `stripe_payments` | on | **on** (`render.yaml`) |
| `two_factor_auth` | on | on |
| `ai_description_gen`, `ai_chat` | on | on |
| `map_clustering`, `delivery_tracking`, `return_requests` | on | on |
| `stories` | on | on |
| `personalized_feed`, `video_posts`, `live_streaming` | off | off (not implemented) |

See `docs/product/FEATURE_FLAGS.md` for the full list.

---

## Next Steps (When Ready)

1. **Admin accounts** — production admin access is provisioned through the hosting provider's secure procedure (no default passwords are kept in the repo)
2. **Add custom domain** — point `nodbusiness.app` to Vercel when purchased
3. **Upgrade Render** — Render Starter ($7/mo) for zero cold starts before launch
4. **Stripe plan billing** — `FF_STRIPE_PAYMENTS` is already `true`; confirm `STRIPE_SECRET_KEY` and `STRIPE_SUBSCRIPTION_WEBHOOK_SECRET` are set in Render
5. **Chapa live keys** — confirm the production `CHAPA_SECRET_KEY` and `CHAPA_WEBHOOK_SECRET`, and register `POST /api/subscriptions/webhook/chapa` in the Chapa dashboard
6. **Upgrade Vercel** — Vercel Pro ($20/mo) before accepting real commercial payments (Hobby ToS)
