# Cache, queues and events: Valkey, Temporal and an outbox

## Purpose

This section decides where the platform keeps ephemeral shared state (cache, sessions, revocation, rate limits, socket fan-out), how background jobs run, how multi-step order and payment flows survive failures, and how domain events leave the database without being lost.

## Decision

The decision has five parts:

- **Amazon ElastiCache for Valkey** for cache, sessions and revocation, rate limits and the Socket.IO adapter.
- **A separate, non-evicting Valkey** dedicated to BullMQ.
- **Temporal Cloud** for order and payment sagas.
- **A Postgres transactional outbox** for every domain event.
- **SQS/EventBridge** only where fan-out to AWS-native consumers is needed.

Runners-up: **Inngest** for workflows; **SQS-only** for queues.

## Why

**Valkey keeps the client code and drops the quota and licence questions.** Valkey is the Linux Foundation fork of Redis (BSD-licensed, March 2024), and Valkey 9 added multi-tenant clustering ([The Register](https://www.theregister.com/2025/09/29/valkey_9/)). It speaks the Redis OSS 7.2 protocol, so ioredis, BullMQ and `@socket.io/redis-adapter` should run unchanged (confirm with BullMQ docs in staging). On ElastiCache Serverless it costs about a third less than Redis OSS: **$0.084 vs $0.125 per GB-hour** and **$0.0023 vs $0.0034 per million ECPUs**. Its metered minimum is 100 MB, against 1 GB for Redis OSS ([Upstash, secondary](https://upstash.com/blog/aws-elasticache-pricing-explained-2026-full-cost-breakdown); [Cloudburn](https://cloudburn.io/blog/amazon-elasticache-pricing)). Today's Upstash free tier allows 500K commands a day. When that runs out, the app silently degrades: per-instance rate limiting, disabled JWT revocation, synchronous queues ([docs/operations/TECHNICAL_DEBT.md](../../../docs/operations/TECHNICAL_DEBT.md), TD-023). A provisioned cluster has no command quota.

**Queues and caches must not share a failure domain.** An evicting cache under memory pressure will drop BullMQ job keys and lose work. A non-evicting queue store under memory pressure rejects writes, and that must page someone, not degrade silently. Separating them is the basic durability rule for Redis-backed queues.

**Money flows need durable execution, not best-effort jobs.** An order goes through reserve stock → create payment intent → wait for a webhook or a timeout → confirm or compensate → notify. That is a saga with timers and compensation. Temporal provides durable state, retries, timers and compensation as code. Since about September 2026 it is pay-as-you-go at **$50 per million Actions** for the first 5M, falling to $25/M above 100M, with no base fee. That pricing change comes from a single source; verify it ([Temporal pricing](https://temporal.io/pricing); [whichdevtool](https://whichdevtool.com/tools/temporal-cloud/)). BullMQ remains right for high-volume, idempotent, short jobs.

**The outbox closes the dual-write gap.** Writing the domain event row in the same Postgres transaction as the state change means no event is lost between `COMMIT` and publish. A relay publishes the row and marks it sent; consumers deduplicate by event id. This feeds search indexing ([09](../09-search/README.md)), notifications, outbound business webhooks and later analytics.

## Alternatives considered and why rejected

**Redis 8 (Redis Cloud or self-managed):** open source again under AGPLv3 since May 2025, with vendor-claimed speedups ([The Register](https://www.theregister.com/2025/05/01/redis_returns_to_open_source/)). It is a runner-up for the cache, but Valkey is AWS-native and avoids licence review. **Upstash:** good for the prototype, but command-metered and outside the VPC. **MemoryDB:** durable (a multi-AZ transaction log) and a candidate for the queue store if replication alone is judged insufficient; its price was not retrieved. **Inngest (workflow runner-up):** strong developer experience; no pricing or operability comparison was gathered. **SQS-only (queue runner-up):** durable and quota-free, but it would mean rewriting the BullMQ code and losing its scheduling, priorities and rate limiting. **Kafka/MSK/Confluent:** not justified at launch; revisit for CDC and analytics streaming.

## Configuration baseline

| Store | Purpose | Baseline |
|---|---|---|
| `valkey-cache` | Response cache (`cached()`), sessions, JWT revocation (`revoked:{jti}`, `revoke_before:{user}`), rate-limit counters, follower sets for presence, feature-flag cache, Socket.IO Streams adapter | ElastiCache for Valkey (latest GA major), cluster mode enabled, Multi-AZ, 1 replica per shard, start 3 shards on Graviton memory-optimised nodes sized from load test (or Serverless if pub/sub ECPU cost proves predictable); `maxmemory-policy volatile-lru` with **every key carrying a TTL**; Streams adapter streams capped (`MAXLEN`); TLS in transit with certificate verification; AUTH via IAM or RBAC user; KMS at rest |
| `valkey-queue` | BullMQ queues `emails`, `notifications`, `ai`, `webhookDelivery`, `usageRecalc`, plus new `otp`, `media`, `search-index`, `outbox-relay` | Separate ElastiCache for Valkey replication group, **`maxmemory-policy noeviction`**, Multi-AZ with automatic failover, 1–2 replicas; alarms at 70% memory; cluster-mode key hash tags in queue prefixes (`{bull}`) if cluster mode is used. ElastiCache durability is replication-based (verify current AOF support), so payment-critical state never lives only here |
| BullMQ workers | Job processing in the `worker` service | Concurrency per queue raised from 1 (start: `emails` 50, `otp` 50 with provider rate limiter, `notifications` 50, `webhookDelivery` 20, `media` 4 per vCPU, `ai` 10); exponential backoff with jitter; dead-letter queue per queue; idempotency key per job; queue-depth and oldest-job-age metrics drive autoscaling |
| Schedulers | Stories cleanup, subscription lifecycle, direct-order expiry, digests, auth-state cleanup | BullMQ repeatable jobs (or Temporal schedules), executed once cluster-wide; replace in-process timers and the GitHub `*/15` cron |
| Temporal Cloud | Order/checkout saga, payment confirmation and refund, subscription renewal, merchant payout instructions (once the open payout decision is closed) | Namespace per environment in the region nearest the primary; mTLS client certs or API keys from Secrets Manager; workers run inside `worker`; workflow ids = order id (idempotent start); activity timeouts and retry policies explicit; webhook handlers in `api` *signal* workflows rather than mutating orders directly |
| Outbox | Domain events | `outbox_events(id uuidv7, aggregate_type, aggregate_id, event_type, payload jsonb, created_at, published_at)` written in the business transaction; relay worker polls with `FOR UPDATE SKIP LOCKED` in batches of 500, publishes to BullMQ, SQS or EventBridge, marks published; retention 7 days; consumers dedupe on `id` (the existing `webhook_events` table already follows this idea for inbound webhooks) |
| SQS / EventBridge | Fan-out to AWS-native consumers (R2/S3 events, analytics export, future services) | Standard queues with DLQs; EventBridge bus per environment; only as needed |

## What changes from the current empire-x app

Today Redis is optional. Producers run only when `REDIS_URL`, `ENABLE_QUEUE_PRODUCERS` and production mode are all set; otherwise jobs run synchronously inside the request. Workers run at `concurrency: 1` ([backend/lib/queue.ts](../../../backend/lib/queue.ts)). Redis falls back to a no-op stub when it is absent or over quota, and its TLS verification is off unless `REDIS_TLS_REJECT_UNAUTHORIZED=true` ([backend/lib/redis.ts](../../../backend/lib/redis.ts)).

In production:

- Redis is mandatory, and the synchronous fallback is disabled for launch-critical queues.
- Revocation and rate limiting fail closed.
- TLS verification is on.
- Two connection strings replace one: `REDIS_URL` is split into separate cache and queue variables (names to be added to the env templates; no values in Git).
- Per-process caches move to Valkey ([backend/middleware/cache.ts](../../../backend/middleware/cache.ts), [backend/lib/featureFlags.ts](../../../backend/lib/featureFlags.ts), [backend/middleware/tierLimit.ts](../../../backend/middleware/tierLimit.ts)).
- Order and payment flows in [backend/routes/orders.ts](../../../backend/routes/orders.ts) move behind Temporal workflows.
- An outbox migration is added.

## Open decisions and risks

The payout and escrow workflows wait on OPEN decision 3 ([12](../12-payments-infrastructure/README.md)). Temporal's region list relative to the chosen primary must be checked (OPEN decision 1). Risks: Valkey compatibility with BullMQ and the Streams adapter must be proven in staging. Serverless ECPU billing for pub/sub fan-out can surprise, which is why the cache defaults to node-based. Temporal tier breakpoints beyond the first 5M Actions are assumed, not sourced. SQS, EventBridge, MemoryDB, node-based `cache.r7g` and Inngest prices were not retrieved.

## Cost pointer

Indicative (verify before budget approval). Valkey Serverless model: 20 GB hot × $0.084 × 730 h ≈ **$1,226/month**, plus ECPU of ≈ **$60/month at 10k ops/s** to ≈ **$600/month at 100k ops/s**. Memory dominates. Node-based clusters for the two stores need calculator pricing. Temporal: about 20 Actions per order × 1M orders/month ≈ 20M Actions ≈ **$875/month** under the assumed tiers; commit discounts require a quote. Full budget: [20-infrastructure-budget](../20-infrastructure-budget/README.md).

## Sources

[Note 03 §2–3](../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md); [note 01 §2, §7](../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md). ElastiCache prices are from third-party 2026 guides (one outlier conflicts); the Temporal pay-as-you-go change is single-source; Redis 8 performance claims are vendor claims. Suggestions: [../../recommendation/README.md](../../recommendation/README.md).
