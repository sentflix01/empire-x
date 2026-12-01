# Prove RTO with a full restore drill before launch

| Field | Value |
|---|---|
| ID | REC-17-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [17 Backup and DR](../../../real/17-backup-dr/README.md) |
| Evidence | [AWS: Aurora Global Database DR](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database-disaster-recovery.html); [Research note 06 §3](../../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md) |
| Status | Proposed |

## Summary

Target RPO ≤ 5 min and RTO ≤ 1 h. An untested backup does not count.

## Why it matters

Restore time depends on data size and region pair; cross-region snapshot copies can take hours.

## Recommended action

1. Restore a production-size snapshot into staging and time it; fail over the Global Database in a game day.
2. Record results in `docs/operations/BACKUPS.md`; repeat quarterly.
3. Check DR-region choice against residency constraints (see 14).
