# backend/lib/perUserLimit.ts

## 1. What is this?

**Library module.** Express rate limiters counted per signed-in account.

## 2. Why does it exist?

Audit NB-092: posting, commenting, reacting and following had only the global limit (500 requests per 15 minutes per network), so one account could post hundreds of times a minute or notify one person again and again.

## 3. What does it do?

`perUserLimit(action)` returns an `express-rate-limit` middleware keyed `user:<id>`, with a store from `buildRateLimitStore('rl:user:<action>:', 'sensitive')` (shared through Redis when configured, else in memory). Limits per hour (`PER_USER_LIMITS`): posts 30, comments 60, reactions 300, follows 60. Over the limit: `429 { error: 'rate_limited', message }` and `RateLimit-*` headers.

Off under `NODE_ENV=test` unless `PER_USER_LIMITS_IN_TESTS=1`. The numbers are a Proposed decision (DECISIONS.md, 2026-12-20, per-person limits).

## 4. What does it touch?

Used by `backend/routes/posts.ts` and `backend/routes/profiles.ts`. Test: `backend/test/db/auditMediumBatch13.db.test.js`.

**Source:** `backend/lib/perUserLimit.ts`
