# backend/lib/jobLease

## 1. What is this?

**Shared backend library.** The lease that lets a scheduled job run on one backend instance at a time.

## 2. Why does it exist?

Each instance started its own timers (stories cleanup, order expiry, reminders, business deletions, backups, digests, subscription lifecycle), and the scheduled-jobs workflow starts the same jobs through `POST /internal/jobs/:name`. With two instances, or a restart during a run, a job could run twice at once (audit NB-081, Dec 2026).

## 3. What does it do?

- `acquireJobLease(name, holder, seconds)`: takes the `job_leases` row (migrate95) when no unexpired lease exists; else says how long the current run has been going.
- `releaseJobLease(name, holder, status, ms)`: ends the lease, if still held, and records the outcome.
- `runExclusive(name, leaseSeconds, fn)`: for timers; runs `fn` only when this instance takes the lease, answers `done`, `skipped` or `failed`, and never throws. A lease that cannot be taken (database down) skips the run.

Timers and the internal jobs route use the same job names (`stories-cleanup`, `direct-order-expiry`, `appointment-reminders`, `business-deletions`, `database-backup`, `showroom-digests`, `subscription-lifecycle`).

## 4. What does it touch?

**Source:** `backend/lib/jobLease.ts`. Table `job_leases`. Used by `routes/internalJobs.ts`, `db/cleanupStories.ts`, `lib/directOrderExpiry.ts`, `lib/businessDeletion.ts`, `scripts/backup-database.js`, `scripts/showroom-digests.js`, `scripts/business-subscription-lifecycle.js`. Tests: `backend/test/db/auditMediumBatch9.db.test.js`.
