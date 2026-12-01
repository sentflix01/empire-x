# Put BullMQ on its own non-evicting Valkey cluster

| Field | Value |
|---|---|
| ID | REC-07-CAUTION-1 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [07 Cache, queue and events](../../../real/07-cache-queue-events/README.md) |
| Evidence | [backend/lib/queue.ts](../../../../backend/lib/queue.ts); [docker-compose.yml](../../../../docker-compose.yml); [Research note 03 §2, §3](../../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md) |
| Status | Proposed |

## Summary

Locally Redis runs with `allkeys-lru`, and today one Redis holds cache, revocation, queues and the socket adapter.

## Why it matters

Under memory pressure an evicting cache silently deletes queued jobs: emails, webhooks, payment follow-ups. Pub/sub fan-out bursts also compete with queue latency.

## Recommended action

1. Cluster A (cache, sessions, rate limits): evictable.
2. Cluster B (BullMQ): `noeviction`, Multi-AZ replicas, persistence on.
3. Socket adapter on cluster A or a third cluster, sized by fan-out tests.
4. Keep payment-critical state in Postgres or Temporal, never only in a queue.
