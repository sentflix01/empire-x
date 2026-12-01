# What the existing app demands from production

## Purpose

This section pins down what the code in this repository requires from any production platform, as of 2026-12-01. Every later section is checked against it. Where the documentation and the code disagree, the code and configuration count as current and the conflict is named. Environment variables are listed by **name only**. Evidence is the codebase investigation in [note 01](../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md), and repository paths are cited throughout.

## Decision

**Keep the application stack. Change the platform it runs on, and make a short list of code changes that gate horizontal scale before launch.** Nodbusiness is a two-tier modular monolith. Its feature surface is large: 371 API endpoints, about 97 tables, messaging, a storefront builder, payments and AI. A rewrite would put launch quality at risk for little gain. The production blueprint therefore treats the current code as a fixed input and lists the minimum changes (P0) that the new infrastructure depends on.

## Why: the app is a social-commerce superapp in a single free-tier process

### Exact stack and rendering behaviour

| Area | What the code uses | Evidence |
|---|---|---|
| Frontend | Next.js **16.4.6**, React **19.3.1**, TypeScript 5.9, Tailwind 4.3, zustand, TanStack Query, axios, socket.io-client 4.8, i18next (en + am), Leaflet, recharts, framer-motion, `@zxing/*` | [frontend-next/package.json](../../../frontend-next/package.json) |
| Rendering | 61 `page.tsx`, **252 `'use client'` files**, 0 Server Actions, 1 Route Handler (`app/geo/country/route.ts`, reads `x-vercel-ip-country`); `generateMetadata` on showroom, profile and product pages | [frontend-next/app/geo/country/route.ts](../../../frontend-next/app/geo/country/route.ts) |
| Middleware | `proxy.ts` runs on every page: per-request CSP nonce, `nb_auth` hint cookie, signed client-IP headers for `/api/*`, a backend lookup (1.5 s timeout) to return real 404s | [frontend-next/proxy.ts](../../../frontend-next/proxy.ts); [frontend-next/lib/publicResourceStatus.ts](../../../frontend-next/lib/publicResourceStatus.ts) |
| API transit | `next.config.ts` rewrites `/api/:path*` to the backend, so **every API call transits the Next host** | [frontend-next/next.config.ts](../../../frontend-next/next.config.ts) |
| Images | Next image optimisation, AVIF/WebP, 30-day TTL, `remotePatterns` allows **any HTTPS host** | [frontend-next/next.config.ts](../../../frontend-next/next.config.ts) |
| Backend | Express **5.3**, Socket.IO 4.8 + `@socket.io/redis-adapter`, raw `pg` 8.23 (no ORM), BullMQ 6 + ioredis, Stripe SDK, `@aws-sdk/client-s3`, `@sentry/node`, `sharp`, `multer` 2.5, `web-push`, `pino`; `engines.node >=22.12` | [backend/package.json](../../../backend/package.json) |
| Container | Multi-stage `node:22-alpine`, non-root, `EXPOSE 10000`, healthcheck `/health`, includes `postgresql-client` for in-container `pg_dump` | [backend/Dockerfile](../../../backend/Dockerfile) |
| Architecture ADRs | App Router (ADR-001), modular monolith (ADR-002), raw SQL (ADR-003), AI provider abstraction (ADR-006), BullMQ with sync fallback (ADR-008), R2 (ADR-009), self-hosted Socket.IO (ADR-010), Postgres only (ADR-011) | [docs/architecture/ADR.md](../../../docs/architecture/ADR.md) |

The nonce-based CSP forced the 52 previously prerendered pages to render per request. The project's own decision record notes they are "no longer served from the CDN cache" ([project-brain/DECISIONS.md](../../../project-brain/DECISIONS.md)). Combined with the `/api` rewrite, this means today's frontend host carries **every page render and every API request**. On a per-invocation platform, that is the single largest avoidable cost and latency factor in a launch spike.

### Data layer

PostgreSQL is the only database, accessed through raw parameterised SQL. The schema has **92 numbered migrations** (run once each with checksums in `migration_ledger`, serialised by `pg_advisory_lock`), about **97 tables**, 228 index statements, `pg_trgm` and `pgcrypto`, and generated `tsvector` search columns on posts, products and user profiles ([backend/db/migrate-all.js](../../../backend/db/migrate-all.js); [backend/db/migrate32.js](../../../backend/db/migrate32.js)). There is no PostGIS (distance is computed from lat/lng in SQL) and no partitioning. The full-text configuration is **`english` only**, although the product ships English and Amharic. Showroom and business search still use `ILIKE '%…%'` ([backend/routes/search.ts](../../../backend/routes/search.ts)). The pool defaults to **`DB_POOL_MAX` = 5**, a 10 s `statement_timeout` and a transaction-mode pooler (port 6543), with a second "Demo" pool selected per request through AsyncLocalStorage ([backend/db/pool.ts](../../../backend/db/pool.ts); [docs/infrastructure/DATABASE_STRATEGY.md](../../../docs/infrastructure/DATABASE_STRATEGY.md)). By query count the hot paths are `routes/messages.ts` (95 query sites), `routes/posts.ts` (53), `routes/products.ts` and `routes/search.ts`.

