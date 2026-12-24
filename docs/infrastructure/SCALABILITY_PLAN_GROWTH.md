# Nodbusiness — Scalability Architecture

> How the system handles growth from 100 to 10 million users.
> **Last updated:** 2026-12-05
> **Status:** Stage 1 describes production today; later stages are plans.
> **Stack:** Render (backend) · Vercel (frontend) · Supabase (database + Storage) · optional Upstash Redis · Cloudflare R2 only as an optional fallback/backup
>
> **Note:** This plan was originally written for Oracle Cloud + Coolify. The current compute stack is Render + Vercel. References to Oracle VM, Coolify, and Hetzner describe migration paths for later scale stages — not the current setup.

---

## Current Architecture (0–10K users)

```text
[User Browser / PWA]
        │
        ▼
[Vercel edge (frontend) / Render (API) — no Cloudflare in front today]
        │
   ┌────┴────┐
   │         │
   ▼         ▼
[Vercel  ] [Render — backend Node.js service]
[Next.js  ]         │
[Static   ]   [Express + Socket.IO + BullMQ]
[SPA      ]         │
                    ▼
         [Node.js + Express + Socket.IO]
         [BullMQ workers (in-process)  ]
         [Port 10000                   ]
                    │
          ┌─────────┼─────────┐
          │         │         │
          ▼         ▼         ▼
   [Supabase   ] [Upstash ] [Supabase Storage]
   [PostgreSQL ] [Redis   ] [File uploads    ]
   [Free tier  ] [optional] [1 GB free       ]
```

**What works at this scale:**
- Render handles ~500–2,000 DAU comfortably on free/starter tier
- Render provides zero-downtime deploys with health checks
- Vercel's edge network serves static assets (nearest PoPs to Ethiopia are outside the country; measure before quoting latency)
- Supabase free tier is sufficient for months at low user counts
- Upstash Redis (when `REDIS_URL` is set) activates BullMQ, shared counts for the sensitive auth rate limiters, caching and the Socket.IO adapter

**Bottlenecks to watch:**
- Single Render instance — no horizontal scaling yet
- Supabase Storage free tier (1 GB) fills with product and post images
- Supabase 500 MB storage limit approaches at ~10K MAU
- Upstash 500K commands/month approached at ~300–500 DAU sustained

---

## Scale Plan: 10K–100K Users

### Step 1: Activate R2 Storage (Immediate — required before launch)

```bash
# Add to Render environment variables:
R2_ACCOUNT_ID=your_id
R2_ACCESS_KEY_ID=your_key
R2_SECRET_ACCESS_KEY=your_secret
R2_BUCKET_NAME=nodbusiness-uploads
R2_PUBLIC_URL=https://pub-xxx.r2.dev
```

`@aws-sdk/client-s3` is already installed. The upload middleware uses Supabase Storage first
and R2 only when Supabase Storage is not configured, then local disk.

**Result (only if R2 becomes the primary store):** zero-egress image serving from Cloudflare's CDN.
Today uploads already persist across deploys because they go to Supabase Storage.

### Step 2: Activate Upstash Redis (Immediate — required before launch)

```bash
# Add to Render environment variables:
REDIS_URL=rediss://default:token@host.upstash.io:6380
```

Redis is already integrated in `lib/redis.ts`. Adding `REDIS_URL` activates:
- BullMQ queues (email, notifications, webhook delivery, AI jobs, usage recalc)
- Shared counts for the sensitive auth rate limiters (`RATE_LIMIT_STORE`, default `auth`; `all` also shares the global limiter)
- Feed cache (5 min TTL)
- Trending cache (5 min TTL)
- ~~Feature flag Redis overrides~~ (moved to the database `app_settings` on 2026-12-20, audit NB-310)
- Chat presence tracking

**Result:** 60–80% reduction in DB queries for read-heavy endpoints. API response times drop significantly as email/push jobs move off the request path.

### Step 3: Add Second VM for Horizontal Scaling (Month 4–8)

**Trigger:** Render instance CPU > 60% sustained for 30 minutes on the largest sensible plan

```bash
# Provision Hetzner CAX21 (€8/month — 4 vCPU ARM, 8 GB RAM) for scale beyond Render
# Deploy backend to Hetzner (same GitHub repo, same env vars)
```

**Required with multiple instances — Socket.IO Redis adapter:** already live code in
`backend/socket.ts` (`@socket.io/redis-adapter` + `ioredis`). It attaches automatically when
`REDIS_URL` is set on every instance; nothing to add. Also set `RATE_LIMIT_STORE=all`.

**Add Cloudflare Load Balancer ($5/month):**
- Render (primary)
- Hetzner Falkenstein (secondary)
- Health check: `GET /health` every 30 seconds

**Result:** API throughput doubles. Socket.IO rooms work correctly across all instances. Automatic failover if one VM goes down.

---

## Scale Plan: 100K–1M Users

### Database Scaling

