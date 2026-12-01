# Remove in-memory presence, caches and maps that break across replicas

| Field | Value |
|---|---|
| ID | REC-05-IMPROVEMENT-2 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [05 Backend platform](../../../real/05-backend-platform/README.md) |
| Evidence | `empire-x/backend/routes/messages.ts`; `empire-x/backend/middleware/auth.ts`; `empire-x/backend/lib/chapaClient.ts`; [Research note 01 §7](../../../research-notes/01-current-app-requirements.md) |
| Status | Proposed |

## Summary

Per-process state includes `memPresence`, auth/revocation caches, tier and feature-flag caches, the cache-key registry and the Chapa sandbox map.

## Why it matters

Behind a load balancer, users see different presence, stale tiers or revocation depending on which task answers.

## Recommended action

1. Move presence to Valkey only; delete the `memPresence` fallback in production.
2. Keep local caches only with short TTLs and a Valkey pub/sub invalidation channel.
3. Add a test that runs two API instances against one Valkey and checks consistency.
