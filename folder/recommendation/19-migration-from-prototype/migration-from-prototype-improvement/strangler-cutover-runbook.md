# Write and rehearse a cut-over runbook for the data migration

| Field | Value |
|---|---|
| ID | REC-19-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [19 Migration from prototype](../../../real/19-migration-from-prototype/README.md) |
| Evidence | [backend/db/migrate-all.js](../../../../backend/db/migrate-all.js); [docs/infrastructure/DATABASE_STRATEGY.md](../../../../docs/infrastructure/DATABASE_STRATEGY.md); [Research note 00 row 19](../../../../note/2026-12-01-production-infrastructure-research/00-canonical-decisions.md) |
| Status | Proposed |

## Summary

The plan moves code into the new infrastructure strangler-style and migrates data from the current Postgres to Aurora.

## Why it matters

A failed cut-over without a rollback path can lose orders and sessions.

## Recommended action

1. Use logical replication (or dump/restore in a short window) into Aurora; verify row counts and checksums per table.
2. Rehearse twice in staging; define go/no-go criteria and a rollback.
3. Run the Demo database separately as the prototype/staging deployment.
