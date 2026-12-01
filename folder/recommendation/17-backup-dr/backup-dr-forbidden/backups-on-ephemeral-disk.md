# Never rely on pg_dump backups written to container disk (TD-022)

| Field | Value |
|---|---|
| ID | REC-17-FORBIDDEN-1 |
| Type | forbidden |
| Priority | P0 — before launch |
| Relates to | [17 Backup and DR](../../../real/17-backup-dr/README.md) |
| Evidence | [backend/scripts/backup-database.js](../../../../backend/scripts/backup-database.js); [TECHNICAL_DEBT.md (TD-022)](../../../../docs/operations/TECHNICAL_DEBT.md) |
| Status | Proposed |

## Summary

The daily `pg_dump` writes to `/app/backups/` in the container, which TD-022 says is lost on every redeploy.

## Why it matters

These are not backups. Until the migration, the prototype database is effectively unprotected beyond the provider's own features.

## Recommended action

1. Now: verify the current provider's PITR/backups and copy a dump to durable object storage.
2. Production: Aurora PITR plus AWS Backup cross-region copies and Global Database; remove the in-container backup schedule.
