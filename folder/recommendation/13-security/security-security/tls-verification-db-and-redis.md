# Turn on certificate verification for Redis and the database

| Field | Value |
|---|---|
| ID | REC-13-SECURITY-2 |
| Type | security |
| Priority | P0 — before launch |
| Relates to | [13 Security](../../../real/13-security/README.md) |
| Evidence | [backend/lib/redis.ts](../../../../backend/lib/redis.ts); [docs/architecture/THREAT_MODEL.md](../../../../docs/architecture/THREAT_MODEL.md) |
| Status | Proposed |

## Summary

Redis TLS certificate verification is off unless `REDIS_TLS_REJECT_UNAUTHORIZED=true`. The threat model also lists disabled DB TLS verification as High.

## Why it matters

Encryption without verification does not stop a man-in-the-middle.

## Recommended action

1. Default to verify on; use the ElastiCache and RDS CA bundles in the image.
2. Use `verify-full` for Postgres connections.
3. Fail start-up in production if verification is disabled.
