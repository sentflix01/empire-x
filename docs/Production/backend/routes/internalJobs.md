# backend/routes/internalJobs

<!-- AUTO-STUB  2026-10-16 — curate narrative below -->

## 1. What is this?

**Express API route module.** Newly added module — narrative pending curation.

Size: roughly 76 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Each run takes the job's lease in `job_leases` first (`lib/jobLease.ts`); a job already running answers `409 already_running`. Since audit NB-081 (Dec 2026) the in-process timers take the same lease under the same name, so a job runs on one instance at a time whichever way it starts.


### Endpoints (1)

| Method | Path | Auth | Line |
|---|---|---|---|
| `POST` | `/api/internal/jobs/:name` | public | 55 |

### data-retention (audit NB-089, 2026-12-20)

Daily job (`scheduled-jobs.yml`, daily set): `runDataRetention` in `../lib/dataRetention.md`.

## 4. What does it touch?

**Source:** `backend/routes/internalJobs.ts`

## Since 2026-12-21 (audit NB-344, NB-351)

- New job `pre-migration-backup`: `runScheduledBackup({ minAgeHours: 1 })`, 3-hour lease, called by
  `scripts/pre-migration-backup.sh` from `deploy.yml` before migrations.
- A failure answers `500 { job, status: "failed", reason }`; `jobFailureReason(err)` returns only a short code
  (backup result reason, error code or class, else `unknown`), never the message.
