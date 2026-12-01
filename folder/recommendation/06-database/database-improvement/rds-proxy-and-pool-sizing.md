# Size connection pooling for many tasks, with a session path for locks

| Field | Value |
|---|---|
| ID | REC-06-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [06 Database](../../../real/06-database/README.md) |
| Evidence | [backend/db/pool.ts](../../../../backend/db/pool.ts); [backend/db/migrate-all.js](../../../../backend/db/migrate-all.js); [docs/infrastructure/DATABASE_STRATEGY.md](../../../../docs/infrastructure/DATABASE_STRATEGY.md) |
| Status | Proposed |

## Summary

The app uses a pool of 5 per process through a transaction-mode pooler. The migration runner and internal jobs use advisory locks, which need a session connection.

## Why it matters

50+ tasks × pool size can exhaust Aurora connections at scale-out, and session features through a transaction pooler fail in odd ways.

## Recommended action

1. Put RDS Proxy in front of the writer and readers; compute tasks × pool against `max_connections`.
2. Give migrations and lock-taking jobs a separate direct connection string.
3. Route read-heavy endpoints (feed, search fallback, trending) to readers.
