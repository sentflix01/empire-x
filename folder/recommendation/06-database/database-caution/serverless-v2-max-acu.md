# Set and test Aurora Serverless v2 min/max ACU before the spike

| Field | Value |
|---|---|
| ID | REC-06-CAUTION-1 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [06 Database](../../../real/06-database/README.md) |
| Evidence | [Research note 03 §1](../../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md); [ClickHouse on Aurora I/O cost](https://clickhouse.com/resources/engineering/aurora-io-costs-flat-pricing-managed-postgres) |
| Status | Proposed |

> Prices are 2026 list or indicative figures from secondary sources: verify before budget approval; enterprise items need a quote.

## Summary

Serverless v2 I/O-Optimized is about $0.156–0.16 per ACU-hour; sources conflict on the minimum (0.5 ACU vs scale-to-zero). The illustrative launch model is ~32 ACU, rising to ~160 ACU at 1M DAU.

## Why it matters

A max set too low throttles sign-ups; too high (up to 256 ACU) lets a bad query burn thousands of dollars. Scale-up is not instant, so the spike must start from a warm floor.

## Recommended action

1. Set the writer minimum high for launch week, then lower it.
2. Choose a maximum from load-test results and alarm at 80% of it.
3. Move to provisioned Graviton instances with Reserved Instances once 60–90 days of steady data exist.
