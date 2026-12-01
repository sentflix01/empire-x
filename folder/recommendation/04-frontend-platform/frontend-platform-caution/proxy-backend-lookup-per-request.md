# proxy.ts calls the backend on every public resource page

| Field | Value |
|---|---|
| ID | REC-04-CAUTION-2 |
| Type | caution |
| Priority | P1 — within 90 days of launch |
| Relates to | [04 Frontend platform](../../../real/04-frontend-platform/README.md) |
| Evidence | [frontend-next/proxy.ts](../../../../frontend-next/proxy.ts); [frontend-next/lib/publicResourceStatus.ts](../../../../frontend-next/lib/publicResourceStatus.ts) |
| Status | Proposed |

## Summary

For public showroom, profile and product pages, the middleware calls the backend (`checkPublicResource`, 1.5 s timeout, no-store) to return a real 404.

## Why it matters

During a spike each anonymous page view becomes an extra uncached API call before rendering, and a slow API adds up to 1.5 s to every such page.

## Recommended action

1. Move the existence check into the cached page render (`notFound()` with tag revalidation on delete).
2. If it must stay in middleware, cache the status at the edge for a short TTL and fail open to the page.
3. Watch the call volume in APM during load tests.
