# Keep the Demo database on separate infrastructure in production

| Field | Value |
|---|---|
| ID | REC-06-SECURITY-1 |
| Type | security |
| Priority | P1 — within 90 days of launch |
| Relates to | [06 Database](../../../real/06-database/README.md) |
| Evidence | [backend/db/pool.ts](../../../../backend/db/pool.ts); [project-brain/DECISIONS.md](../../../../project-brain/DECISIONS.md) |
| Status | Proposed |

## Summary

The backend serves Real and Demo databases side by side in one process, choosing a pool per request, and refuses to start if the isolation check fails.

## Why it matters

In production a routing bug could write demo actions into real data or expose real data on the demo, and the demo shares blast radius with paying users.

## Recommended action

1. Run the demo as the prototype/staging deployment in a non-prod account (see 19).
2. Remove Demo pool settings from production task definitions.
