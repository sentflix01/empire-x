# Nodbusiness — Developer Onboarding

> If five developers joined tomorrow, this is how they'd get productive in a week.
> Welcome to Nodbusiness. Read this first.
> Last reviewed: 2026-12-05

---

## Day 1 — Understand the product

1. Read `docs/product/NORTH_STAR.md` — understand *why* Nodbusiness exists and what we're building
2. Read `docs/README.md` — understand the engineering handbook structure
3. Set up local dev (see below)
4. Register a test account, create a Business profile and a product, publish a showroom, then place an order as a guest and confirm the payment as the seller — experience the product as a user

---

## Day 2 — Understand the architecture

1. Read `docs/architecture/C4.md` — see the full system at all four levels
2. Read `docs/architecture/ADR.md` — understand *why* key decisions were made
3. Read `docs/architecture/SEQUENCE_DIAGRAMS.md` — see how auth, payments, and chat work
4. Read `docs/architecture/ERD.md` — understand the database relationships

---

## Day 3 — Understand the code

1. Read `docs/ENGINEERING_STANDARDS.md` — the rules everyone follows
2. Explore `backend/routes/` — pick one route file and read it end-to-end
3. Explore `frontend-next/app/(app)/` — pick one page and trace it from route → component → API call
4. Look at `docs/operations/TECHNICAL_DEBT.md` — understand what's known to need improvement

---

## Local Development Setup

### Prerequisites

| Tool | Version | Needed for | Check |
|---|---|---|---|
| Node.js | 22 LTS (backend `engines.node >=22.12`) | Backend and frontend | `node -v` |
| Git | any recent | Cloning | `git --version` |
| Docker + Docker Compose v2 | Docker 24+ (recommended path) | Postgres 16, Redis, both apps | `docker compose version` |
| PostgreSQL 16 + `psql` | only without Docker | Local database | `psql --version` |
| Redis 7 | optional | Shared rate-limit counters, BullMQ, Socket.IO adapter; the app runs without it | `redis-cli ping` |

Rough time: Docker path about 15 minutes on first run (image pulls and
`npm install`); local-Postgres path about 20 minutes.

> **Never run migrations, seeds or tests against the shared Supabase project.**
> The production `DATABASE_URL` points at it (see `operations/DEPLOYMENT.md`).
> Local work uses a local database. If you need a hosted database, create your
> own Supabase **development** project and use only its connection string.

### Quick start with Docker Compose (recommended)

```bash
# 1. Clone the repo
git clone https://github.com/sentflix01/empire-x.git
cd empire-x

# 2. Create backend/.env (Compose reads it; Compose's own DATABASE_URL, REDIS_URL
#    and JWT_SECRET override the template values)
cp backend/.env.example backend/.env

# 3. Start Postgres, Redis, backend and frontend
docker compose up -d

# 4. Create the schema (Compose does not run migrations)
docker compose exec backend npm run migrate

# 5. Open the app
# Frontend: http://localhost:3002
# Backend:  http://localhost:3001/health
docker compose logs -f backend    # the sign-up OTP prints here
```

### Quick start without Docker (local PostgreSQL)

```bash
# 1. Create a local database
psql -U postgres -c "CREATE USER nodbusiness WITH PASSWORD 'nodbusiness_dev';"
psql -U postgres -c "CREATE DATABASE nodbusiness OWNER nodbusiness;"

# 2. Backend
cp backend/.env.example backend/.env
# Edit backend/.env — minimum required:
#   DATABASE_URL=postgresql://nodbusiness:nodbusiness_dev@localhost:5432/nodbusiness
#   JWT_SECRET=any-long-random-string-for-local-dev
#   NODE_ENV=development
cd backend
npm install
npm run migrate          # node db/migrate-all.js
npm run dev              # → http://localhost:3001

# 3. Frontend (new terminal)
cd ../frontend-next
cp .env.local.example .env.local
# NEXT_PUBLIC_API_BASE_URL=http://localhost:3001
npm install              # frontend-next/.npmrc already sets legacy-peer-deps=true
npm run dev              # → http://localhost:3002

# 4. Register your first account
# Go to http://localhost:3002/register
# The OTP prints to the backend terminal in yellow (dev mode, no email provider needed)
```

> **No OTP in the terminal, or sign-up fails with "We could not send a
> verification email" (503 `OTP_DELIVERY_FAILED`)?** Check `backend/.env`:
> `RESEND_API_KEY` and the `SMTP_*` variables must be unset (or real) for local
> work. A placeholder key such as `re_xxxx…` makes Resend reject the send, and
> the backend stops before printing the code. Remove the line, restart the
> backend and register again.

Production admin access is provisioned through the hosting provider's secure
account procedure; never use local development account scripts on a hosted database.

### Live URLs (production — for reference)
- Backend: https://nodbusiness-backend-9psf.onrender.com
- Frontend: https://nodbusiness.vercel.app
- Health: https://nodbusiness-backend-9psf.onrender.com/health

---

## Key Files to Know

