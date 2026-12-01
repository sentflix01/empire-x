# Every replica would run the schedulers, keep-alive and self-ping

| Field | Value |
|---|---|
| ID | REC-02-CAUTION-1 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [02 Deployment topology](../../../real/02-deployment-topology/README.md) |
| Evidence | [backend/index.ts](../../../../backend/index.ts); [backend/routes/internalJobs.ts](../../../../backend/routes/internalJobs.ts); [.github/workflows/scheduled-jobs.yml](../../../../.github/workflows/scheduled-jobs.yml); [Research note 01 §4, §7](../../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md) |
| Status | Proposed |

## Summary

On start every process launches stories cleanup, backup, digest, subscription lifecycle and order-expiry timers, plus a `SELECT 1` keep-alive every 4 minutes and a self-ping every 10 minutes. Only the HTTP job route is known to take an advisory lock.

## Why it matters

With N replicas, digests and reminder emails can be sent N times and order expiry can race. Keep-alive and self-ping exist only to fight free-tier sleep and add noise at scale.

## Recommended action

1. Turn the timers off on `api` and `realtime`; run them from one scheduler (EventBridge Scheduler calling the worker, or a single-leader worker).
2. Verify that each job takes the same advisory lock as `/api/internal/jobs/:name` and is idempotent.
3. Remove the keep-alive and self-ping intervals in production.