```ts
Supabase read replicas (Pro/Scale feature):
  Primary (writes):        INSERT/UPDATE/DELETE
  Replica 1 (reads):       feed, products, profiles
  Replica 2 (reads):       search, analytics

// backend/db/pool.ts — route appropriately:
const readPool = new Pool({ connectionString: process.env.DATABASE_READ_URL });
const writePool = new Pool({ connectionString: process.env.DATABASE_URL });
```

### Horizontal Backend Scaling

```text
3–5 instances across Render + Hetzner (multiple locations; an Africa-region
host is still to be chosen — the Oracle Johannesburg plan was never built)

Geographic load balancer (for example Cloudflare, not in place today):
  Africa traffic    → Africa-region instance (to be chosen)
  Europe traffic    → Hetzner Finland/Germany
  Default           → Render (Frankfurt)

All instances share:
  - Upstash Redis (queues, cache, pub/sub)
  - Supabase (all DB writes go to primary, reads to replica)
  - One object store (Supabase Storage today; R2 if media moves there)
```

### CDN Strategy

| Asset type | CDN | Config |
|---|---|---|
| Static JS/CSS | Vercel edge (automatic) | Already live |
| User uploads (images) | Supabase Storage CDN | Already live; R2 + Cloudflare CDN is an option at scale |
| API responses (read) | A CDN in front of the API (none today) | Add `Cache-Control` headers to read endpoints first |
| Video (future) | Cloudflare Stream | When video posts feature flag enabled |

---

## Scale Plan: 1M–10M Users

### Microservices Migration (When Needed)

Current monolith is correct until ~500K users. At that point, extract high-load services:

```text
nodbusiness-monolith (today)
├── feed-service (high read volume — extract first)
├── notification-service (high write volume, fan-out)
├── search-service (CPU-intensive — would move to Meilisearch; not integrated today)
├── payment-service (critical path, isolated)
└── chat-service (stateful, WebSocket-heavy)
```

**Rule:** Never extract a service until it is causing measurable, specific problems. Premature microservices = premature complexity.

### Search at Scale

PostgreSQL `ILIKE` doesn't scale past ~1M rows in a high-traffic environment. Switch to Meilisearch (self-hosted on a Hetzner VM at this scale):

```text
Meilisearch advantages:
- Self-hosted on existing Hetzner VM — $0 extra cost
- Indexes: products, users, showrooms, tasks, posts
- BullMQ sync job after every write (to be built; there is no Meilisearch code today)
- Response time: < 50ms vs 500ms+ PostgreSQL ILIKE at scale
```

### Infrastructure at 1M+ Users

```text
Migrate from Render + Hetzner to AWS/GCP:
  - AWS ECS Fargate (auto-scaling containers)
  - AWS RDS Aurora PostgreSQL (multi-AZ, global replicas)
  - AWS ElastiCache Redis (Cluster mode)
  - Cloudflare Enterprise (WAF, custom SLA, 24/7 support)
  - ClickHouse (analytics database)
  - Full-time SRE team: 5–10 engineers
```

---

## Performance Benchmarks

| Metric | Target (Now) | Target (10K users) | Target (100K users) |
|---|---|---|---|
| API p50 response time | < 200ms | < 150ms | < 100ms |
| API p99 response time | < 1,000ms | < 500ms | < 300ms |
| Feed load time | < 1s | < 800ms | < 500ms |
| WebSocket connection time | < 300ms | < 200ms | < 150ms |
| Image upload time | < 3s | < 2s | < 1s |
| Search results | < 500ms | < 300ms | < 100ms (Meilisearch) |

**Target latency for Ethiopia specifically:**
- Static assets (Vercel edge): target < 50ms — not yet measured from Ethiopia
- API calls (Render, Frankfurt): target < 200ms — not yet measured from Ethiopia
- WebSocket connect: < 200ms

---

## Load Testing Plan

```bash
# k6 load tests before each major milestone
k6 run --vus 100 --duration 5m scripts/load-test-feed.js
k6 run --vus 50 --duration 2m scripts/load-test-checkout.js
k6 run --vus 200 --duration 10m scripts/load-test-messages.js

# Thresholds:
# - Error rate < 0.5%
# - p95 response < 500ms
# - No DB connection pool exhaustion
# - Socket.IO maintains connections under load
```

---

## Disaster Recovery at Scale

| Scenario | RTO | RPO | Solution |
|---|---|---|---|
| Single container crash (Render restart) | < 2 min | 0 | Render restarts on failed `/health` checks |
| Render region outage | < 30 min (plan) | 0 | Deploy the Docker image to another host (for example Hetzner) and repoint `NEXT_PUBLIC_API_BASE_URL` / DNS |
| Supabase outage | < 30 min | 0 (cache covers reads) | Wait for Supabase + cached data fallback |
| Full data corruption | < 4 hours | < 24 hours | Restore from daily pg_dump on R2 |
| Accidental large deletion | < 2 hours | < 6 hours | Supabase PITR (7-day window on free) |
