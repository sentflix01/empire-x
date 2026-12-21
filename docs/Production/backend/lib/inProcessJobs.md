# backend/lib/inProcessJobs

> Last reviewed: 2026-12-21

## 1. What is this?

**Shared backend library.** Runs the two 15-minute jobs that had no in-process timer: `alert-checks` and `auth-state-cleanup` (audit NB-069).

## 2. Why does it exist?

GitHub runs `scheduled-jobs.yml` best-effort; its 15-minute runs arrived hours apart, so admin alerts and the clean-up of expired sign-in state waited. The other 15-minute jobs already had their own timers.

## 3. What does it do?

`startInProcessJobs(JOBS)` (called from `index.ts` with the job table of `routes/internalJobs.ts`) runs a tick a minute after start and then every 15 minutes. Each job runs through `runExclusive` with its lease, one after another, so the workflow, a second instance or a restart never runs it twice. On in production unless `IN_PROCESS_JOBS=off`; elsewhere only with `IN_PROCESS_JOBS=on`.

## 4. What does it touch?

`job_leases` (through `lib/jobLease.ts`) and whatever the two jobs touch.