Any managed Postgres 15+ with `pg_trgm` and `pgcrypto` is compatible. Supabase coupling is limited to Storage, the CA file and the bucket auto-create; the database itself is not coupled. Two things need care: migrations and advisory-lock jobs need a session-mode (direct) connection, and pooler capacity must be sized as instances × pool size.

### Workload shape

| Workload | Current behaviour | Evidence |
|---|---|---|
| Uploads | Multer, 10 MB default, up to 10 files per request; **buffers whole files in Node memory** when cloud storage is set; images, PDF, mp4/webm/mov; magic-byte sniffing skips video; no resize pipeline (TD-009) | [backend/middleware/upload.ts](../../../backend/middleware/upload.ts); [backend/routes/upload.ts](../../../backend/routes/upload.ts) |
| Realtime | Socket.IO on the **same HTTP server** as Express; rooms per user, conversation and business tracking; presence fan-out via Redis follower sets; in-memory `memPresence` fallback; client allows `["websocket","polling"]` | [backend/socket.ts](../../../backend/socket.ts); [backend/routes/messages.ts](../../../backend/routes/messages.ts); [frontend-next/lib/socket.ts](../../../frontend-next/lib/socket.ts) |
| Client polling | Unread counts every 5 min, inbox and chat presence every 60 s | [frontend-next/components/messaging/Inbox.tsx](../../../frontend-next/components/messaging/Inbox.tsx) |
| Queues | BullMQ queues `emails`, `notifications`, `ai`, `webhookDelivery`, `usageRecalc`; workers at **`concurrency: 1`**; synchronous in-request fallback without Redis | [backend/lib/queue.ts](../../../backend/lib/queue.ts) |
| Schedulers | Started in-process on listen: stories cleanup, daily `pg_dump`, weekly digests, subscription lifecycle, direct-order expiry, plus a `SELECT 1` keep-alive every 4 min and a self-ping every 10 min. The same jobs are also called every 15 min by GitHub Actions cron | [backend/index.ts](../../../backend/index.ts); [backend/routes/internalJobs.ts](../../../backend/routes/internalJobs.ts); [.github/workflows/scheduled-jobs.yml](../../../.github/workflows/scheduled-jobs.yml) |
| Payments | Chapa (ETB, incl. telebirr via Chapa) and Stripe (USD subscriptions); raw-body webhooks at `/api/orders/webhook` and `/api/subscriptions/webhook`; `webhook_events` idempotency table | [backend/lib/chapaClient.ts](../../../backend/lib/chapaClient.ts); [backend/index.ts](../../../backend/index.ts) |
| Storage | Supabase Storage preferred, else R2 via S3 API; private documents and receipts via short-lived signed URLs; **a public bucket is auto-created at startup** | [backend/lib/privateFiles.ts](../../../backend/lib/privateFiles.ts); [backend/index.ts](../../../backend/index.ts) |
| Email, push, AI | Resend or SMTP; Web Push (VAPID); switchable OpenAI/Gemini/Anthropic with per-user hourly limits | [backend/utils/mailer.ts](../../../backend/utils/mailer.ts); [backend/lib/webPush.ts](../../../backend/lib/webPush.ts); [backend/lib/ai.ts](../../../backend/lib/ai.ts) |
| Maps | Leaflet with **public `tile.openstreetmap.org` tiles** | [frontend-next/components/map/HomeMapTab.tsx](../../../frontend-next/components/map/HomeMapTab.tsx) |
| Not present | No SMS provider, no search engine beyond Postgres, no analytics SDK | [docs/PRODUCTION_READINESS_SCORECARD.md](../../../docs/PRODUCTION_READINESS_SCORECARD.md) |

Measured performance is limited to a local test on a 4-vCPU sandbox with a tiny dataset: about 3,100 rps on `/health`, 1,100–1,400 rps on product and business lists, and about 850 rps on trending, with p99 between 99 and 279 ms at 200 clients. The test described the server as "a single CPU-bound Node process" ([F-050](../../../note/2026-11-05-international-audit/findings/F-050.json)). Mobile LCP measured **3.2–4.0 s** against a 2.5 s target, with a ~1 MB intro video on every page ([international audit](../../../note/2026-11-05-international-audit/REPORT.md)).

### Current deployment is a demo, not a production system

