# backend/lib/rateLimitStore.ts

## 1. What is this?

**Library module.** The store that lets rate limiters share their counts through Redis.

### Every limiter shares its counts (audit NB-085, 2026-12-20)

All route limiters (`businessReviews`, `businesses`, `directOrders` ×3, `giftCards`, `messages` ×6, `orders`, `products`, `showrooms`, `telegram` ×2, `tracking`, `wallet`, plus `verification`, `ai` and `lib/perUserLimit.ts`) pass `store: buildRateLimitStore('rl:<file>:<name>:', 'sensitive')`. Without Redis they count in memory as before. `backend/__tests__/rateLimitStores.test.ts` fails when a `rateLimit({…})` has no `store`. Admins see `rate_limit_counts` on `/health`.

**Source:** `backend/lib/rateLimitStore.ts`
