# Design merchant_id as the future shard key now

| Field | Value |
|---|---|
| ID | REC-06-IMPROVEMENT-3 |
| Type | improvement |
| Priority | P1 — within 90 days of launch |
| Relates to | [06 Database](../../../real/06-database/README.md) |
| Evidence | [Research note 03 §1](../../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md); [Notion: sharding Postgres](https://www.notion.com/blog/sharding-postgres-at-notion); [Shopify pods](https://shopify.engineering/a-pods-architecture-to-allow-shopify-to-scale) |
| Status | Proposed |

## Summary

Notion and Shopify both scaled by partitioning on the tenant. The schema has ~97 tables; not all tenant tables carry a merchant key.

## Why it matters

Adding a shard key to billions of rows later is far costlier than adding it now. It also enables per-jurisdiction cells.

## Recommended action

1. Add `merchant_id` to every tenant-owned table and index it; avoid cross-merchant joins in hot paths.
2. Use bigint or UUIDv7 keys for new tables.
3. Plan to split chat/messages from commerce first if the single writer saturates.
