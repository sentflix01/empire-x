# Nodbusiness 👑

A guided digital storefront and ordering platform that helps local merchants build an online presence and connect with customers.

> **Status (checked 2026-12-21):** the reference app: live for development and testing before launch, not yet open to
> the public. What runs where: [docs/infrastructure/CURRENT_STATE.md](docs/infrastructure/CURRENT_STATE.md). What is
> still open: [docs/operations/TECHNICAL_DEBT.md](docs/operations/TECHNICAL_DEBT.md) and
> [docs/PRODUCTION_READINESS_SCORECARD.md](docs/PRODUCTION_READINESS_SCORECARD.md).
> Stripe and Chapa bill business plans only; buyers pay sellers directly.

## Project Structure

```text
nodbusiness/
├── frontend-next/   Next.js 16 + TypeScript + TailwindCSS
├── backend/         Node.js + Express + PostgreSQL
├── docs/            Engineering handbook (architecture, runbooks, API docs)
├── note/            Product research and feature roadmap
└── docker-compose.yml
```

## Quick Start

The full guide, including the recommended Docker Compose path and
troubleshooting, is [`docs/ONBOARDING.md`](docs/ONBOARDING.md). The short
version without Docker:

**Prerequisites:** Node.js 22 LTS (the backend image, CI and Render run Node 22; Next.js 16 itself needs 20.9+), PostgreSQL 16 running locally.

### 0. Install dependencies

```bash
npm run install:all   # npm ci in backend/ and frontend-next/ (exact lockfiles)
```

### 1. Create the database and configure environment

```bash
# Local role and database, the same credentials docker-compose.yml uses.
# Linux: sudo -u postgres psql ...   macOS/Windows: psql -U postgres ...
sudo -u postgres psql -c "CREATE USER nodbusiness WITH PASSWORD 'nodbusiness_dev';"
sudo -u postgres psql -c "CREATE DATABASE nodbusiness OWNER nodbusiness;"

# Backend
cp backend/.env.example backend/.env
# Edit backend/.env — the template DATABASE_URL is a placeholder. Set at minimum:
#   DATABASE_URL=postgresql://nodbusiness:nodbusiness_dev@localhost:5432/nodbusiness
#   JWT_SECRET=any-long-random-string-for-local-dev
# Use a LOCAL database here. Never point a development .env at the hosted
# (production) database: dev servers, seeds and tests write to it.

# Next.js Frontend
cp frontend-next/.env.local.example frontend-next/.env.local
# NEXT_PUBLIC_API_BASE_URL is already set to http://localhost:3001

# Run all migrations
cd backend && npm run migrate && cd ..
```

### 2. Start development servers

```bash
npm run dev   # backend http://localhost:3001 + frontend http://localhost:3002, any OS; Ctrl+C stops both
```

Or one terminal each: `cd backend && npm run dev` and `cd frontend-next && npm run dev`.
Then open http://localhost:3002

### 3. Register your first account

- Go to http://localhost:3002/register
- Enter email + password
- The 6-digit OTP code prints to the **backend terminal** (yellow) during local dev
- Enter the code → onboarding → you're in

### Optional: seeded accounts and end-to-end tests

```bash
cd backend
export E2E_TEST_PASSWORD="$(openssl rand -hex 16)" E2E_ADMIN_PASSWORD="$(openssl rand -hex 16)"
ALLOW_E2E_SEED=1 npm run seed:e2e   # e2e-buyer@ / e2e-seller@nodbusiness.test with those passwords
cd ../frontend-next && npm run test:e2e
```

The seed refuses to run without both passwords (16–128 characters) or against
a non-local database. The E2E suite creates products, orders and chats, so it
refuses to start unless the backend and its `DATABASE_URL` are on this machine
(`frontend-next/e2e/target-guard.ts`).

`bash scripts/onboarding-check.sh` runs this whole path without prompts and
signs in with a seeded account; CI runs it in `.github/workflows/onboarding.yml`.

## Documentation

