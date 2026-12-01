# Deployment topology: four services, one codebase

## Purpose

This section defines how nodbusiness.com is cut into deployable units: what runs together, what scales separately, and what runs at the edge versus in a region. Sections 03–10 then place each unit on concrete infrastructure.

## Decision

**One monorepo, four independently deployed services, no microservices.** The frontend and backend deploy separately. The backend stays one modular-monolith codebase (ADR-002) built into **one container image** and launched in three roles.

| Service | Runs | Hostname | Scales on | Host |
|---|---|---|---|---|
| `web` | Next.js 16 (SSR/RSC, PPR shells, metadata for share previews) | `nodbusiness.com`, `www` | Requests / function concurrency | Vercel Enterprise ([04](../04-frontend-platform/README.md)) |
| `api` | Express 5 HTTP API, stateless; payment webhooks; presigned upload issuance | `api.nodbusiness.com` | ALB requests per target + CPU | ECS Fargate ([05](../05-backend-platform/README.md)) |
| `realtime` | Socket.IO gateway (chat, typing, presence, order/delivery tracking) | `rt.nodbusiness.com` | Active connections per task | ECS Fargate ([08](../08-realtime/README.md)) |
| `worker` | BullMQ consumers (email, OTP, notifications, AI, webhook delivery, media scan/resize, search indexing, outbox relay), Temporal workers, single-leader schedulers | none (no ingress) | Queue depth / age of oldest job | ECS Fargate ([07](../07-cache-queue-events/README.md)) |

Media is not a service. It is served from `media.nodbusiness.com` by the Cloudflare CDN in front of R2, Images and Stream ([10](../10-storage-media-cdn/README.md)).

## Why

