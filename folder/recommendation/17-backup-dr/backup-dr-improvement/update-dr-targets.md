# Update the DR document from RPO < 24 h to the launch targets

| Field | Value |
|---|---|
| ID | REC-17-IMPROVEMENT-2 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [17 Backup and DR](../../../real/17-backup-dr/README.md) |
| Evidence | [docs/infrastructure/DISASTER_RECOVERY.md](../../../../docs/infrastructure/DISASTER_RECOVERY.md); [Research note 00 row 17](../../../../note/2026-12-01-production-infrastructure-research/00-canonical-decisions.md) |
| Status | Proposed |

## Summary

The DR doc states RTO < 30 min and RPO < 24 h, relying on provider durability.

## Why it matters

A 24-hour RPO is not acceptable for orders and payments, and the 30-minute RTO is untested.

## Recommended action

1. Set tiered targets: Tier 0 (orders, payments, users) RPO ≤ 5 min; Tier 1 (chat, media metadata) daily.
2. Treat Valkey as rebuildable; replicate or version media buckets.
