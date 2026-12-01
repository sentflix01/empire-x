# Move scheduled jobs off GitHub Actions cron

| Field | Value |
|---|---|
| ID | REC-16-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [16 CI/CD and IaC](../../../real/16-cicd-iac/README.md) |
| Evidence | [.github/workflows/scheduled-jobs.yml](../../../../.github/workflows/scheduled-jobs.yml); [backend/routes/internalJobs.ts](../../../../backend/routes/internalJobs.ts) |
| Status | Proposed |

## Summary

A GitHub cron calls `/api/internal/jobs/:name` every 15 minutes (subscription lifecycle, order expiry, stories cleanup, auth-state cleanup), first waking the sleeping instance.

## Why it matters

GitHub scheduled workflows can be delayed or skipped and are not part of production monitoring. Order expiry must not depend on CI.

## Recommended action

1. Use EventBridge Scheduler (or Temporal timers) to trigger the worker inside AWS.
2. Monitor each job with heartbeat checks.
3. Delete the wake-up step and the keep-alive workflows.
