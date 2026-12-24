# backend/lib/alerts

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**Shared backend library.** Newly added module — narrative pending curation.

Size: roughly 69 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~69

## 4. What does it touch?

**Source:** `backend/lib/alerts.ts`

**Since 2026-12-20 (audit NB-304):** `errorsLastHour(pool)` sums `error_counts_minute` for the last 60 minutes (every occurrence counts) and deletes minutes older than 7 days; before migrate123 it falls back to counting fingerprints seen in the hour.

## Since 2026-12-21 (audit NB-351)

`jobs_failed` (SEV3): jobs whose latest run in `job_leases` failed in the last 25 hours (`failedJobs` input).