| Document | Description |
|---|---|
| **`project-brain/README.md`** | Project reference — document register, source precedence, and how to navigate the handbook |
| **`docs/README.md`** | Engineering handbook — start here |
| `docs/ONBOARDING.md` | New developer setup guide — productive in 30 minutes |
| `docs/ENGINEERING_STANDARDS.md` | Git, naming, API, testing, feature flag standards |
| `docs/product/NORTH_STAR.md` | Why Nodbusiness exists, who it's for, what it will never be |
| `docs/product/ROADMAP.md` | 2026 → 2030 milestones + tech debt register |
| `docs/product/PRD.md` | Product Requirement Documents for key features |
| `docs/architecture/C4.md` | C4 diagrams: Context → Container → Component → Code |
| `docs/architecture/ADR.md` | Architecture Decision Records (why we chose each tech) |
| `docs/architecture/SEQUENCE_DIAGRAMS.md` | Auth, orders, chat, AI — full request flows |
| `docs/architecture/ERD.md` | Database entity relationships |
| `docs/architecture/THREAT_MODEL.md` | Security threats, mitigations, remaining work |
| `docs/backend/API.md` | Every endpoint documented |
| `docs/backend/DATABASE.md` | Schema, migrations, conventions, useful queries |
| `docs/backend/SECURITY.md` | Auth layers, input validation, rate limiting |
| `docs/frontend/COMPONENTS.md` | Component standards, accessibility, patterns |
| `docs/frontend/STATE_MANAGEMENT.md` | Auth context, cart context, how server data is loaded |
| `docs/operations/DEPLOYMENT.md` | Deploy architecture + env vars reference |
| `docs/operations/MONITORING.md` | Sentry, Pino, health checks, CEO dashboard |
| `docs/operations/RUNBOOKS.md` | Step-by-step incident response guides |
| `docs/operations/BACKUPS.md` | Database backup, disaster recovery scenarios |
| `docs/operations/TECHNICAL_DEBT.md` | Known issues, prioritized |
| `note/` | Non-authoritative product research and exploratory notes |

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | **Next.js 16** (App Router), TypeScript, TailwindCSS, shadcn/ui |
| State | React context, Zustand (cart, bookmarks); server data through API modules; TanStack Query set up for new screens |
| Backend | Node.js, Express 5 |
| Database | PostgreSQL 14+ (Supabase Postgres) |
| Cache / Queue | Redis (Upstash) + BullMQ |
| Real-time | Socket.IO |
| File storage | Supabase Storage (Cloudflare R2 as fallback; local disk in dev) |
| Auth | JWT + Google OAuth (popup flow, no GIS script, incognito-safe) |
| Payments | Stripe + Chapa (Ethiopia) for business plans; orders are paid to the seller directly |
| Email | Resend (SMTP fallback) |
| AI | OpenAI / Gemini / Anthropic (switchable via env) |
| Hosting | **Render** (backend) · **Vercel** (frontend) · Supabase (database) |

## CI/CD

Every push to GitHub runs tests, linting, and TypeScript checks via `.github/workflows/ci.yml`. Merging to `main` triggers `.github/workflows/deploy.yml` which runs migrations against Supabase, then deploys the backend via a Render deploy hook and the frontend via Vercel CLI.

## Health Check

```http
GET http://localhost:3001/health
```

Returns:

```json
{
  "status": "ok",
  "timestamp": "2026-07-06T00:00:00.000Z",
  "version": "1.0.0",
  "services": {
    "database": "connected",
    "redis": "connected | not configured",
    "ai": "openai | gemini | anthropic | not configured",
    "email": "resend | smtp | console | misconfigured",
    "storage": "supabase | r2 | local"
  }
}
```

The AI, email and storage providers are shown to signed-in admins only (`backend/lib/health.ts`); other callers see the database and Redis state.

For a staging simulation, `redis`, `ai`, and `storage` may be `not configured` or `local`. For public launch, use managed Redis, configured AI keys if AI features are enabled, and Supabase Storage (or R2).
