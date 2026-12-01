# Ship web, api, realtime and worker as separately scaled services

| Field | Value |
|---|---|
| ID | REC-02-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [02 Deployment topology](../../../real/02-deployment-topology/README.md) |
| Evidence | [backend/index.ts](../../../../backend/index.ts); [backend/lib/queue.ts](../../../../backend/lib/queue.ts); [Research note 02 Q1](../../../../note/2026-12-01-production-infrastructure-research/02-topology-cloud-compute.md); [Research note 01 §7](../../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md) |
| Status | Proposed |

## Summary

Today one Express process serves HTTP, terminates Socket.IO, runs BullMQ workers (concurrency 1) and six timers. The blueprint runs the same codebase as four ECS services: `web`, `api`, `realtime`, `worker`.

## Why it matters

They scale on different signals (CPU, DB latency, socket count, queue depth) and fail differently. A memory leak in a media job must not drop chat connections or payment webhooks.

## Recommended action

1. Use the existing switches (`ENABLE_QUEUE_WORKERS`, `BACKUP_SCHEDULE_ENABLED`, `DIGEST_SCHEDULE_ENABLED`, `BUSINESS_SUBSCRIPTION_SCHEDULE_ENABLED`, `DIRECT_ORDER_EXPIRY_ENABLED`) to give each service one role.
2. Run Socket.IO on its own service and hostname (`rt.nodbusiness.com`).
3. Raise worker concurrency per queue after load testing; keep AI and media queues on separate workers.
4. Keep one modular-monolith codebase: no microservices.
