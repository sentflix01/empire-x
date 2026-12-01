# Do not let Redis failure degrade silently in production (TD-023)

| Field | Value |
|---|---|
| ID | REC-07-CAUTION-2 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [07 Cache, queue and events](../../../real/07-cache-queue-events/README.md) |
| Evidence | [backend/lib/redis.ts](../../../../backend/lib/redis.ts); [TECHNICAL_DEBT.md (TD-023)](../../../../docs/operations/TECHNICAL_DEBT.md); [note/2026-11-12-devops-versions-flake.md](../../../../note/2026-11-12-devops-versions-flake.md) |
| Status | Proposed |

## Summary

When Redis is absent or over quota the client becomes a no-op: JWT revocation, cache, queues and the socket adapter quietly degrade, and queues fall back to synchronous work inside requests.

## Why it matters

During the spike this hides an outage, turns logouts into no-ops and moves slow work into request latency exactly when capacity is tight.

## Recommended action

1. In production, fail health checks and page on Redis loss instead of switching to the stub.
2. Keep the synchronous fallback for development only.
3. Alarm on Valkey memory, evictions and connection errors.
