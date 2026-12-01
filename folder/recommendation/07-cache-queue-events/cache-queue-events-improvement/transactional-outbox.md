# Add a Postgres transactional outbox for domain events

| Field | Value |
|---|---|
| ID | REC-07-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P1 — within 90 days of launch |
| Relates to | [07 Cache, queue and events](../../../real/07-cache-queue-events/README.md) |
| Evidence | [Research note 03 §3](../../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md); [backend/lib/queue.ts](../../../../backend/lib/queue.ts) |
| Status | Proposed |

## Summary

Write an event row in the same transaction as the state change; a worker relays it to BullMQ, webhooks and the search index, and marks it sent.

## Why it matters

Today a crash between the DB commit and the queue push loses the side effect (email, merchant webhook, index update) or duplicates it.

## Recommended action

1. Create an `outbox` table with event id, type, payload, created_at, sent_at.
2. Make consumers idempotent on event id.
3. Use the same stream to feed Typesense and analytics later.