The frontend is on **Vercel Hobby**, whose terms prohibit commercial use. The backend is a Docker service on **Render free** (Frankfurt, 0.1 CPU, 512 MB, sleeps after 15 min, `autoDeployTrigger: off`). Postgres is free Supabase eu-west-1 according to most documents, but Neon according to the SLO document and the backup scripts. That conflict must be verified before the data migration. Redis is free Upstash (500K commands/day), and the documented cost is **$0/month** ([render.yaml](../../../render.yaml); [docs/infrastructure/CURRENT_STATE.md](../../../docs/infrastructure/CURRENT_STATE.md); [docs/infrastructure/SLO.md](../../../docs/infrastructure/SLO.md)). ADR-016 records why: card-requiring providers were blocked because a card could not be funded from Ethiopia. The ADR itself says "not for production". Deploys run GitHub Actions CI → migrations against the Real and Demo databases → Render deploy hook → `vercel deploy --prebuilt` → health checks ([.github/workflows/deploy.yml](../../../.github/workflows/deploy.yml)).

The existing scaling documents plan for 0.5–25 rps up to 50k MAU and reach AWS ECS/Aurora only "at 1M+ users" ([docs/infrastructure/SCALING_PLAN.md](../../../docs/infrastructure/SCALING_PLAN.md); [docs/infrastructure/CAPACITY_PLANNING.md](../../../docs/infrastructure/CAPACITY_PLANNING.md)). They also set DR at RTO < 30 min with RPO < 24 h, on backups that are lost on every redeploy (TD-022) ([docs/infrastructure/DISASTER_RECOVERY.md](../../../docs/infrastructure/DISASTER_RECOVERY.md)). The blueprint **replaces** these numbers rather than extending them, because they sit orders of magnitude below a million-user launch spike.

## Alternatives considered

**A rewrite** (NestJS, Go, or a serverless re-architecture) was rejected: the risk to auth, payments and validation code is large, and framework overhead is a small share of latency in a DB-bound marketplace (see [05](../05-backend-platform/README.md)). **Lifting the current single process as-is onto bigger hardware** was rejected because the process cannot scale out safely. Rate limits, presence, caches and timers are per process, and Socket.IO rooms are per process unless the adapter is on.

## Configuration baseline: what any platform must provide

The platform must support all of the following:

- Next.js 16 middleware (`proxy.ts`) and RSC/SSR, with a geo-IP country header that replaces `x-vercel-ip-country` if the frontend ever leaves Vercel.
- An L7 load balancer with WebSocket support and a stickiness fallback.
- Separately scalable API, realtime and worker processes from one image. The existing flags `ENABLE_QUEUE_WORKERS`, `ENABLE_QUEUE_PRODUCERS`, `BACKUP_SCHEDULE_ENABLED`, `DIGEST_SCHEDULE_ENABLED`, `BUSINESS_SUBSCRIPTION_SCHEDULE_ENABLED`, `DIRECT_ORDER_EXPIRY_ENABLED` and `ENABLE_SOCKET_REDIS_ADAPTER` already allow role selection.
- Managed Postgres 15+ with `pg_trgm` and `pgcrypto`, a transaction pooler, and a direct endpoint for migrations and advisory locks.
- A Redis-protocol store with no command quota, split into an evicting cache and a non-evicting queue store.
- S3-compatible object storage with signed URLs and a CDN.
- Publicly reachable raw-body webhook endpoints.
- Outbound access to Chapa, Stripe, AI providers and messaging providers.
- Durable backups outside the container.

## What changes from the current empire-x app (P0 before launch unless marked)