**The four roles have four different scaling signals and four different blast radii.** SSR is CPU-bound and bursty. The API is bound by database latency. Realtime is bound by connection count and memory. Workers are bound by queue depth and third-party rate limits such as SES, WhatsApp, SMS and AI providers. In today's single process ([backend/index.ts](../../../backend/index.ts)), an SSR or upload memory spike, a slow AI call or a burst of digest emails competes with chat sockets and payment webhooks for the same 0.1 CPU. When they are separated, a memory leak in one role cannot drop chat connections or delay a Chapa webhook. Socket.IO's documentation is explicit that multi-node realtime has load-balancing needs (stickiness for polling, an adapter for broadcasts) that a stateless REST API does not have ([Socket.IO, Using multiple nodes](https://socket.io/docs/using-multiple-nodes)).

**A modular monolith, not microservices, is the proven shape at this team size.** Shopify defines a modular monolith as "a system where all of the code powers a single application and there are strictly enforced boundaries between different domains". It chose that shape over microservices because of distributed-system complexity, and it scaled the data tier with isolated pods once one database server was no longer enough ([Shopify Engineering](https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity); [InfoQ](https://www.infoq.com/news/2019/07/shopify-modular-monolith); [Shopify pods](https://shopify.engineering/a-pods-architecture-to-allow-shopify-to-scale)). Mercado Libre's roughly 26,000 microservices and 19,000 deploys a day run on an internal developer platform with a team to match ([Komodor podcast](https://komodor.com/resources/016-kubernetes-for-humans-podcast-with-marcelo-quadros-juliano-martins-mercado-libre/)). For Nodbusiness, splitting orders, payments and inventory across services would turn today's single Postgres transaction into a distributed saga on every checkout. It would lower reliability, not raise it.

**Compute that touches state runs in the region; the edge only caches and filters.** Every `api`, `realtime` and `worker` call reaches Postgres or Valkey. Placing that code at the edge would add a cross-continent round trip per query, which is worst on Ethiopian mobile links at a ~149 ms median RTT ([SpeedOf.me, consumer data](https://speedof.me/internet-speed/ethiopia)). The edge handles TLS, the WAF and bot scoring, the Waiting Room, cached anonymous HTML, images and media. In realtime phase 2, it also terminates WebSockets in Durable Objects, which is safe because messages are persisted through the API ([08](../08-realtime/README.md)).

## Alternatives considered and why rejected

**Runner-up: a single backend process (API + sockets + jobs) with a separate frontend.** It is simpler on day one and is today's shape. It was rejected for a million-user spike because realtime and workers cannot be scaled or protected independently. It is acceptable only for a staged, invite-limited launch. **Microservices** were rejected for the reasons above. **Frontend and backend in one container** was rejected because of mismatched scaling signals and release cadences. **An edge-first backend** (Workers, Lambda@Edge) was rejected because of database distance and because the code depends on full Node (`sharp`, long-lived sockets, timers).

## Configuration baseline

| Concern | Setting |
|---|---|
| Image | One backend image (`backend/Dockerfile`, Node 22 Alpine, ARM64 build), tagged by Git SHA; role chosen by a `SERVICE_ROLE` variable or command override. `ENABLE_QUEUE_WORKERS`, `ENABLE_QUEUE_PRODUCERS` and the `*_SCHEDULE_ENABLED` flags are set per role: workers and schedulers only in `worker`, producers in `api` |
| Domain boundaries | Enforced in code: `identity`, `catalog`, `orders`, `payments`, `messaging`, `showroom`, `media`, `ai`, `notifications`. No cross-domain table writes except through the domain's module; lint rule or dependency-cruiser check in CI |
| Tenant key | `merchant_id` (business id) present on every tenant-owned table, to keep the Shopify/Notion-style shard path open ([06](../06-database/README.md)) |
| Ingress | Cloudflare → ALB (security group allows only Cloudflare ranges; Authenticated Origin Pulls / mTLS). One ALB with host-based rules: `api.` → `api` target group, `rt.` → `realtime` target group |
| Internal calls | `web` server-side fetches go to `api.nodbusiness.com` from functions pinned to the API region (or over private connectivity if the Vercel contract includes it) |
| Health | `/health` (liveness) and a readiness endpoint that checks DB and Valkey; `realtime` readiness also checks the adapter |
| Shutdown | SIGTERM handling: stop accepting work, drain HTTP, ask sockets to reconnect elsewhere, finish in-flight jobs; ALB deregistration delay ≥ the longest request |
| Environments | `prod`, `staging` (prod-shaped, scaled down), per-PR previews for `web`; the current Vercel/Render prototype becomes the demo ([19](../19-migration-from-prototype/README.md)) |

## What changes from the current empire-x app

Today one process runs `initSocket(server)`, BullMQ workers, six timers, the keep-alive and a self-ping ([backend/index.ts](../../../backend/index.ts)). The split requires: role flags wired so that `api` and `realtime` start no timers or workers; single-leader scheduling in `worker`, replacing both the in-process timers and the `*/15` GitHub cron ([.github/workflows/scheduled-jobs.yml](../../../.github/workflows/scheduled-jobs.yml)); removal of the keep-alive and self-ping; a dedicated realtime hostname instead of the shared `NEXT_PUBLIC_API_BASE_URL` ([frontend-next/lib/socket.ts](../../../frontend-next/lib/socket.ts)); and the direct-API change in [04](../04-frontend-platform/README.md). The full P0 list is in [01](../01-current-app-requirements/README.md).

## Open decisions and risks

The topology does not depend on any open decision, but two risks are real. Pod-style sharding later needs `merchant_id` discipline now, and retrofitting it is expensive. Domain boundaries that are not enforced in CI erode quickly. The decision to keep Ethiopian data in-country may later require a jurisdiction "cell" (a second copy of `api` + data near Addis Ababa). The four-service split is what makes that cell possible without a redesign ([14](../14-compliance-data-residency/README.md)).

## Cost pointer

The topology adds no line items of its own. Its cost is the compute in [05](../05-backend-platform/README.md) and [08](../08-realtime/README.md) and the frontend contract in [04](../04-frontend-platform/README.md). See [20-infrastructure-budget](../20-infrastructure-budget/README.md).

## Sources

[Note 02, Q1 and Q7](../../../note/2026-12-01-production-infrastructure-research/02-topology-cloud-compute.md); [note 01 §7](../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md); Shopify, InfoQ, Socket.IO and Mercado Libre sources cited inline (primary engineering blogs; the Mercado Libre figures come from a podcast, secondary). Suggestions: [../../recommendation/README.md](../../recommendation/README.md).
