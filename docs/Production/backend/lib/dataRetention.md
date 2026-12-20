# backend/lib/dataRetention.ts

## 1. What is this?

**Library module.** The daily `data-retention` job.

## 2. Why does it exist?

Audits NB-089 and NB-218: the accepted retention schedule (`docs/legal/PRIVACY_POLICY.md` §9) keeps audit logs and internal events for 1 year and error reports for up to 90 days, but nothing deleted them.

## 3. What does it do?

`runDataRetention()` deletes, a batch of 5,000 rows at a time (at most 20 batches per table per run):

| Table | Deleted when | Constant |
|---|---|---|
| `audit_logs` | `created_at` older than 365 days, unless the actor is under an active evidence hold (`target_type = 'user'`) | `AUDIT_LOG_RETENTION_DAYS` |
| `telemetry_events` | `created_at` older than 365 days | `TELEMETRY_RETENTION_DAYS` |
| `error_events` | `last_seen_at` older than 90 days | `ERROR_EVENT_RETENTION_DAYS` |
| `webhook_events` | `processed_at` older than 90 days (payment-event ids for duplicate checks only) | `WEBHOOK_EVENT_RETENTION_DAYS` |

A missing table is skipped. A run that deleted anything writes a `data_retention.purge` audit entry with the counts.

## 4. What does it touch?

Registered in `backend/routes/internalJobs.ts` (`data-retention`) and run daily by `.github/workflows/scheduled-jobs.yml`. Test: `backend/test/db/auditMediumBatch13.db.test.js`.

**Source:** `backend/lib/dataRetention.ts`