| # | Change | Why | Files |
|---|---|---|---|
| 1 | Move the rate-limit store to Valkey (TD-026) and key limits per account/token as well as per IP | In-memory limits break when the service scales out; per-IP limits punish carrier-grade NAT on Ethiopian mobile networks | [backend/index.ts](../../../backend/index.ts) |
| 2 | Move `memPresence`, auth/revocation, tier, feature-flag and cache-key registries to Valkey or keep them with very short TTLs | Per-process state diverges across replicas | [backend/routes/messages.ts](../../../backend/routes/messages.ts); [backend/middleware/auth.ts](../../../backend/middleware/auth.ts); [backend/middleware/tierLimit.ts](../../../backend/middleware/tierLimit.ts); [backend/lib/featureFlags.ts](../../../backend/lib/featureFlags.ts); [backend/middleware/cache.ts](../../../backend/middleware/cache.ts) |
| 3 | Run schedulers only in `worker`, behind a single-leader lock; delete the keep-alive and self-ping timers; retire the GitHub cron | Every replica would otherwise run every job; it is unverified whether in-process ticks share the advisory lock | [backend/index.ts](../../../backend/index.ts); [backend/routes/internalJobs.ts](../../../backend/routes/internalJobs.ts) |
| 4 | Fail closed when Redis/Valkey is unavailable for revocation and rate limiting; verify TLS (`REDIS_TLS_REJECT_UNAUTHORIZED` default on) | Today the app silently degrades to a no-op stub, and JWT revocation has been seen "allowing request" when both checks fail | [backend/lib/redis.ts](../../../backend/lib/redis.ts); [note 2026-11-12](../../../note/2026-11-12-devops-versions-flake.md) |
| 5 | Socket.IO: WebSocket-only transport, adapter always on, dedicated `rt.` hostname | Polling needs sticky sessions; rooms are per process without the adapter | [frontend-next/lib/socket.ts](../../../frontend-next/lib/socket.ts); [backend/socket.ts](../../../backend/socket.ts) |
| 6 | Presigned direct-to-R2 uploads with an asynchronous scan and resize pipeline | 10 × 10 MB per request in Node RAM couples upload concurrency to memory; there is no malware scan and video is not sniffed | [backend/middleware/upload.ts](../../../backend/middleware/upload.ts) |
| 7 | Call `api.nodbusiness.com` directly, with a first-party cookie domain, instead of the `/api` rewrite; recompute `trust proxy` hops and the client-IP source (Cloudflare header) | Halves frontend invocations and removes a hop | [frontend-next/next.config.ts](../../../frontend-next/next.config.ts); [backend/lib/trustedClientIp.ts](../../../backend/lib/trustedClientIp.ts); [frontend-next/lib/clientIpForwarding.ts](../../../frontend-next/lib/clientIpForwarding.ts) |
| 8 | Fix the per-request nonce so public pages can be static or PPR (hash-based CSP or a nonce only on dynamic routes) | Restores CDN caching of anonymous HTML | [frontend-next/proxy.ts](../../../frontend-next/proxy.ts) |
| 9 | Restrict image `remotePatterns` to owned media hosts | Open image-proxy abuse and cost vector | [frontend-next/next.config.ts](../../../frontend-next/next.config.ts) |
| 10 | Remove the runtime public-bucket auto-create; buckets come from Terraform | Infrastructure must not create public storage at runtime | [backend/index.ts](../../../backend/index.ts) |
| 11 | Add `@sentry/nextjs` as a dependency (TD-011) | Frontend error reporting silently no-ops | [frontend-next/lib/sentry.ts](../../../frontend-next/lib/sentry.ts) |
| 12 | Replace container-disk `pg_dump` (TD-022) with Aurora PITR and AWS Backup | Backups are lost on redeploy | [backend/scripts/backup-database.js](../../../backend/scripts/backup-database.js) |
| 13 | Raise BullMQ worker concurrency per queue and scale workers on queue depth | `concurrency: 1` cannot drain launch OTP and email bursts | [backend/lib/queue.ts](../../../backend/lib/queue.ts) |
| 14 | Replace public OSM tiles with MapTiler or self-hosted vector tiles | The OSM tile usage policy forbids heavy production load | [frontend-next/components/map/HomeMapTab.tsx](../../../frontend-next/components/map/HomeMapTab.tsx) |
| 15 (P1) | Amharic-capable search (fix the `english` FTS config, remove `ILIKE`) | Ethiopian users cannot search well today | [backend/db/migrate32.js](../../../backend/db/migrate32.js); [backend/routes/search.ts](../../../backend/routes/search.ts) |
| 16 (P1) | Cut first-load weight (remove the intro video from every page) to meet LCP ≤ 2.5 s | Mobile LCP of 3.2–4.0 s on slow networks | [international audit](../../../note/2026-11-05-international-audit/REPORT.md) |

## Open decisions and risks

The live database host (Supabase vs Neon), the live AI provider (CURRENT_STATE says Gemini 1.5 Flash, the code defaults to OpenAI), and whether Supabase Storage or R2 is the live store **cannot be verified from the repository**. All three must be confirmed in provider consoles before the migration in [19](../19-migration-from-prototype/README.md). No production traffic, row counts, `pg_stat_statements` data or per-connection memory measurements exist, so capacity in [18](../18-capacity-launch-plan/README.md) is modelled, not measured. Several infrastructure documents are stale (CURRENT_STATE says Node 20 and 38 migrations; THREAT_MODEL marks DDoS "Done" through a Cloudflare/Oracle setup that is not deployed). They should be updated when the blueprint is adopted ([docs/architecture/THREAT_MODEL.md](../../../docs/architecture/THREAT_MODEL.md)).

## Cost pointer

The current platform costs $0/month and cannot carry paying users. The engineering effort for the P0 changes above is a people cost, not an infrastructure line item. All infrastructure costs are in [20-infrastructure-budget](../20-infrastructure-budget/README.md).

## Sources

Codebase evidence: [note 01](../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md) (read-only investigation of this repository, 2026-12-01). Reconciled decisions: [00-canonical-decisions](../../../note/2026-12-01-production-infrastructure-research/00-canonical-decisions.md). Related suggestions: [../../recommendation/README.md](../../recommendation/README.md).
