# Nodbusiness — Architecture Decision Records (ADRs)

> Last reviewed: 2026-12-09
> Owner: engineering lead (the founder until one is hired). Dates given as a month (2026-07) were not recorded more precisely.

ADRs document the *why* behind key architectural choices. Each record captures the context, the options considered, the decision made, and its consequences.

**Which log is canonical:** this file holds architecture decisions (ADRs).
Product and platform decisions live in [`docs/decisions/`](../decisions/README.md)
(for example `platform-model-decisions.md`, 2026-10-16). Cross-cutting working
agreements and open questions live in `project-brain/DECISIONS.md`. When they
conflict, the most recent dated decision wins; record the supersession in both.

| ADR | Title | Status |
|---|---|---|
| [ADR-001](#adr-001-nextjs-app-router-as-primary-frontend) | Next.js App Router as primary frontend | Accepted |
| [ADR-002](#adr-002-modular-monolith-over-microservices) | Modular monolith over microservices | Accepted |
| [ADR-003](#adr-003-raw-parameterized-sql-over-orm) | Raw parameterized SQL over ORM | Accepted |
| [ADR-004](#adr-004-jwt-in-localstorage-with-cookie-sync) | JWT in localStorage with cookie sync | Superseded by TD-001 |
| [ADR-005](#adr-005-multi-origin-cors-via-comma-separated-frontend_url) | Multi-origin CORS via comma-separated FRONTEND_URL | Accepted |
| [ADR-006](#adr-006-ai-provider-abstraction-layer) | AI provider abstraction layer | Accepted |
| [ADR-007](#adr-007-feature-flags-with-percentage-rollouts) | Feature flags with percentage rollouts | Accepted |
| [ADR-008](#adr-008-bullmq-queue-with-synchronous-fallback) | BullMQ queue with synchronous fallback | Accepted |
| [ADR-009](#adr-009-cloudflare-r2-for-file-storage) | Cloudflare R2 for file storage | Superseded by ADR-017 |
| [ADR-010](#adr-010-socketio-for-real-time-self-hosted) | Socket.IO for real-time (self-hosted) | Accepted |
| [ADR-011](#adr-011-postgresql-as-the-only-database) | PostgreSQL as the only database | Accepted |
| [ADR-012](#adr-012-allowed_tables-allowlist-in-crudts) | ALLOWED_TABLES allowlist in crud.ts | Accepted |
| [ADR-013](#adr-013-mewacho-group-money-collection-module) | Mewacho group money collection module | Removed |
| [ADR-014](#adr-014-auth-logout-loop-fix--authchecked-must-not-be-set-until-refresh-round-trip-completes) | Auth logout loop fix — authChecked must not be set until refresh round-trip completes | Accepted |
| [ADR-015](#adr-015-infrastructure-proposal--oracle-cloud-johannesburg--coolify-v4--cloudflare-pages) | Infrastructure proposal — Oracle Cloud Johannesburg + Coolify v4 + Cloudflare Pages | Superseded by ADR-016 |
| [ADR-016](#adr-016-development-stack-migration--render-backend--vercel-frontend) | Development stack migration — Render (backend) + Vercel (frontend) | Accepted |
| [ADR-017](#adr-017-supabase-storage-as-the-primary-file-store-r2-as-fallback) | Supabase Storage as the primary file store, R2 as fallback | Accepted |
| [ADR-018](#adr-018-real-and-demo-data-in-isolated-databases) | Real and Demo data in isolated databases | Accepted (recorded from the implementation) |
| [ADR-019](#adr-019-same-origin-api-through-a-vercel-rewrite-socketio-direct-to-the-backend) | Same-origin API through a Vercel rewrite; Socket.IO direct to the backend | Accepted (recorded from the implementation) |

---

## ADR-001: Next.js App Router as primary frontend

**Status:** Accepted | **Date:** 2026-07

**Context:** Nodbusiness (then called Empire X) started with React + Vite. Public-facing pages (showrooms, product listings, public profiles) need SEO and server-rendering. Server Components reduce client-side JavaScript bundle size.

**Options:** Keep Vite SPA · Hybrid (Next.js for public, Vite for app) · Full Next.js migration

**Decision:** Adopt Next.js 16 App Router as the single frontend (`frontend-next/`). The Vite app has been removed.

**Consequences:** `NEXT_PUBLIC_` env prefix required. `'use client'` needed for browser APIs. All new features go in `frontend-next/` only.

---

## ADR-002: Modular monolith over microservices

**Status:** Accepted | **Date:** 2026-07

**Context:** 9+ feature domains. Microservices add significant operational overhead for a small team.

**Decision:** One deployable backend with domain-separated route modules. Extract to separate services only when a module needs independent scaling.

**Consequences:** Simpler deployment, easier debugging, lower cost. Module boundaries are already clean for future extraction.

---

## ADR-003: Raw parameterized SQL over ORM

**Status:** Accepted — revisited 2026-12-05: the backend is TypeScript and still uses raw SQL; no ORM adopted | **Date:** 2026-07

**Context:** Prisma/Drizzle add type safety but require a build step and schema maintenance. Speed of iteration matters more at MVP.

**Decision:** Raw SQL with `backend/utils/crud.ts` helpers. `ALLOWED_TABLES` Set prevents injection via dynamic table names.

**Revisit outcome (2026-12-05):** the TypeScript migration happened without an ORM; `backend/package.json` has no Prisma or Drizzle. Staying on raw parameterized SQL is the current decision. A future ORM adoption needs a new ADR.

---

## ADR-004: JWT in localStorage with cookie sync

**Status:** Superseded by TD-001 (HttpOnly refresh-token cookie) and TD-014 (access token kept in memory only, never in localStorage) — noted 2026-11-07, audit F-008 | **Date:** 2026-07

**Context:** HttpOnly cookies are more secure against XSS. Next.js middleware needs the JWT server-side for route protection.

**Decision:** Store JWT in localStorage, sync to a regular cookie for middleware. Plan: HttpOnly refresh token before Phase 2.

**Risk:** XSS can read localStorage. Mitigated by DOMPurify and strict CSP.

---

## ADR-005: Multi-origin CORS via comma-separated FRONTEND_URL

**Status:** Accepted | **Date:** 2026-07

**Context:** The app now uses a single active Next.js frontend on port 3002 in development (`next dev --port 3002`), but deployments may still need multiple allowed origins for local development, Vercel preview deployments, staging, and production domains.

**Decision:** Parse `FRONTEND_URL` as a comma-separated list. In development, local frontend origins are added automatically for compatibility with older local setups.

---

## ADR-006: AI provider abstraction layer

**Status:** Accepted | **Date:** 2026-07

**Context:** AI provider pricing and capabilities change frequently. Vendor lock-in is risky.

**Decision:** All AI calls via `backend/lib/ai.ts`. Switch provider by changing `AI_PROVIDER` env var — no code changes.

**Update (2026-12-05):** a single fallback is implemented: `AI_FALLBACK_PROVIDER` names a backup provider used when the primary fails and the backup has a key (`backend/lib/ai.ts`). A longer chain or a local LLM is not built.

---

## ADR-007: Feature flags with percentage rollouts

**Status:** Accepted | **Date:** 2026-07

**Context:** Releasing features to all users at once risks outages. Staged rollout catches issues early.

**Decision:** `backend/lib/featureFlags.ts` — env var override (instant) > Redis override (real-time) > hardcoded defaults. Percentage rollout uses deterministic user ID hash.

---

## ADR-008: BullMQ queue with synchronous fallback

**Status:** Accepted, amended 2026-12-09 (see Amendment) | **Date:** 2026-07

**Context:** Background jobs require Redis. Redis is optional in development.

**Decision:** When `REDIS_URL` is not set, jobs run synchronously in-process. Same code path — no dev/prod divergence.

**Amendment (2026-12-09, audit NB-103):** the code is stricter than this record said. BullMQ producers start only with `ENABLE_QUEUE_PRODUCERS=true`, workers only with `ENABLE_QUEUE_WORKERS=true`, and both also need `NODE_ENV=production` and a reachable `REDIS_URL` (`backend/lib/queue.ts`). Both flags default to off, and the deployed backend sets no `REDIS_URL` (`render.yaml`), so **BullMQ is off by default and in the current deployment**: every queued job runs synchronously in the request. Scheduled work does not use BullMQ at all: it runs through GitHub Actions calling `POST /api/internal/jobs/:name`, with in-process timers as a fallback (C4.md, [Background jobs](C4.md#background-jobs)). The `ai` queue has a producer but no worker.

---

## ADR-009: Cloudflare R2 for file storage

**Status:** Superseded by ADR-017 (R2 is now the fallback, not the primary store) | **Date:** 2026-07

**Context:** Local disk breaks with multiple instances. AWS S3 has egress fees expensive for media-heavy African traffic.

**Decision:** Cloudflare R2 — S3-compatible, zero egress fees, Cloudflare CDN built-in. Auto-detected in upload middleware.

---

## ADR-010: Socket.IO for real-time (self-hosted)

**Status:** Accepted | **Date:** 2026-07

**Context:** Real-time chat needs WebSockets. Ably/Pusher costs money at scale.

**Decision:** Socket.IO inside the Express server. Redis Pub/Sub adapter enables scaling across multiple instances.

---

## ADR-011: PostgreSQL as the only database

**Status:** Accepted | **Date:** 2026-07

**Context:** Multiple specialized databases increase operational complexity.

**Decision:** PostgreSQL for everything — relational data, JSONB, full-text search, array types. Add specialized databases only when PostgreSQL becomes a bottleneck for a specific use case.

---

## ADR-012: ALLOWED_TABLES allowlist in crud.ts

**Status:** Accepted | **Date:** 2026-07

**Context:** Raw SQL with dynamic table names is a SQL injection vector if table names ever come from user input.

**Decision:** Add `ALLOWED_TABLES` Set to `crud.ts` (`backend/utils/crud.ts`). Every CRUD function validates the table name before executing SQL. Unknown tables throw `Error('Invalid table name: ...')`.

---

## ADR-013: Mewacho group money collection module

**Status:** Removed. The module no longer exists in the code (no `backend/routes/mewacho*`, no `/api/mewacho` mount, no Mewacho views), and pooling money conflicts with the 2026-10-16 decision that Nodbusiness never holds customer funds ([platform-model-decisions.md §1](../decisions/platform-model-decisions.md)). Kept for history. | **Date:** 2026-09

**Context:** Ethiopian users needed a way to pool money digitally for collective purposes (birthdays, weddings, trips, charity). The informal practice of group collection via WhatsApp had no transparency, audit trail, or payment integration.

**Options:** Build as a separate app · Integrate as a module in Nodbusiness · Third-party embed

**Decision:** Integrate as a first-class module (`/mewacho`) inside Nodbusiness. Reuses existing auth, Stripe integration, push notifications, Socket.IO, and the sidebar nav. New tables: `mewacho_groups`, `mewacho_members`, `mewacho_contributions`, `mewacho_withdrawals`, `mewacho_activity`.

**Consequences:** Fast to ship, reuses all infrastructure. Activity feed (mixed contributions + messages in one ordered stream) gives the WhatsApp-like UX. Stripe handles payments; webhooks confirm contributions and notify members. QR invite + PDF export built-in from day one.

---

## ADR-014: Auth logout loop fix — authChecked must not be set until refresh round-trip completes

**Status:** Accepted, amended — the `localStorage` token it mentions no longer exists: since TD-014 the access token lives only in memory (`frontend-next/lib/api/client.ts`), so on page load the app always tries `POST /api/auth/refresh` with the HttpOnly cookie. The `authChecked` rule below still applies | **Date:** 2026-09

**Context:** On page load with an expired access token, `AuthContext.checkUserAuth()` called `GET /api/auth/me`, got a 401, set `authChecked = true` in the `finally` block, then `AppLayout` saw `authChecked && !isAuthenticated` and redirected to `/login` — all before the axios interceptor had a chance to call `POST /api/auth/refresh` and retry `/me`.

**Decision:** Remove the early-return when `localStorage` token is missing (no token = definitely logged out, early return is correct). For the expired-token case: `authChecked` is only set to `true` inside the `finally` block of the `await client.get('/api/auth/me')` call, which now covers the full interceptor chain (original request + refresh + retry). The interceptor no longer force-redirects to `/login` — `AuthContext` and `AppLayout` handle that after `authChecked` is confirmed.

**Consequences:** Silent token refresh works correctly on page load. No more logout loop for users with a valid refresh cookie but an expired access token.

---

## ADR-015: Infrastructure proposal — Oracle Cloud Johannesburg + Coolify v4 + Cloudflare Pages

**Status:** Superseded by ADR-016 | **Date:** 2026-09

> **Note:** This ADR was superseded before implementation. Oracle required a credit card for identity verification which was unavailable at the time. The project runs on Render + Vercel (ADR-016). This record is kept for historical context only.

**Context:** The previous stack (Railway backend + Vercel Hobby frontend + Neon database) had four critical problems:
1. **Render/Railway free tier sleeps** after 15 minutes of inactivity — breaks Socket.IO (chat disconnects), BullMQ (queued jobs stop), and causes 30–60s cold starts.
2. **Vercel Hobby prohibits commercial use** — Nodbusiness has Stripe payments, Chapa payments, and subscription billing. Using Vercel Hobby was a ToS violation that could result in immediate project termination.
3. **Neon was not actually in use** — The database was already Supabase per `.env.production.example` and `DEPLOYMENT_VARIABLES.md`, yet all infrastructure docs referenced Neon. Documentation was inconsistent with reality.
4. **No monitoring** — Zero uptime alerting. Downtime was discovered from user complaints, not automated detection.

Additionally, Oracle Cloud **silently halved** the Always Free ARM allocation (4 OCPU/24GB → 2 OCPU/12GB) in June 2026, enforced August 18, 2026, with no public announcement — a trust issue worth acknowledging but not a blocker.

**Options considered:**

| Option | Cost | Sleep? | Commercial OK? | Latency to ET |
|---|---|---|---|---|
| Railway (current) | $5/mo | No (paid) | Yes | ~300ms |
| Render free | $0 | Yes (15 min) | Yes | ~300ms |
| Oracle + Coolify | $0 | **Never** | Yes | **~80ms** |
| Fly.io | $5+/mo | Limited free | Yes | ~80ms |
| Google Cloud Run | PAYG | Scales to zero | Yes | PAYG |

**Decision:** Migrate to **Oracle Cloud Johannesburg (Always Free ARM A1) + Coolify v4** for the backend, and **Cloudflare Pages** for the frontend.

Specific choices:
- **Oracle Cloud Johannesburg** — only always-free compute option with adequate RAM (12 GB) in a region close to Ethiopia (~80–120ms latency vs ~300ms from US regions)
- **Coolify v4** — stable release (April 2026), open source (Apache 2.0), zero-downtime deploys via Docker HEALTHCHECK, zero features behind paywall, webhook API integrates cleanly with existing GitHub Actions pipeline
- **Cloudflare Pages** — no commercial use restriction (unlike Vercel Hobby), 335+ PoPs with Nairobi PoP nearest to Ethiopia, unlimited bandwidth, auto-deploys via GitHub integration (no CI step or token needed)
- **Supabase** (confirmed, not changed) — already in use, free tier is sufficient for early stage, Supavisor pooler is free and built-in
- **Upstash Redis** (updated) — free tier updated March 2026 from 10K commands/day to 500K commands/month, making it viable for early-stage BullMQ + caching
- **Uptime Kuma** (self-hosted) — replaces UptimeRobot (which updated ToS in December 2024 to prohibit commercial use on free plan), 1-minute checks, runs free on the same Oracle VM

**Consequences:**
- Monthly cost drops from $5–6/month to ~$1.50/month (domain only) at Stage 0
- Socket.IO chat is always-on — no disconnections from sleep
- BullMQ workers process jobs continuously — no job loss from sleep
- Cloudflare Pages with Nairobi PoP gives Ethiopian users ~20ms static asset latency vs ~80ms from Vercel Johannesburg PoP
- Oracle VM IP is hidden behind Cloudflare proxy — DDoS protection is always-on
- Supabase pause risk is eliminated by two layers: backend keep-alive ping every 4 minutes + `supabase-keepalive.yml` GitHub Actions cron every 5 days
- GitHub Actions pipeline changes are minimal: Render CLI (~40 lines) replaced with a 5-line Coolify webhook curl; Vercel job replaced with an informational log (CF Pages auto-deploys via GitHub integration)
- Contingency: if Oracle cuts the free tier again, Hetzner CAX11 (€4.29/month ARM, Germany) is the fallback — migration takes ~2 hours with zero data loss (all data is external: Supabase, R2, Upstash)

---

## ADR-016: Development stack migration — Render (backend) + Vercel (frontend)

**Status:** Accepted | **Date:** 2026-09

**Context:** ADR-015 decided on Oracle Cloud Johannesburg + Coolify v4 + Cloudflare Pages. That stack required a credit card for Oracle identity verification. The developer has a Grey virtual card with $0.00 balance and no way to add funds from Ethiopia through local banking at this stage. The project is in active development — not yet launched with real users or real payments.

**Problem:** Cannot provision Oracle Cloud VM without a valid card for identity verification. All alternatives that require a card (Koyeb, Fly.io) are also blocked. The project needs a working deployment to demo features and test Google OAuth with a real public URL.

**Options considered:**

| Option | Card needed? | Always-on? | Verdict |
|---|---|---|---|
| Oracle + Coolify | ✅ Yes ($1 hold) | Yes | ❌ Blocked |
| Koyeb free | ✅ Yes ($29 hold) | Yes | ❌ Blocked |
| Railway trial | ❌ No | Yes ($1/mo after 30 days) | ⚠️ Limited |
| **Render free** | **❌ No** | **No (15min sleep)** | **✅ Chosen** |
| **Vercel Hobby** | **❌ No** | **N/A (frontend)** | **✅ Chosen** |

**Decision:** Use **Render free tier** for the backend and **Vercel Hobby** for the frontend during the development/demo phase.

**Rationale:**

- **Render:** No card, no credit required. GitHub login only. Render free tier sleeps after 15 minutes of inactivity — acceptable for demos and testing. The backend already has a self-ping in `index.ts` (every 10 min) which keeps it awake during active use. Deploy hooks integrate cleanly with the existing GitHub Actions pipeline.
- **Vercel:** Already working at `nodbusiness.vercel.app`. No card. The app was deployed here before and the configuration is intact. The Hobby ToS (non-commercial only) is acceptable at zero-revenue development stage — upgrade to Pro ($20/mo) before real payments go live.

**Consequences:**
- Monthly cost: $0
- No credit card required for either service
- Render free tier will sleep after idle periods — acceptable for dev/demo, not for production
- Google OAuth works with `nodbusiness.vercel.app` as the authorized redirect URI
- GitHub Actions pipeline: `deploy-backend` fires Render deploy hook, `deploy-frontend` uses Vercel CLI
- When developer gets funds: upgrade compute if Render free tier becomes limiting
- All data (Supabase, R2, Upstash) is external — zero migration effort when upgrading compute

---

## ADR-017: Supabase Storage as the primary file store, R2 as fallback

**Status:** Accepted (recorded 2026-12-05 from the implementation; owner to confirm) | **Date:** before November 2026

**Context:** ADR-009 chose Cloudflare R2. The database already runs on Supabase (ADR-015/016), and the deployed backend has Supabase Storage configured. Keeping uploads in the same Supabase project removes one provider and one set of credentials.

**Decision:** `backend/middleware/upload.ts` uses **Supabase Storage first** (`SUPABASE_URL`, `SUPABASE_STORAGE_KEY`, `SUPABASE_BUCKET`), then Cloudflare R2 if its `R2_*` variables are set, then local disk (development only; not durable on Render). Database backups use a separate private R2 bucket (`docs/operations/BACKUPS.md`).

**Consequences:** Production `/health` reports `storage: supabase`. R2 remains supported as a fallback and for backups. Docs that describe R2 as the primary store are out of date.

---

## ADR-018: Real and Demo data in isolated databases

**Status:** Accepted (recorded 2026-12-09 from the implementation, audit NB-023; owner to confirm the wording) | **Date:** before November 2026

**Context:** Visitors can try Nodbusiness in a Demo workspace (sample businesses, chats and orders) without an account. Demo activity must never read or change real users' data, send real payments, or mix files with real uploads, and a mistake in one route must not be enough to break that.

**Options:** a flag column (`is_demo`) on shared tables, filtered in every query · a separate schema in the same database with the same login role · a separate database (or a separate schema with a separate, restricted role) chosen per request

**Decision:** Separate data environments chosen per request. `backend/db/pool.ts` keeps one `pg.Pool` for Real (`DATABASE_URL`) and one for Demo (`DEMO_DATABASE_URL`) behind a single `pool` facade; `backend/middleware/demoEnvironment.ts` verifies the signed `demo_session` cookie (`DEMO_SESSION_SECRET`, different from `JWT_SECRET`) and runs the request in an `AsyncLocalStorage` context that sends every query to the Demo pool. A shared server is allowed only with different schemas and different non-superuser roles, verified at start-up; the backend refuses to start when the check fails. Demo files use a separate private Supabase project and bucket; Demo users cannot pay or withdraw; Demo traffic bypasses Redis. `backend/db/migrate-demo.js` migrates the Demo database. Details: [C4.md, Real and Demo database isolation](C4.md#real-and-demo-database-isolation).

**Consequences:** a route needs no Demo-specific code to be isolated, and a missing filter cannot leak Real data. The cost: two databases to migrate (`deploy.yml` runs both), a second Supabase project for files, and a start-up that fails closed on a misconfigured Demo, which is intended. Demo is off unless `DEMO_ENABLED=true`.

---

## ADR-019: Same-origin API through a Vercel rewrite; Socket.IO direct to the backend

**Status:** Accepted (recorded 2026-12-09 from the implementation, audit NB-100; owner to confirm the wording) | **Date:** before November 2026

**Context:** The frontend (Vercel) and backend (Render) are on different sites. The refresh token is an HttpOnly cookie. Browsers in private mode, and Safari by default, block third-party cookies, so a refresh cookie set by the Render domain on a call from the Vercel page is dropped and users are signed out on reload.

**Options:** call the backend directly from the browser with `SameSite=None` cookies · put both apps on subdomains of one custom domain · proxy REST through the frontend's own origin

**Decision:** The browser calls REST on its own origin (`/api/*`, `frontend-next/lib/api/client.ts` uses an empty base URL in the browser); `frontend-next/next.config.ts` rewrites `/api/*` to `NEXT_PUBLIC_API_BASE_URL`. `frontend-next/proxy.ts` forwards the visitor's address in a header signed with `API_PROXY_SECRET`, which the backend trusts (`backend/lib/trustedClientIp.ts`) for rate limits and audit logs. Socket.IO stays a direct connection to the backend URL (`frontend-next/lib/socket.ts`), because the rewrite does not carry WebSocket upgrades.

**Consequences:** the refresh cookie is first-party and survives private browsing. REST requests pass through Vercel, so its request-size and duration limits apply to uploads and streamed responses, and CORS is exercised only by direct calls and the socket. The socket keeps its own origin check. A custom domain with both apps on subdomains would remove the extra hop; it needs a paid domain, so it is not used now.

---

## Template

When making a significant architectural decision, add a new ADR above this section, numbered after the last one, following this template:

```markdown
## ADR-NNN: [Short title]

**Status:** Proposed | Accepted | Deprecated | Superseded by ADR-NNN
**Date:** Month Year

**Context:** [What problem are we solving? Why does this decision matter?]

**Options:** [List the alternatives you considered]

**Decision:** [What did you decide?]

**Consequences:** [What are the trade-offs? What gets better? What gets harder?]
```
