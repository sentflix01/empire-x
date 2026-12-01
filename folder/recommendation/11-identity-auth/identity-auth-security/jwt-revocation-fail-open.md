# Make token revocation fail closed

| Field | Value |
|---|---|
| ID | REC-11-SECURITY-2 |
| Type | security |
| Priority | P0 — before launch |
| Relates to | [11 Identity and auth](../../../real/11-identity-auth/README.md) |
| Evidence | `empire-x/note/2026-11-12-devops-versions-flake.md`; `empire-x/backend/middleware/auth.ts`; `empire-x/backend/lib/redis.ts` |
| Status | Proposed |

## Summary

A test note observed the JWT revocation check allowing a request when both the Redis and Postgres checks failed.

## Why it matters

Logged-out or banned users keep access exactly when the infrastructure is stressed.

## Recommended action

1. Deny (or require re-authentication) when revocation status cannot be determined for privileged and payment routes.
2. Add a regression test that simulates both stores failing.
