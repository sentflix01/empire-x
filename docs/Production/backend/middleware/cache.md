# middleware/cache.ts - Redis HTTP Response Cache

## 1. What is this?

**HTTP middleware.** cacheMiddleware(prefix,ttl,{varyByUser,varyByQuery}): GET-only; X-Cache HIT/MISS headers.

## 2. Why does it exist?

cacheMiddleware(prefix,ttl,{varyByUser,varyByQuery}): GET-only; X-Cache HIT/MISS headers. varyByUser keys per-user AND switches Cache-Control to private - closed a real cross-user feed leak found in audit. invalidateCache(prefix) purges known variants after writes. Used by posts list + trending.

## 3. What does it do?

cacheMiddleware(prefix,ttl,{varyByUser,varyByQuery}): GET-only; X-Cache HIT/MISS headers. varyByUser keys per-user AND switches Cache-Control to private - closed a real cross-user feed leak found in audit. invalidateCache(prefix) purges known variants after writes. Used by posts list + trending.

### Invalidation by version (audit NB-082, 2026-12-20)

Every key includes the prefix's version from Redis (`cache:ver:<prefix>`, `'0'` at first): `cache:<prefix>:v<N>…`. `invalidateCache(prefix)` is one `INCR`; the old keys are no longer read and expire by their TTL. Before, invalidation deleted only the keys this process remembered writing (`_liveKeys`), so after a restart or on a second instance a change left stale lists until the TTL ran out.

Each process keeps the version it read for `VERSION_MEMO_MS` (5 s): a cached GET normally costs one Redis command, an invalidation applies on its own instance at once and on the others within 5 s. If the version cannot be read the request skips the cache. Test: `backend/__tests__/cacheVersioning.test.ts`.

## 4. What does it touch?

Inline references only — nothing external.
