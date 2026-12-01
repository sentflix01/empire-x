# Expect web-push subscriptions and local state to reset on the domain change

| Field | Value |
|---|---|
| ID | REC-19-CAUTION-3 |
| Type | caution |
| Priority | P1 — within 90 days of launch |
| Relates to | [19 Migration from prototype](../../../real/19-migration-from-prototype/README.md) |
| Evidence | [frontend-next/public/sw.js](../../../../frontend-next/public/sw.js); [backend/lib/webPush.ts](../../../../backend/lib/webPush.ts) |
| Status | Proposed |

## Summary

Service workers, push subscriptions and browser storage are bound to the origin. Subscriptions created on `nodbusiness.vercel.app` will not carry over to `nodbusiness.com`.

## Why it matters

Existing users will silently stop receiving push notifications after cut-over.

## Recommended action

1. Prompt returning users to re-enable notifications on the new domain.
2. Expire old-origin subscriptions in `push_subscriptions` after cut-over.
