# Capture a query baseline before moving the database

| Field | Value |
|---|---|
| ID | REC-06-IMPROVEMENT-2 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [06 Database](../../../real/06-database/README.md) |
| Evidence | [Research note 01 §3](../../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md); [Audit F-050](../../../../note/2026-11-05-international-audit/findings/F-050.json) |
| Status | Proposed |

## Summary

No row counts, table sizes or `pg_stat_statements` data are in the repository; the hot tables are inferred from route code. A local load test showed one oversized query dropping list throughput to 45–58 rps.

## Why it matters

Without a baseline, Aurora sizing is a guess and regressions after migration cannot be proven.

## Recommended action

1. Enable `pg_stat_statements` on the current database and export the top queries by total time.
2. Record table sizes and growth; enable Performance Insights on Aurora from day one.
3. Re-run the same queries on Aurora in staging and compare.
