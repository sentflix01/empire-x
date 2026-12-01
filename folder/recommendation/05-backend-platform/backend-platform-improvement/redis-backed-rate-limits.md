# Move rate limiting to Valkey before scaling out (TD-026)

| Field | Value |
|---|---|
| ID | REC-05-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [05 Backend platform](../../../real/05-backend-platform/README.md) |
| Evidence | [backend/index.ts](../../../../backend/index.ts); [TECHNICAL_DEBT.md (TD-026)](../../../../docs/operations/TECHNICAL_DEBT.md) |
| Status | Proposed |

## Summary

`express-rate-limit` uses an in-memory store per process. With 20+ API tasks every limit is effectively multiplied by the task count.

## Why it matters

Login, OTP and sign-up limits stop working under horizontal scale, which is exactly when credential stuffing and SMS pumping peak.

## Recommended action

1. Use a shared Valkey store for all limiters, with keys per account, phone number and IP/subnet.
2. Fail closed for auth and OTP limiters if the store is down; fail open only for read endpoints.
3. Keep coarse limits at the Cloudflare edge too (see 13).