| File | What it does |
|---|---|
| `backend/index.ts` | App entry point — middleware, route registration, server startup |
| `backend/utils/crud.ts` | Generic CRUD helpers and the `ALLOWED_TABLES` allow-list |
| `backend/lib/ai.ts` | AI abstraction — supports OpenAI/Gemini/Anthropic |
| `backend/lib/featureFlags.ts` | Feature flag system with % rollouts |
| `backend/lib/queue.ts` | BullMQ background jobs with sync fallback |
| `backend/middleware/auth.ts` | JWT auth — `requireAuth`, `optionalAuth`, `requireAdmin` |
| `backend/routes/directOrders.ts` | Orders paid directly to the seller (guest or signed in) |
| `backend/routes/subscriptions.ts`, `subscriptionsEtb.ts` | Business plan billing (Stripe USD, Chapa ETB) |
| `backend/utils/mailer.ts` | Email sender — Resend / SMTP / console fallback in dev |
| `frontend-next/lib/AuthContext.tsx` | Auth state — single source of truth; handles silent refresh; skips refresh on auth pages |
| `frontend-next/store/index.ts` | Zustand store (auth session persisted to sessionStorage) |
| `frontend-next/lib/ProfileViewContext.tsx` | Independent Personal/Business mode for feed (`homeFeedMode`) and profile (`profileViewMode`) |
| `frontend-next/lib/CartContext.tsx` | Cart state — syncs with backend |
| `frontend-next/lib/api/entities.ts` | Typed API layer for all entities |
| `frontend-next/lib/api/client.ts` | Axios client — auto-attaches JWT, handles 401 + silent refresh, incognito-safe |
| `frontend-next/lib/googleAuth.ts` | Google Sign-In — pure OAuth2 popup flow (no GIS script, COOP-safe) |
| `frontend-next/components/layout/AppLayout.tsx` | Main authenticated layout + sidebar nav with Personal/Business pills |
| `frontend-next/app/(auth)/auth/google/callback/page.tsx` | OAuth2 popup callback — receives id_token, posts to opener via BroadcastChannel |


---

## How to Add a New Feature

### Backend — new API endpoint

1. Create or open `backend/routes/feature.ts`
2. Add the route with `requireAuth`, input validation, ownership check, error handling
3. Register it in `backend/index.ts` next to the other routes: `app.use('/api/feature', require('./routes/feature'))`
4. Add new tables in a new migration: the next free `backend/db/migrateNN.js` (check `ls backend/db`; the runner discovers files in numeric order — never edit an applied migration)
5. If you use the generic CRUD helpers, add the table to `ALLOWED_TABLES` in `backend/utils/crud.ts`
6. Regenerate the API reference: `cd backend && npm run docs:api` (updates `docs/backend/API_REFERENCE.md`)

### Frontend — new page

1. Create `frontend-next/app/(app)/feature/page.tsx`
2. If it needs auth: it's automatically protected by `AppLayout` (the `(app)` layout group)
3. If it needs server rendering: keep it a Server Component, fetch in the page function
4. If it needs client interactivity: add `'use client'` and use TanStack Query
5. Add it to the sidebar nav in `AppLayout.tsx` if it's a main navigation item

### Feature flag

```ts
// 1. Add to DEFAULT_FLAGS in backend/lib/featureFlags.ts (and document it in docs/product/FEATURE_FLAGS.md)
my_feature: { enabled: false, rollout: 0, description: 'My new feature' }

// 2. Check in route
if (await isEnabled('my_feature', req.user.id)) { ... }

// 3. Enable for yourself in .env
FF_MY_FEATURE=true
```

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Sign-up returns 503 `OTP_DELIVERY_FAILED`, no OTP in the terminal | Placeholder `RESEND_API_KEY` or `SMTP_*` in `backend/.env` | Remove those lines, restart the backend |
| Backend exits with `ECONNREFUSED 127.0.0.1:5432` | Postgres not running or wrong `DATABASE_URL` | `docker compose up -d postgres`, or start your local Postgres |
| `relation "users" does not exist` | Migrations not run | `npm run migrate` (or `docker compose exec backend npm run migrate`) |
| Frontend shows network errors on every call | `NEXT_PUBLIC_API_BASE_URL` wrong, or backend not on :3001 | Check `frontend-next/.env.local` and `curl localhost:3001/health` |
| Port 3001 or 3002 already in use | An old dev server is still running | Stop it (`lsof -i :3001`) and restart |
| `npm test` in `backend/` fails with connection errors | It is the live-server smoke test | Start the backend first, or run `npm run test:unit` |

---

## Who to Ask

| Question | Source |
|---|---|
| Why was X built this way? | `docs/architecture/ADR.md` |
| How does X flow work? | `docs/architecture/SEQUENCE_DIAGRAMS.md` |
| What's the database schema? | `docs/architecture/ERD.md` |
| What should I build next? | `docs/product/ROADMAP.md` |
| Something is broken in production | `docs/operations/RUNBOOKS.md` |
| What tech debt exists? | `docs/operations/TECHNICAL_DEBT.md` |

---

## Helpful Commands

```bash
# Backend
npm run dev          # Start with tsx watch (auto-restart)
npm run migrate      # Run all migrations
npm run seed         # Seed test data (local database only)
npm run typecheck    # TypeScript check
npm run test:unit    # Jest unit tests (no server or database needed)
npm run test:db      # Jest DB tests — needs DATABASE_URL pointing at a LOCAL database
npm test             # Smoke e2e (test/e2e.test.js) — needs the backend already running on :3001

# Frontend
npm run dev          # Start Next.js dev server (port 3002)
npm run build        # Build for production
npm run lint         # Run ESLint
npx tsc --noEmit     # TypeScript type check
npm test             # Vitest unit tests
npm run test:e2e     # Playwright (needs the local stack running)

# Database (direct)
psql $DATABASE_URL   # Connect to database
\dt                  # List tables
\d products          # Describe products table

# Docker
docker compose up           # Start all services
docker compose down -v      # Stop and clean up
docker compose exec backend npm run migrate  # Run migrations in container
```
