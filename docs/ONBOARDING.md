# Nodbusiness — Developer Onboarding

> If five developers joined tomorrow, this is how they'd get productive in a week.
> Welcome to Nodbusiness. Read this first.
> Last reviewed: 2026-12-09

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
#    (a port already taken on your machine? e.g. NB_POSTGRES_PORT=55432 docker compose up -d;
#    see the comment at the top of docker-compose.yml)
docker compose up -d

# 4. Create the schema (Compose does not run migrations)
docker compose exec backend npm run migrate

# 5. Optional: two ready-made local accounts (see "Seeded test accounts" below)
export E2E_TEST_PASSWORD="$(openssl rand -hex 16)" E2E_ADMIN_PASSWORD="$(openssl rand -hex 16)"
docker compose exec -e ALLOW_E2E_SEED=1 -e E2E_TEST_PASSWORD -e E2E_ADMIN_PASSWORD backend npm run seed:e2e

# 6. Open the app (the first frontend start installs packages, about 2 minutes)
# Frontend: http://localhost:3002
# Backend:  http://localhost:3001/health
docker compose logs -f backend    # the sign-up OTP prints here
```

The frontend container shares the backend container's network, so the
Next.js `/api/*` rewrite and server rendering reach the backend at
`localhost:3001`, exactly as the browser does.

### Quick start without Docker (local PostgreSQL)

```bash
# 1. Create a local role and database (PostgreSQL 16)
#    Linux:          sudo -u postgres psql   (the postgres role uses peer authentication)
#    macOS/Windows:  psql -U postgres        (Homebrew: psql postgres)
sudo -u postgres psql -c "CREATE USER nodbusiness WITH PASSWORD 'nodbusiness_dev';"
sudo -u postgres psql -c "CREATE DATABASE nodbusiness OWNER nodbusiness;"

# 2. Environment files
cp backend/.env.example backend/.env
# Edit backend/.env. The template's DATABASE_URL is a placeholder; set:
#   DATABASE_URL=postgresql://nodbusiness:nodbusiness_dev@localhost:5432/nodbusiness
#   JWT_SECRET=any-long-random-string-for-local-dev
#   NODE_ENV=development
cp frontend-next/.env.local.example frontend-next/.env.local
# NEXT_PUBLIC_API_BASE_URL=http://localhost:3001 is already set

# 3. Install exactly the lockfiles (npm ci; a plain npm install can rewrite
#    package-lock.json with a different npm version)
npm run install:all      # = cd backend && npm ci; cd frontend-next && npm ci --legacy-peer-deps

# 4. Schema
cd backend
npm run migrate          # node db/migrate-all.js
cd ..

# 5. Start both servers (Windows, macOS and Linux; Ctrl+C stops both)
npm run dev              # backend → http://localhost:3001, frontend → http://localhost:3002
# Or one terminal each: `cd backend && npm run dev` and `cd frontend-next && npm run dev`

# 6. Register your first account
# Go to http://localhost:3002/register
# The OTP prints to the backend terminal in yellow (dev mode, no email provider needed)
```

### Seeded test accounts (optional)

`npm run seed:e2e` creates two verified local accounts, a buyer
(`e2e-buyer@nodbusiness.test`) and a seller with a business and the admin role
(`e2e-seller@nodbusiness.test`). It refuses to run without `ALLOW_E2E_SEED=1`,
against a non-local database, or without both passwords (16 to 128
characters). Choose them yourself; never reuse a real password:

```bash
cd backend
export E2E_TEST_PASSWORD="$(openssl rand -hex 16)" E2E_ADMIN_PASSWORD="$(openssl rand -hex 16)"
ALLOW_E2E_SEED=1 npm run seed:e2e
echo "buyer: $E2E_TEST_PASSWORD  seller: $E2E_ADMIN_PASSWORD"   # sign in with these at /login
```

The Playwright suite (`cd frontend-next && npm run test:e2e`) signs in with the
same two variables, so keep them exported in that terminal.

### Check the whole path in one command

`scripts/onboarding-check.sh` runs the local-PostgreSQL steps above without
prompts: it creates the role and database, copies the templates if they are
missing (it never edits an existing `.env`), installs, migrates, seeds,
starts `npm run dev`, and signs in with the seeded buyer through the
frontend's `/api` rewrite. It stops both servers when it ends. CI runs it, and
the Docker Compose path, in `.github/workflows/onboarding.yml` whenever a
setup file changes and every Monday.

```bash
# Linux with a system PostgreSQL 16 on :5432 and no existing nodbusiness database
bash scripts/onboarding-check.sh
# Another superuser command, port, or a database that already exists:
PSQL_ADMIN="psql -h localhost -U postgres" PGPORT=55432 BACKEND_PORT=3101 bash scripts/onboarding-check.sh
PSQL_ADMIN="" bash scripts/onboarding-check.sh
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
| `backend/lib/queue.ts` | BullMQ background jobs, off by default (flags + Redis); jobs run synchronously without them |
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
| `psql: FATAL: Peer authentication failed for user "postgres"` (Linux) | The `postgres` role only accepts its own OS user | Use `sudo -u postgres psql …` |
| `password authentication failed for user "postgres"` from `npm run migrate` | `DATABASE_URL` still holds the template placeholder | Set it to the `nodbusiness` URL in step 2 |
| `Set E2E_TEST_PASSWORD to a unique password between 16 and 128 characters` | `seed:e2e` needs both passwords | Export `E2E_TEST_PASSWORD` and `E2E_ADMIN_PASSWORD` (see "Seeded test accounts") |
| Docker: `Bind for 0.0.0.0:5432 failed: port is already allocated` | A local Postgres (or Redis, 3001, 3002) already uses that port | Stop it, or `NB_POSTGRES_PORT=55432 docker compose up -d` (also `NB_REDIS_PORT`) |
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
# Repo root
npm run install:all  # npm ci in backend and frontend-next
npm run dev          # Backend and frontend together (any OS; Ctrl+C stops both)
npm run typecheck    # Backend and frontend type checks

# Backend
npm run dev          # Start with tsx watch (auto-restart)
npm run migrate      # Run all migrations
npm run seed:e2e     # Two local sign-in accounts (ALLOW_E2E_SEED=1 + E2E_*_PASSWORD, see above)
npm run seed         # 50 synthetic businesses (ALLOW_DEV_SEED=1 + TEST_ACCOUNT_PASSWORD; local only)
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
