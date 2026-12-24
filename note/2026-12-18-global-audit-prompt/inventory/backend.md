# Backend inventory — `/workspace/empire-x/backend/` (read-only, 2026-12-18)

Scope: factual inventory for a later audit prompt. No findings were verified at runtime. Nothing was modified, run, built or installed. Only file reads and a local parse script (scratchpad) were used. No secret values were printed.

Package: `nodbusiness-server` 1.0.0, CommonJS, Node `>=22.12`. Runtime in prod: `node dist/index.js` (Dockerfile, node:22-alpine, non-root uid 1001, port 10000, HEALTHCHECK `wget /health`). Render: `plan: free`, `healthCheckPath: /livez`, `autoDeployTrigger: 'off'` (deploy via GitHub Actions `deploy.yml`) — `render.yaml:34,41,43`.

Key deps (package.json): express 5.3.0, pg 8.23.1, jsonwebtoken 9.0.3, bcryptjs 3.0.3 (cost 12), helmet 8.3.0, cors 2.8.6, express-rate-limit ^8.7.5, cookie-parser ^1.4.7, compression ^1.8.2, multer 2.5.0, sharp ^0.35.5, socket.io ^4.8.4 + @socket.io/redis-adapter ^8.3.0, ioredis ^6, bullmq ^6.7.8, stripe 23.2.0, @aws-sdk/client-s3 (R2), nodemailer 10.6.1, web-push ^4, google-auth-library 11.3.4, @sentry/node ^11.15, pino ^10.4 + pino-pretty, dotenv 18.0.10, uuid 11.1.1, node-fetch ^3. Dev: typescript 6.0.3, jest 30.5.2 + ts-jest ^29.4.15 (major mismatch jest 30 / ts-jest 29), supertest, fast-check (property tests), faker, axios, tsx. `overrides` pin brace-expansion, engine.io, js-yaml, nanoid, ws, glob, minimatch etc. **No schema-validation library** (no zod/joi/ajv/yup/express-validator).

Scripts: dev/start (`tsx`), build (`tsc`), test (`node test/e2e.test.js`), test:unit (jest), test:db (jest.db.config.js, real Postgres), typecheck, migrate / migrate:status, migrate:demo, seed:* (7), clean, backup, backup:verify, docs:api, keploy record/test.

tsconfig: ES2022/commonjs, `strict: true`, noImplicitReturns, `allowJs: false` → all `db/migrate*.js`, `scripts/**`, `lib/builderSectionRequirements.js`, seeds are **not type-checked**; `test/` and `*.test.ts` excluded.

---

## 1. Directory tree (files per folder, excluding node_modules)

```
backend/                 11  index.ts (561 L), socket.ts (550 L), package.json, package-lock.json, tsconfig.json,
                             jest.db.config.js, keploy.yml, Dockerfile, .dockerignore, .env.example, .env.production.example
├── routes/              65  Express routers (.ts), 471 endpoints
├── middleware/          14  auth, cache, upload, demoEnvironment, tierLimit, realMode, requestId, httpLogger,
│                            responseTime, apiVersion, defaultBody, textLimits, featureFlag, platformCollectionRetired
├── lib/                 94  93 .ts + builderSectionRequirements.js (domain logic, integrations, infra helpers)
├── services/             5  credentialEncryption, orderInventory, proxyGateway, rateLimiter, ssrfValidator
├── utils/                2  crud.ts, mailer.ts
├── db/                 140  pool.ts, poolJsShim.cjs, migrate-all.js (runner), 113 migration files, 10 seed*.js,
│                            cleanup/check/create-admin/fix-dev-accounts/remove-faker-data, operationSafety.js,
│                            orderStatuses.js, templateData.js, demo-fixtures.cjs, cleanupStories.ts
├── scripts/             13  backup-database, backup-storage, verify-backup, verify-db, business-subscription-lifecycle,
│                            showroom-digests, generate-api-docs, reset-admin, setup-supabase, migrate-chat-photos,
│                            migrate-verification-documents, check-dist-requires.cjs, audit-ignore-list.cjs
├── __tests__/           90  jest unit tests (.ts mostly)
├── test/                41  jest/legacy tests (8 property-based *.pbt.test.js); 5 excluded legacy runners
│   ├── integration/     24  supertest + mocked pool
│   ├── db/              97  94 *.db.test.js + environment.js, setup.js, helpers.js (real Postgres)
│   └── helpers/          2  mockPool.js, setupTests.js
├── certs/                1  prod-ca-2021.crt (Supabase CA, public cert)
├── data/                 2  common-passwords.txt (+ NOTICE)
└── uploads/              1  .gitkeep (local-disk upload target in dev)
```
Largest files: routes/directOrders.ts 2544, routes/auth.ts 1684, routes/messages.ts 1484, routes/orders.ts 771, lib/moderation.ts 748, routes/products.ts 735, routes/posts.ts 584, lib/appeals.ts 567, index.ts 561, socket.ts 550, routes/businessAppointments.ts 540.

---

## 2. Endpoint table (exhaustive, 471 handlers in 65 route files)

Method: parsed from every `router.<verb>(` in `routes/*.ts`; mount paths from `index.ts:346-417`. **Auth** is the route-declared middleware (`requireAuth`=user, `requireAdmin`=admin, `optionalAuth`=optional; router-level `router.use(requireAuth, requireAdmin)` in admin.ts:20; `router.use(requireAuth)`+`assertOwnership` in externalSources.ts:98-99; `ownerOnly` spread in subscriptionsEtb; `appellantAuth` in appeals). "none" = no auth middleware declared — handler may still check (audit must verify each). Ownership/IDOR checks happen inside handlers (helpers like `ownedBusiness`, `isOwnerOrAdmin`, `assertOwnership`) and are **not** captured by this table.

Summary of auth classes: user 303 · optional 70 · admin 49 · none 25 · none/credential (auth.ts login/OTP/refresh flows) 17 · webhook-signature 3 · none (appeal email-OTP) 2 · JOBS_SECRET bearer 1 · signed URL 1.

Rate limiting: a global `500 req / 15 min / IP` on `/api/` (index.ts:276) plus 15 path limiters in index.ts:277-291 (login 20, login-code 10, register 20, demo 10, google 20, verify-otp 10, resend-otp 5, forgot-password 5, reset-password 10, change-password 10, refresh 60, auth/mfa 20, appeals/start 10, appeals/verify 20, coupons/validate 30) using `buildRateLimitStore` (Redis when `RATE_LIMIT_STORE`/REDIS configured, else memory) — **all index-level limiters `skip` when NODE_ENV !== 'production'**. Route-level limiters (businessReviews, directOrders, giftCards, messages, products, showrooms, tracking) use the **default in-process MemoryStore** and inconsistent `skip` rules (`isDev` vs `NODE_ENV==='test'`). AI routes use `SharedRateLimitStore` per user per hour (routes/ai.ts:27).

Validation: **hand-rolled in every handler** (typeof checks, regex, `isUuid`, `uuidParams(router, [...])` param guards, `lib/showroomInput.ts`, `lib/textLimits.ts`), plus global `textLimits` (422 TEXT_TOO_LONG) and `defaultBody` middleware. No schema library anywhere.

| File | Mount | Method Path | Auth | Rate limit (beyond global 500/15m per IP) | Inline middleware | Line |
|---|---|---|---|---|---|---|
| admin | /api/admin | GET '/stats' | admin | global only | — | 39 |
| admin | /api/admin | GET '/users' | admin | global only | — | 67 |
| admin | /api/admin | PUT '/users/:id/role' | admin | global only | — | 100 |
| admin | /api/admin | DELETE '/users/:id' | admin | global only | — | 139 |
| admin | /api/admin | POST '/users/:id/ban' | admin | global only | — | 214 |
| admin | /api/admin | POST '/users/:id/unban' | admin | global only | — | 226 |
| admin | /api/admin | GET '/verifications' | admin | global only | — | 241 |
| admin | /api/admin | POST '/verifications/:userId' | admin | global only | — | 256 |
| admin | /api/admin | DELETE '/verifications/:userId' | admin | global only | — | 276 |
| admin | /api/admin | GET '/business-deletions' | admin | global only | — | 292 |
| admin | /api/admin | POST '/business-deletions/:id/approve' | admin | global only | — | 324 |
| admin | /api/admin | POST '/business-deletions/:id/reject' | admin | global only | — | 332 |
| admin | /api/admin | GET '/posts' | admin | global only | — | 343 |
| admin | /api/admin | DELETE '/posts/:id' | admin | global only | — | 378 |
| admin | /api/admin | GET '/products' | admin | global only | — | 388 |
| admin | /api/admin | DELETE '/products/:id' | admin | global only | — | 402 |
| admin | /api/admin | GET '/orders' | admin | global only | — | 405 |
| admin | /api/admin | PUT '/users/:id/verify' | admin | global only | — | 423 |
| admin | /api/admin | GET '/stats/revenue' | admin | global only | — | 432 |
| admin | /api/admin | GET '/audit-logs' | admin | global only | — | 452 |
| ai | /api/ai | GET '/status' | none | global only | — | 56 |
| ai | /api/ai | POST '/generate-description' | user | AI per-user hourly (SharedRateLimitStore, in handler) | requireAuth | 82 |
| ai | /api/ai | POST '/chat' | user | AI per-user hourly (SharedRateLimitStore, in handler) | requireAuth | 203 |
| ai | /api/ai | POST '/chat/stream' | user | AI per-user hourly (SharedRateLimitStore, in handler) | requireAuth | 229 |
| appeals | /api/appeals | GET '/mine' | user | global only | appellantAuth | 62 |
| appeals | /api/appeals | POST '/' | user | global only | appellantAuth | 69 |
| appeals | /api/appeals | POST '/start' | none (email OTP flow) | 10/15m IP (Redis-capable) | — | 77 |
| appeals | /api/appeals | POST '/verify' | none (email OTP flow) | 20/15m IP (Redis-capable) | — | 89 |
| appeals | /api/appeals | GET '/queue' | admin | global only | requireAuth, requireAdmin | 101 |
| appeals | /api/appeals | POST '/:id/decide' | admin | global only | requireAuth, requireAdmin | 112 |
| auth | /api/auth | POST '/register' | none/credential (in handler) | 20/15m IP (Redis-capable) | — | 306 |
| auth | /api/auth | POST '/verify-otp' | none/credential (in handler) | 10/15m IP (Redis-capable) | — | 407 |
| auth | /api/auth | POST '/resend-otp' | none/credential (in handler) | 5/15m IP (Redis-capable) | — | 499 |
| auth | /api/auth | POST '/demo' | none/credential (in handler) | 10/15m IP (Redis-capable) | — | 536 |
| auth | /api/auth | POST '/demo/exit' | none/credential (in handler) | 10/15m IP (Redis-capable) | — | 605 |
| auth | /api/auth | POST '/demo/reset' | none/credential (in handler) | 10/15m IP (Redis-capable) | — | 625 |
| auth | /api/auth | POST '/workspace' | user | global only | requireAuth | 643 |
| auth | /api/auth | POST '/onboarding-mode' | none/credential (in handler) | global only | — | 649 |
| auth | /api/auth | POST '/login-code' | none/credential (in handler) | 20/15m IP (Redis-capable); 10/15m IP (Redis-capable) | — | 694 |
| auth | /api/auth | POST '/login-code/verify' | none/credential (in handler) | 20/15m IP (Redis-capable); 10/15m IP (Redis-capable) | — | 728 |
| auth | /api/auth | POST '/login' | none/credential (in handler) | 20/15m IP (Redis-capable) | — | 782 |
| auth | /api/auth | POST '/mfa/verify' | none/credential (in handler) | 20/15m IP (Redis-capable) | — | 901 |
| auth | /api/auth | POST '/google' | none/credential (in handler) | 20/15m IP (Redis-capable) | — | 964 |
| auth | /api/auth | POST '/google/complete' | none/credential (in handler) | 20/15m IP (Redis-capable) | — | 1140 |
| auth | /api/auth | POST '/confirm-age' | user | global only | requireAuth | 1203 |
| auth | /api/auth | GET '/me' | user | global only | requireAuth | 1269 |
| auth | /api/auth | GET '/me/export' | user | global only | requireAuth | 1318 |
| auth | /api/auth | DELETE '/me' | user | global only | requireAuth | 1331 |
| auth | /api/auth | POST '/forgot-password' | none/credential (in handler) | 5/15m IP (Redis-capable) | — | 1386 |
| auth | /api/auth | POST '/reset-password' | none/credential (in handler) | 10/15m IP (Redis-capable) | — | 1422 |
| auth | /api/auth | PUT '/update-name' | user | global only | requireAuth | 1473 |
| auth | /api/auth | PUT '/change-password' | user | 10/15m IP (Redis-capable) | requireAuth | 1495 |
| auth | /api/auth | POST '/refresh' | none/credential (in handler) | 60/15m IP (Redis-capable) | — | 1534 |
| auth | /api/auth | POST '/logout' | none/credential (in handler) | global only | — | 1623 |
| auth | /api/auth | POST '/logout-all' | user | global only | requireAuth | 1663 |
| businessApiKeys | /api/business-api-keys | GET '/' | user | global only | requireAuth, checkTierLimit('api_keys') | 54 |
| businessApiKeys | /api/business-api-keys | POST '/' | user | global only | requireAuth, integrationsFlag, checkTierLimit('api_keys') | 80 |
| businessApiKeys | /api/business-api-keys | DELETE '/:id' | user | global only | requireAuth | 119 |
| businessAppointments | /api/businesses/:businessId | GET '/services' | optional | global only | optionalAuth | 176 |
| businessAppointments | /api/businesses/:businessId | POST '/services' | user | global only | requireAuth | 208 |
| businessAppointments | /api/businesses/:businessId | PUT '/services/:serviceId' | user | global only | requireAuth | 230 |
| businessAppointments | /api/businesses/:businessId | DELETE '/services/:serviceId' | user | global only | requireAuth | 252 |
| businessAppointments | /api/businesses/:businessId | GET '/services/:serviceId/slots' | optional | global only | optionalAuth | 269 |
| businessAppointments | /api/businesses/:businessId | GET '/availability' | user | global only | requireAuth | 312 |
| businessAppointments | /api/businesses/:businessId | PUT '/availability' | user | global only | requireAuth | 320 |
| businessAppointments | /api/businesses/:businessId | POST '/availability/blocks' | user | global only | requireAuth | 347 |
| businessAppointments | /api/businesses/:businessId | DELETE '/availability/blocks/:blockId' | user | global only | requireAuth | 365 |
| businessAppointments | /api/businesses/:businessId | GET '/appointments' | user | global only | requireAuth | 377 |
| businessAppointments | /api/businesses/:businessId | GET '/staff' | user | global only | requireAuth | 465 |
| businessAppointments | /api/businesses/:businessId | POST '/staff' | user | global only | requireAuth | 473 |
| businessAppointments | /api/businesses/:businessId | PUT '/staff/:staffId' | user | global only | requireAuth | 500 |
| businessAppointments | /api/businesses/:businessId | DELETE '/staff/:staffId' | user | global only | requireAuth | 526 |
| businessClasses | /api/businesses/:businessId/classes | GET '/' | optional | global only | optionalAuth | 49 |
| businessClasses | /api/businesses/:businessId/classes | POST '/' | user | global only | requireAuth | 65 |
| businessClasses | /api/businesses/:businessId/classes | PUT '/:classId' | user | global only | requireAuth | 86 |
| businessClasses | /api/businesses/:businessId/classes | DELETE '/:classId' | user | global only | requireAuth | 149 |
| businessDeliveries | /api/businesses/:businessId/deliveries | GET '/' | user | global only | requireAuth | 51 |
| businessDeliveries | /api/businesses/:businessId/deliveries | POST '/' | user | global only | requireAuth | 62 |
| businessDeliveries | /api/businesses/:businessId/deliveries | PUT '/:deliveryId' | user | global only | requireAuth | 103 |
| businessDeliveries | /api/businesses/:businessId/deliveries | DELETE '/:deliveryId' | user | global only | requireAuth | 129 |
| businessDelivery | /api/businesses/:businessId/delivery | GET '/' | user | global only | requireAuth | 71 |
| businessDelivery | /api/businesses/:businessId/delivery | PUT '/' | user | global only | requireAuth | 81 |
| businessReviews | /api/businesses/:businessId/reviews | GET '/' | optional | global only | optionalAuth | 64 |
| businessReviews | /api/businesses/:businessId/reviews | GET '/mine' | user | global only | requireAuth | 92 |
| businessReviews | /api/businesses/:businessId/reviews | POST '/' | user | writeLimiter (route MemoryStore) | requireAuth, writeLimiter | 109 |
| businessReviews | /api/businesses/:businessId/reviews | DELETE '/:reviewId' | user | global only | requireAuth | 155 |
| businessReviews | /api/businesses/:businessId/reviews | PUT '/:reviewId/status' | admin | global only | requireAuth, requireAdmin | 169 |
| businessRooms | /api/businesses/:businessId/rooms | GET '/' | optional | global only | optionalAuth | 38 |
| businessRooms | /api/businesses/:businessId/rooms | POST '/' | user | global only | requireAuth | 82 |
| businessRooms | /api/businesses/:businessId/rooms | PUT '/:roomId' | user | global only | requireAuth | 106 |
| businessRooms | /api/businesses/:businessId/rooms | DELETE '/:roomId' | user | global only | requireAuth | 133 |
| businessRooms | /api/businesses/:businessId/rooms | GET '/bookings' | user | global only | requireAuth | 148 |
| businessTours | /api/businesses/:businessId/tours | GET '/' | optional | global only | optionalAuth | 52 |
| businessTours | /api/businesses/:businessId/tours | POST '/' | user | global only | requireAuth | 78 |
| businessTours | /api/businesses/:businessId/tours | PUT '/:tourId' | user | global only | requireAuth | 98 |
| businessTours | /api/businesses/:businessId/tours | DELETE '/:tourId' | user | global only | requireAuth | 118 |
| businessTours | /api/businesses/:businessId/tours | POST '/:tourId/departures' | user | global only | requireAuth | 134 |
| businessTours | /api/businesses/:businessId/tours | PUT '/:tourId/departures/:departureId' | user | global only | requireAuth | 159 |
| businessTours | /api/businesses/:businessId/tours | DELETE '/:tourId/departures/:departureId' | user | global only | requireAuth | 191 |
| businessWebhooks | /api/business-webhooks | GET '/' | user | global only | requireAuth, checkTierLimit('webhooks') | 74 |
| businessWebhooks | /api/business-webhooks | POST '/' | user | global only | requireAuth, integrationsFlag, checkTierLimit('webhooks') | 98 |
| businessWebhooks | /api/business-webhooks | PUT '/:id' | user | global only | requireAuth, integrationsFlag | 153 |
| businessWebhooks | /api/business-webhooks | DELETE '/:id' | user | global only | requireAuth | 248 |
| businesses | /api/businesses | GET '/' | optional | global only | optionalAuth, cacheUnlessOwnList | 96 |
| businesses | /api/businesses | GET '/:id' | optional | global only | optionalAuth | 119 |
| businesses | /api/businesses | POST '/' | user | global only | requireAuth | 131 |
| businesses | /api/businesses | PUT '/:id' | user | global only | requireAuth | 168 |
| businesses | /api/businesses | DELETE '/:id' | user | global only | requireAuth | 193 |
| businesses | /api/businesses | GET '/:id/deletion' | user | global only | requireAuth | 245 |
| businesses | /api/businesses | POST '/:id/deletion-requests' | user | global only | requireAuth | 267 |
| businesses | /api/businesses | POST '/:id/deletion-requests/cancel' | user | global only | requireAuth | 307 |
| businesses | /api/businesses | GET '/:id/closing-notice' | none | global only | — | 322 |
| businesses | /api/businesses | GET '/:id/payment-accounts' | user | global only | requireAuth | 378 |
| businesses | /api/businesses | POST '/:id/payment-accounts' | user | global only | requireAuth | 386 |
| businesses | /api/businesses | PUT '/:id/payment-accounts/:accountId' | user | global only | requireAuth | 403 |
| businesses | /api/businesses | DELETE '/:id/payment-accounts/:accountId' | user | global only | requireAuth | 421 |
| businesses | /api/businesses | GET '/:id/checkout-info' | optional | global only | optionalAuth | 434 |
| cart | /api/cart | GET '/' | user | global only | requireAuth | 9 |
| cart | /api/cart | POST '/add' | user | global only | requireAuth | 27 |
| cart | /api/cart | PUT '/:itemId' | user | global only | requireAuth | 55 |
| cart | /api/cart | DELETE '/:itemId' | user | global only | requireAuth | 77 |
| cart | /api/cart | DELETE '/' | user | global only | requireAuth | 84 |
| commission | /api/commission | GET '/my-commissions' | user | global only | requireAuth | 19 |
| commission | /api/commission | GET '/admin/summary' | admin | global only | requireAuth, requireAdmin | 30 |
| coupons | /api/coupons | POST '/' | user | global only | requireAuth | 9 |
| coupons | /api/coupons | GET '/mine' | user | global only | requireAuth | 38 |
| coupons | /api/coupons | POST '/validate' | none | 30/15m IP (Redis-capable) | — | 45 |
| coupons | /api/coupons | POST '/use' | user | global only | requireAuth | 75 |
| coupons | /api/coupons | PATCH '/:id/toggle' | user | global only | requireAuth | 81 |
| coupons | /api/coupons | DELETE '/:id' | user | global only | requireAuth | 91 |
| delivery | /api/delivery | GET '/order/:orderId' | user | global only | requireAuth | 12 |
| delivery | /api/delivery | POST '/' | user | global only | requireAuth | 43 |
| devops | /api/devops | GET '/' | admin | global only | requireAuth, requireAdmin | 14 |
| devops | /api/devops | GET '/stats' | admin | global only | requireAuth, requireAdmin | 22 |
| devops | /api/devops | POST '/' | admin | global only | requireAuth, requireAdmin | 37 |
| devops | /api/devops | PUT '/:id' | admin | global only | requireAuth, requireAdmin | 54 |
| devops | /api/devops | DELETE '/:id' | admin | global only | requireAuth, requireAdmin | 73 |
| devops | /api/devops | GET '/errors' | admin | global only | requireAuth, requireAdmin | 90 |
| devops | /api/devops | GET '/errors/stats' | admin | global only | requireAuth, requireAdmin | 118 |
| devops | /api/devops | PATCH '/errors/:id/resolve' | admin | global only | requireAuth, requireAdmin, resolveOne | 151 |
| devops | /api/devops | PUT '/errors/:id/resolve' | admin | global only | requireAuth, requireAdmin, resolveOne | 152 |
| devops | /api/devops | PATCH '/errors/resolve-all' | admin | global only | requireAuth, requireAdmin | 154 |
| devops | /api/devops | POST '/errors/:id/to-ticket' | admin | global only | requireAuth, requireAdmin | 170 |
| devops | /api/devops | POST '/errors/report' | optional | global only | optionalAuth | 215 |
| devops | /api/devops | GET '/versions' | admin | global only | requireAuth, requireAdmin | 247 |
| devops | /api/devops | PUT '/versions' | admin | global only | requireAuth, requireAdmin | 254 |
| devops | /api/devops | PUT '/versions/:version' | admin | global only | requireAuth, requireAdmin | 267 |
| devops | /api/devops | GET '/health-summary' | admin | global only | requireAuth, requireAdmin | 290 |
| devops | /api/devops | GET '/telemetry' | admin | global only | requireAuth, requireAdmin | 309 |
| devops | /api/devops | POST '/copilot' | admin | global only | requireAuth, requireAdmin | 448 |
| devops | /api/devops | GET '/scorecard' | admin | global only | requireAuth, requireAdmin | 471 |
| directOrders | /api/direct-orders | GET '/checkout-info' | optional | global only | optionalAuth | 170 |
| directOrders | /api/direct-orders | POST '/requests' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth | 302 |
| directOrders | /api/direct-orders | POST '/bookings' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth | 408 |
| directOrders | /api/direct-orders | POST '/tour-bookings' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth | 541 |
| directOrders | /api/direct-orders | POST '/' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth | 800 |
| directOrders | /api/direct-orders | POST '/cart' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth | 813 |
| directOrders | /api/direct-orders | POST '/quote' | optional | quoteLimiter (route MemoryStore) | quoteLimiter, optionalAuth | 836 |
| directOrders | /api/direct-orders | GET '/:id/items' | user | global only | requireAuth | 870 |
| directOrders | /api/direct-orders | GET '/link/:token' | none | reportLimiter (route MemoryStore) | reportLimiter | 895 |
| directOrders | /api/direct-orders | POST '/link/:token/report-payment' | none | reportLimiter (route MemoryStore) | reportLimiter, receiptUpload.single('receipt') | 936 |
| directOrders | /api/direct-orders | POST '/:id/report-payment' | user | global only | requireAuth, receiptUpload.single('receipt') | 944 |
| directOrders | /api/direct-orders | POST '/:id/confirm-payment' | user | global only | requireAuth | 954 |
| directOrders | /api/direct-orders | POST '/:id/reject-payment' | user | global only | requireAuth | 981 |
| directOrders | /api/direct-orders | GET '/menu/times' | none | quoteLimiter (route MemoryStore) | quoteLimiter | 1018 |
| directOrders | /api/direct-orders | POST '/menu/quote' | optional | quoteLimiter (route MemoryStore) | quoteLimiter, optionalAuth | 1032 |
| directOrders | /api/direct-orders | POST '/menu' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth | 1050 |
| directOrders | /api/direct-orders | POST '/catering' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth, dateRequestHandler('catering') | 1204 |
| directOrders | /api/direct-orders | POST '/event-request' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth, dateRequestHandler('event') | 1205 |
| directOrders | /api/direct-orders | POST '/quote-request' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth | 1244 |
| directOrders | /api/direct-orders | POST '/job-application' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth | 1332 |
| directOrders | /api/direct-orders | POST '/vehicle-enquiry' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth | 1396 |
| directOrders | /api/direct-orders | POST '/unit-enquiry' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth | 1470 |
| directOrders | /api/direct-orders | POST '/animal-enquiry' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth | 1611 |
| directOrders | /api/direct-orders | POST '/item-enquiry' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth | 1619 |
| directOrders | /api/direct-orders | POST '/lot-request' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth | 1633 |
| directOrders | /api/direct-orders | POST '/enrolments' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth | 1727 |
| directOrders | /api/direct-orders | POST '/:id/offer-place' | user | global only | requireAuth | 1846 |
| directOrders | /api/direct-orders | POST '/school-application' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth | 1894 |
| directOrders | /api/direct-orders | POST '/gifts' | optional | guestLimiter (route MemoryStore) | guestLimiter, optionalAuth | 1974 |
| directOrders | /api/direct-orders | POST '/:id/resend-gift-code' | user | global only | requireAuth | 2022 |
| directOrders | /api/direct-orders | POST '/appointments' | optional | appointmentLimiter (route MemoryStore) | appointmentLimiter, optionalAuth | 2070 |
| directOrders | /api/direct-orders | POST '/link/:token/cancel' | none | reportLimiter (route MemoryStore) | reportLimiter | 2284 |
| directOrders | /api/direct-orders | POST '/:id/cancel-booking' | user | global only | requireAuth | 2292 |
| directOrders | /api/direct-orders | POST '/:id/attended' | user | global only | requireAuth | 2306 |
| directOrders | /api/direct-orders | POST '/:id/no-show' | user | global only | requireAuth | 2321 |
| directOrders | /api/direct-orders | POST '/:id/set-price' | user | global only | requireAuth | 2339 |
| directOrders | /api/direct-orders | POST '/:id/decline-request' | user | global only | requireAuth | 2401 |
| directOrders | /api/direct-orders | GET '/link/:token/receipt' | none | reportLimiter (route MemoryStore) | reportLimiter | 2443 |
| directOrders | /api/direct-orders | GET '/:id/receipt' | user | global only | requireAuth | 2451 |
| docs | /api/docs | GET '/' | none | global only | — | 6 |
| externalSources | /api/showrooms/:showroomId/external-sources | GET '/health' | user | global only | — | 103 |
| externalSources | /api/showrooms/:showroomId/external-sources | GET '/' | user | global only | — | 127 |
| externalSources | /api/showrooms/:showroomId/external-sources | POST '/' | user | global only | requirePaidTier | 139 |
| externalSources | /api/showrooms/:showroomId/external-sources | PUT '/:sourceId' | user | global only | requirePaidTier | 162 |
| externalSources | /api/showrooms/:showroomId/external-sources | DELETE '/:sourceId' | user | global only | — | 187 |
| externalSources | /api/showrooms/:showroomId/external-sources | GET '/:sourceId/mappings' | user | global only | — | 202 |
| externalSources | /api/showrooms/:showroomId/external-sources | POST '/:sourceId/mappings' | user | global only | requirePaidTier | 212 |
| externalSources | /api/showrooms/:showroomId/external-sources | DELETE '/:sourceId/mappings/:mappingId' | user | global only | — | 228 |
| externalSources | /api/showrooms/:showroomId/external-sources | POST '/:sourceId/refresh' | user | global only | — | 240 |
| feed | /api/feed | GET '/businesses' | optional | global only | optionalAuth | 44 |
| flags | /api/flags | GET '/page-guided-tours' | optional | global only | optionalAuth | 10 |
| flags | /api/flags | GET '/stories' | optional | global only | optionalAuth | 17 |
| flags | /api/flags | GET '/business-type-picker' | optional | global only | optionalAuth | 24 |
| flags | /api/flags | GET [ '/commerce-starter-content', '/checkout-coupons', '/pro...] | optional | global only | optionalAuth | 34 |
| flags | /api/flags | GET '/navigation-v2' | optional | global only | optionalAuth | 90 |
| flags | /api/flags | GET '/language-picker' | optional | global only | optionalAuth | 97 |
| flags | /api/flags | GET '/' | user | global only | requireAuth | 103 |
| flags | /api/flags | GET '/:name' | user | global only | requireAuth | 117 |
| flags | /api/flags | PUT '/:name' | admin | global only | requireAuth, requireAdmin | 124 |
| friends | /api/friends | GET '/mutual' | user | global only | requireAuth | 9 |
| giftCards | /api/businesses/:businessId | GET '/gift-offers' | optional | global only | optionalAuth | 122 |
| giftCards | /api/businesses/:businessId | POST '/gift-offers' | user | global only | requireAuth | 140 |
| giftCards | /api/businesses/:businessId | PUT '/gift-offers/:offerId' | user | global only | requireAuth | 162 |
| giftCards | /api/businesses/:businessId | DELETE '/gift-offers/:offerId' | user | global only | requireAuth | 185 |
| giftCards | /api/businesses/:businessId | GET '/gift-codes' | user | global only | requireAuth | 200 |
| giftCards | /api/businesses/:businessId | POST '/gift-codes/lookup' | user | codeLimiter (route MemoryStore) | requireAuth, codeLimiter | 216 |
| giftCards | /api/businesses/:businessId | POST '/gift-codes/redeem' | user | codeLimiter (route MemoryStore) | requireAuth, codeLimiter | 230 |
| hashtags | /api/hashtags | GET '/trending' | none | global only | — | 48 |
| hashtags | /api/hashtags | GET '/:name' | optional | global only | optionalAuth | 68 |
| hashtags | /api/hashtags | GET '/:name/posts' | optional | global only | optionalAuth | 92 |
| internalJobs | /api/internal | POST '/jobs/:name' | bearer JOBS_SECRET (in handler) | global only | — | 115 |
| locations | /api/locations | POST '/update' | user | global only | requireAuth, checkTierLimit('live_location_tracking') | 36 |
| locations | /api/locations | GET '/:businessId' | optional | global only | optionalAuth | 110 |
| maps | /api/maps | GET '/nearby/product-search' | optional | global only | optionalAuth | 62 |
| maps | /api/maps | GET '/nearby' | optional | global only | optionalAuth | 146 |
| messages | /api/messages | GET '/conversations' | user | global only | requireAuth | 212 |
| messages | /api/messages | GET '/unread-count' | user | global only | requireAuth | 223 |
| messages | /api/messages | GET '/conversations/:id' | user | global only | requireAuth | 245 |
| messages | /api/messages | POST '/conversations/:id/read' | user | global only | requireAuth | 266 |
| messages | /api/messages | POST '/delivered' | user | global only | requireAuth | 300 |
| messages | /api/messages | PUT '/conversations/:id/mute' | user | global only | requireAuth | 322 |
| messages | /api/messages | PUT '/conversations/:id/archive' | user | global only | requireAuth | 339 |
| messages | /api/messages | POST '/conversations/:id/accept' | user | global only | requireAuth | 352 |
| messages | /api/messages | DELETE '/conversations/:id/for-me' | user | global only | requireAuth, deleteChatForMe | 376 |
| messages | /api/messages | POST '/conversations/find-or-create' | user | startLimiter (route MemoryStore) | requireAuth, startLimiter | 379 |
| messages | /api/messages | POST '/conversations/business' | user | startLimiter (route MemoryStore) | requireAuth, startLimiter | 483 |
| messages | /api/messages | GET '/quick-replies' | user | global only | requireAuth | 501 |
| messages | /api/messages | PUT '/quick-replies' | user | global only | requireAuth | 510 |
| messages | /api/messages | POST '/conversations' | user | startLimiter (route MemoryStore) | requireAuth, startLimiter | 538 |
| messages | /api/messages | PUT '/conversations/:id' | user | global only | requireAuth | 564 |
| messages | /api/messages | GET '/conversations/:convId/messages' | user | global only | requireAuth | 589 |
| messages | /api/messages | POST '/conversations/:convId/messages' | user | sendLimiter (route MemoryStore) | requireAuth, sendLimiter | 615 |
| messages | /api/messages | POST '/conversations/:convId/attachments' | user | sendLimiter (route MemoryStore) | requireAuth, sendLimiter, acceptChatPhoto | 659 |
| messages | /api/messages | GET '/messages/:id/media' | user | global only | requireAuth | 689 |
| messages | /api/messages | PUT '/messages/:id' | user | global only | requireAuth, editMessage | 775 |
| messages | /api/messages | DELETE '/messages/:id' | user | global only | requireAuth, deleteMessage | 776 |
| messages | /api/messages | DELETE '/messages/:id/for-me' | user | global only | requireAuth, deleteMessageForMe | 777 |
| messages | /api/messages | DELETE '/conversations/:id/history' | user | global only | requireAuth, deleteChatForMe | 780 |
| messages | /api/messages | POST '/conversations/:id/leave' | user | global only | requireAuth | 782 |
| messages | /api/messages | POST '/conversations/:id/members' | user | global only | requireAuth | 811 |
| messages | /api/messages | DELETE '/conversations/:id/members/:userId' | user | global only | requireAuth | 829 |
| messages | /api/messages | PUT '/conversations/:id/members/:userId' | user | global only | requireAuth | 843 |
| messages | /api/messages | DELETE '/conversations/:id' | user | global only | requireAuth | 869 |
| messages | /api/messages | PUT '/presence' | user | global only | requireAuth | 883 |
| messages | /api/messages | GET '/presence/:userId' | user | global only | requireAuth | 900 |
| messages | /api/messages | PUT '/presence/settings' | user | global only | requireAuth | 926 |
| messages | /api/messages | POST '/block/:targetId' | user | global only | requireAuth, block | 962 |
| messages | /api/messages | DELETE '/block/:targetId' | user | global only | requireAuth | 963 |
| messages | /api/messages | GET '/block/:targetId' | user | global only | requireAuth | 968 |
| messages | /api/messages | POST '/messages/:id/forward' | user | sendLimiter (route MemoryStore) | requireAuth, sendLimiter, forwardMessage | 1001 |
| messages | /api/messages | POST '/inquiry' | user | startLimiter (route MemoryStore) | requireAuth, startLimiter | 1005 |
| messages | /api/messages | POST '/messages/:id/reactions' | user | reactLimiter (route MemoryStore) | requireAuth, reactLimiter | 1075 |
| messages | /api/messages | DELETE '/messages/:id/reactions' | user | reactLimiter (route MemoryStore) | requireAuth, reactLimiter | 1100 |
| messages | /api/messages | GET '/messages/:id/reactions' | user | global only | requireAuth | 1127 |
| messages | /api/messages | GET '/search' | user | searchLimiter (route MemoryStore) | requireAuth, searchLimiter | 1157 |
| messages | /api/messages | POST '/messages/:id/pin' | user | pinLimiter (route MemoryStore) | requireAuth, pinLimiter | 1307 |
| messages | /api/messages | DELETE '/messages/:id/pin' | user | pinLimiter (route MemoryStore) | requireAuth, pinLimiter | 1333 |
| messages | /api/messages | GET '/conversations/:convId/pins' | user | global only | requireAuth | 1355 |
| messages | /api/messages | POST '/saved/:id' | user | saveLimiter (route MemoryStore) | requireAuth, saveLimiter | 1376 |
| messages | /api/messages | DELETE '/saved/:id' | user | global only | requireAuth | 1393 |
| messages | /api/messages | GET '/saved' | user | global only | requireAuth | 1405 |
| messages | /api/messages | POST '/share-product' | user | sendLimiter (route MemoryStore) | requireAuth, sendLimiter | 1426 |
| messages | /api/messages | PUT '/:id' | user | global only | requireAuth, onlyUuid(editMessage) | 1479 |
| messages | /api/messages | DELETE '/:id' | user | global only | requireAuth, onlyUuid(deleteMessage) | 1480 |
| messages | /api/messages | DELETE '/:id/for-me' | user | global only | requireAuth, onlyUuid(deleteMessageForMe) | 1481 |
| messages | /api/messages | POST '/:id/forward' | user | sendLimiter (route MemoryStore) | requireAuth, sendLimiter, onlyUuid(forwardMessage) | 1482 |
| mfa | /api/auth/mfa | GET '/status' | user | 20/15m IP (Redis-capable) | requireAuth | 47 |
| mfa | /api/auth/mfa | POST '/setup' | user | 20/15m IP (Redis-capable) | requireAuth | 65 |
| mfa | /api/auth/mfa | POST '/enable' | user | 20/15m IP (Redis-capable) | requireAuth | 86 |
| mfa | /api/auth/mfa | POST '/disable' | user | 20/15m IP (Redis-capable) | requireAuth | 106 |
| mfa | /api/auth/mfa | POST '/recovery-codes' | user | 20/15m IP (Redis-capable) | requireAuth | 132 |
| moderation | /api/moderation | POST '/report' | user | global only | requireAuth | 29 |
| moderation | /api/moderation | GET '/reports' | admin | global only | requireAuth, requireAdmin | 54 |
| moderation | /api/moderation | PUT '/reports/:id' | admin | global only | requireAuth, requireAdmin | 68 |
| moderation | /api/moderation | POST '/reports/:id/action' | admin | global only | requireAuth, requireAdmin | 82 |
| notifications | /api/notifications | GET '/' | user | global only | requireAuth | 12 |
| notifications | /api/notifications | GET '/unread-count' | user | global only | requireAuth | 87 |
| notifications | /api/notifications | POST '/' | user | global only | requireAuth | 99 |
| notifications | /api/notifications | PUT '/read-all' | user | global only | requireAuth | 118 |
| notifications | /api/notifications | POST '/mark-read' | user | global only | requireAuth | 125 |
| notifications | /api/notifications | PUT '/:id/read' | user | global only | requireAuth | 140 |
| notifications | /api/notifications | DELETE '/:id' | user | global only | requireAuth | 151 |
| orders | /api/orders | GET '/' | user | global only | requireAuth | 74 |
| orders | /api/orders | GET '/session/:sessionId' | user | global only | requireAuth | 109 |
| orders | /api/orders | GET '/:id' | user | global only | requireAuth | 117 |
| orders | /api/orders | POST '/' | user | global only | requireAuth | 182 |
| orders | /api/orders | PUT '/:id' | user | global only | requireAuth | 294 |
| orders | /api/orders | POST '/checkout/session' | user | global only | platformCheckoutRetired, requireAuth, requireIsolatedPaymentEnvironment, requireFeatureFlag('stripe_payments', | 366 |
| orders | /api/orders | POST '/webhook' | webhook-signature (in handler) | global only | — | 680 |
| orders | /api/orders | POST '/checkout/chapa' | none | global only | platformCheckoutRetired | 716 |
| orders | /api/orders | GET '/chapa/status/:tx_ref' | user | global only | requireAuth | 723 |
| orders | /api/orders | GET '/chapa/verify/:tx_ref' | none | global only | — | 736 |
| polls | /api/polls | POST '/:postId/vote' | user | global only | requireAuth | 9 |
| polls | /api/polls | GET '/:postId/results' | optional | global only | optionalAuth, requireSignInForPersonal | 44 |
| posts | /api/posts | GET '/' | optional | global only | optionalAuth, cacheMiddleware('posts:list', 60, { varyByUser: true }) | 64 |
| posts | /api/posts | GET '/:id' | optional | global only | optionalAuth | 149 |
| posts | /api/posts | POST '/' | user | global only | requireAuth | 160 |
| posts | /api/posts | PUT '/:id' | user | global only | requireAuth | 221 |
| posts | /api/posts | DELETE '/:id' | user | global only | requireAuth | 256 |
| posts | /api/posts | GET '/:id/like' | optional | global only | optionalAuth | 278 |
| posts | /api/posts | POST '/:id/like' | user | global only | requireAuth | 286 |
| posts | /api/posts | PUT '/:id/reaction' | user | global only | requireAuth | 333 |
| posts | /api/posts | DELETE '/:id/reaction' | user | global only | requireAuth | 363 |
| posts | /api/posts | GET '/:id/reactions' | user | global only | requireAuth | 373 |
| posts | /api/posts | POST '/:id/hide' | user | global only | requireAuth | 393 |
| posts | /api/posts | DELETE '/:id/hide' | user | global only | requireAuth | 400 |
| posts | /api/posts | PUT '/:id/settings' | user | global only | requireAuth | 409 |
| posts | /api/posts | GET '/:id/comments' | optional | global only | optionalAuth | 448 |
| posts | /api/posts | POST '/:id/comments' | user | global only | requireAuth | 474 |
| posts | /api/posts | DELETE '/:postId/comments/:commentId' | user | global only | requireAuth | 529 |
| posts | /api/posts | PUT '/:postId/comments/:commentId' | user | global only | requireAuth | 544 |
| posts | /api/posts | PUT '/:postId/comments/:commentId/reaction' | user | global only | requireAuth | 557 |
| posts | /api/posts | DELETE '/:postId/comments/:commentId/reaction' | user | global only | requireAuth | 575 |
| privateFiles | /api/private-files | GET '/*key' | signed URL (in handler) | global only | — | 20 |
| products | /api/products | GET '/' | optional | global only | optionalAuth, cacheMiddleware('products:list', 90, { varyByQuery: true, varyByUser: true }) | 78 |
| products | /api/products | GET '/mine' | user | global only | requireAuth | 195 |
| products | /api/products | GET '/lookup/:code' | user | scanLimiter (route MemoryStore) | requireAuth, scanLimiter | 215 |
| products | /api/products | POST '/import-image' | user | scanLimiter (route MemoryStore) | requireAuth, scanLimiter | 229 |
| products | /api/products | POST '/scan-batch' | user | global only | requireAuth | 267 |
| products | /api/products | GET '/:id' | optional | global only | optionalAuth | 335 |
| products | /api/products | POST '/' | user | global only | requireAuth | 363 |
| products | /api/products | PUT '/:id' | user | global only | requireAuth | 418 |
| products | /api/products | DELETE '/:id' | user | global only | requireAuth | 505 |
| products | /api/products | POST '/bulk-import' | user | global only | requireAuth, checkTierLimit('bulk_import') | 518 |
| profilePartnerships | /api/profile-partnerships | GET '/mine' | user | global only | requireAuth | 64 |
| profilePartnerships | /api/profile-partnerships | GET '/business/:businessId/products' | user | global only | requireAuth | 77 |
| profilePartnerships | /api/profile-partnerships | GET '/profile/:userId' | optional | global only | optionalAuth, requireSignInForPersonal | 94 |
| profilePartnerships | /api/profile-partnerships | POST '/' | user | global only | requireAuth | 122 |
| profilePartnerships | /api/profile-partnerships | PUT '/:id/accept' | user | global only | requireAuth | 168 |
| profilePartnerships | /api/profile-partnerships | PUT '/:id/decline' | user | global only | requireAuth | 178 |
| profilePartnerships | /api/profile-partnerships | PUT '/:id/terminate' | user | global only | requireAuth | 188 |
| profilePartnerships | /api/profile-partnerships | GET '/my-commissions' | user | global only | requireAuth | 198 |
| profilePartnerships | /api/profile-partnerships | GET '/payouts' | user | global only | requireAuth | 228 |
| profilePartnerships | /api/profile-partnerships | POST '/:id/payouts' | user | global only | requireAuth | 250 |
| profiles | /api/profiles | GET '/me' | user | global only | requireAuth | 157 |
| profiles | /api/profiles | GET '/by-user/:userId' | optional | global only | optionalAuth | 165 |
| profiles | /api/profiles | GET '/me/follows' | user | global only | requireAuth | 179 |
| profiles | /api/profiles | GET '/follows' | user | global only | requireAuth | 186 |
| profiles | /api/profiles | GET '/:id' | optional | global only | optionalAuth | 193 |
| profiles | /api/profiles | GET '/' | optional | global only | optionalAuth | 212 |
| profiles | /api/profiles | POST '/' | user | global only | requireAuth | 264 |
| profiles | /api/profiles | PUT '/me/upsert' | user | global only | requireAuth | 281 |
| profiles | /api/profiles | PUT '/:id' | user | global only | requireAuth | 301 |
| profiles | /api/profiles | PATCH '/me/ticker' | user | global only | requireAuth | 319 |
| profiles | /api/profiles | POST '/follow/:targetUserId' | user | global only | requireAuth | 345 |
| proxy | /api/proxy | GET '/:showroomId/:sectionKey' | optional | global only | optionalAuth | 17 |
| publishAcknowledgements | /api/businesses/:businessId | POST '/publish-check' | user | global only | requireAuth | 26 |
| publishAcknowledgements | /api/businesses/:businessId | POST '/acknowledgements' | user | global only | requireAuth | 33 |
| push | /api/push | GET '/vapid-public-key' | none | global only | — | 54 |
| push | /api/push | POST '/subscribe' | user | global only | requireAuth | 59 |
| push | /api/push | DELETE '/unsubscribe' | user | global only | requireAuth | 74 |
| referral | /api/referral | GET '/my-code' | user | global only | requireAuth | 13 |
| referral | /api/referral | POST ['/apply', '/use'] | user | global only | requireAuth | 49 |
| returns | /api/returns | GET '/' | user | global only | requireAuth | 13 |
| returns | /api/returns | GET '/seller' | user | global only | requireAuth | 31 |
| returns | /api/returns | POST '/' | user | global only | requireAuth | 47 |
| returns | /api/returns | PUT '/:id/approve' | user | global only | requireAuth | 188 |
| returns | /api/returns | PUT '/:id/reject' | user | global only | requireAuth | 189 |
| returns | /api/returns | PUT '/:id' | user | global only | requireAuth | 190 |
| reviews | /api/reviews | GET '/' | optional | global only | optionalAuth | 17 |
| reviews | /api/reviews | GET '/product/:productId' | optional | global only | optionalAuth | 43 |
| reviews | /api/reviews | POST '/' | user | global only | requireAuth | 60 |
| reviews | /api/reviews | DELETE '/:id' | user | global only | requireAuth | 104 |
| rooms | /api/rooms | GET '/:roomId/availability' | optional | global only | optionalAuth | 31 |
| rooms | /api/rooms | PUT '/:roomId/blocks/:night' | user | global only | requireAuth | 57 |
| saves | /api/saves | GET '/' | user | global only | requireAuth | 9 |
| saves | /api/saves | POST '/toggle' | user | global only | requireAuth | 65 |
| saves | /api/saves | GET '/my-products' | user | global only | requireAuth | 87 |
| saves | /api/saves | GET '/check/:targetId' | user | global only | requireAuth | 107 |
| search | /api/search | GET '/' | optional | global only | optionalAuth | 70 |
| sharePreview | /api/share-preview | GET '/showroom/:slug' | none | global only | — | 123 |
| sharePreview | /api/share-preview | GET '/product/:id' | none | global only | — | 152 |
| sharePreview | /api/share-preview | GET '/business/:ownerId' | none | global only | — | 188 |
| sharePreview | /api/share-preview | GET '/sitemap/businesses' | none | global only | — | 223 |
| showrooms | /api/showrooms | GET '/' | optional | global only | optionalAuth, cacheUnlessOwnList | 39 |
| showrooms | /api/showrooms | GET '/slug/:slug' | optional | global only | optionalAuth | 67 |
| showrooms | /api/showrooms | POST '/:id/recheck/:sectionKey' | user | global only | requireAuth | 93 |
| showrooms | /api/showrooms | GET '/:id/doctor' | user | global only | requireAuth | 118 |
| showrooms | /api/showrooms | GET '/sitemap-data' | none | global only | — | 175 |
| showrooms | /api/showrooms | POST '/:id/newsletter' | optional | newsletterLimiter (route MemoryStore) | newsletterLimiter, optionalAuth | 204 |
| showrooms | /api/showrooms | GET '/:id/newsletter' | user | global only | requireAuth | 222 |
| showrooms | /api/showrooms | PATCH '/:id/spotlight' | user | global only | requireAuth | 235 |
| showrooms | /api/showrooms | GET '/:id' | optional | global only | optionalAuth | 269 |
| showrooms | /api/showrooms | POST '/' | user | global only | requireAuth | 282 |
| showrooms | /api/showrooms | PUT '/:id' | user | global only | requireAuth | 370 |
| showrooms | /api/showrooms | DELETE '/:id' | user | global only | requireAuth | 470 |
| social | /api/social | GET '/relationship/:userId' | user | global only | requireAuth | 35 |
| social | /api/social | PUT '/mute/:userId' | user | global only | requireAuth, mute.on | 74 |
| social | /api/social | DELETE '/mute/:userId' | user | global only | requireAuth, mute.off | 75 |
| social | /api/social | PUT '/restrict/:userId' | user | global only | requireAuth, restrict.on | 78 |
| social | /api/social | DELETE '/restrict/:userId' | user | global only | requireAuth, restrict.off | 79 |
| social | /api/social | PUT '/block/:userId' | user | global only | requireAuth | 82 |
| social | /api/social | DELETE '/block/:userId' | user | global only | requireAuth | 107 |
| social | /api/social | GET '/people' | user | global only | requireAuth | 117 |
| social | /api/social | GET '/privacy' | user | global only | requireAuth | 147 |
| social | /api/social | PUT '/privacy' | user | global only | requireAuth | 155 |
| stories | /api/stories | GET '/' | optional | global only | optionalAuth, requireSignInForPersonal | 51 |
| stories | /api/stories | GET '/user/:userId' | optional | global only | optionalAuth, requireSignInForPersonal | 66 |
| stories | /api/stories | POST '/' | user | global only | requireAuth | 81 |
| stories | /api/stories | POST '/:id/view' | user | global only | requireAuth | 93 |
| stories | /api/stories | POST '/:id/reactions' | user | global only | requireAuth | 102 |
| stories | /api/stories | GET '/:id/comments' | user | global only | requireAuth | 116 |
| stories | /api/stories | POST '/:id/comments' | user | global only | requireAuth | 124 |
| stories | /api/stories | DELETE '/:id' | user | global only | requireAuth | 141 |
| subscriptions | /api/subscriptions | GET '/plans' | none | global only | — | 87 |
| subscriptions | /api/subscriptions | GET '/my' | user | global only | requireAuth | 123 |
| subscriptions | /api/subscriptions | POST '/create' | user | global only | requireAuth, requireIsolatedPaymentEnvironment, requireFeatureFlag('stripe_payments', 'Stripe payments tempora | 158 |
| subscriptions | /api/subscriptions | POST '/cancel' | user | global only | requireAuth, requireIsolatedPaymentEnvironment | 258 |
| subscriptions | /api/subscriptions | POST '/webhook' | webhook-signature (in handler) | global only | — | 302 |
| subscriptionsEtb | /api/subscriptions | GET '/quote' | user | global only | ...ownerOnly | 56 |
| subscriptionsEtb | /api/subscriptions | POST '/checkout' | user | global only | ...ownerOnly | 65 |
| subscriptionsEtb | /api/subscriptions | POST '/webhook/chapa' | webhook-signature (in handler) | global only | — | 82 |
| subscriptionsEtb | /api/subscriptions | GET '/chapa/callback' | none | global only | — | 105 |
| subscriptionsEtb | /api/subscriptions | GET '/payments' | user | global only | ...ownerOnly | 130 |
| subscriptionsEtb | /api/subscriptions | GET '/payments/deleted-businesses' | user | global only | ...ownerOnly | 140 |
| subscriptionsEtb | /api/subscriptions | GET '/payments/:ref/status' | user | global only | ...ownerOnly | 148 |
| subscriptionsEtb | /api/subscriptions | GET '/payments/:id/receipt' | user | global only | ...ownerOnly | 169 |
| subscriptionsEtb | /api/subscriptions | GET '/chapa/sandbox' | none | global only | — | 187 |
| subscriptionsEtb | /api/subscriptions | POST '/chapa/sandbox/pay' | none | global only | express.urlencoded({ extended: false }) | 204 |
| suggestions | /api/suggestions | GET '/people' | user | global only | requireAuth, cacheMiddleware('suggestions', 300, { varyByUser: true, varyByQuery: false }) | 10 |
| suggestions | /api/suggestions | POST '/dismiss/:targetUserId' | user | global only | requireAuth | 75 |
| telegram | /api/telegram | POST '/connect' | user | global only | requireAuth | 39 |
| telegram | /api/telegram | POST '/disconnect' | user | global only | requireAuth, disconnect | 62 |
| telegram | /api/telegram | DELETE '/disconnect' | user | global only | requireAuth, disconnect | 63 |
| telegram | /api/telegram | GET '/status' | user | global only | requireAuth | 65 |
| telegram | /api/telegram | PUT '/notifications' | user | global only | requireAuth | 79 |
| telegram | /api/telegram | POST '/test' | user | global only | requireAuth | 95 |
| tracking | /api/track | GET '/:ref' | none | trackLimiter (route MemoryStore) | trackLimiter | 30 |
| trending | /api/trending | GET '/' | optional | global only | optionalAuth | 54 |
| trending | /api/trending | GET '/warm' | optional | global only | optionalAuth | 76 |
| upload | /api/upload | POST '/' | user | global only | requireAuth, acceptFile | 105 |
| upload | /api/upload | POST '/multiple' | user | global only | requireAuth, acceptFiles | 129 |
| variants | /api/variants | GET '/product/:productId' | optional | global only | optionalAuth | 25 |
| variants | /api/variants | POST '/product/:productId' | user | global only | requireAuth | 80 |
| variants | /api/variants | PUT '/:id' | user | global only | requireAuth | 99 |
| variants | /api/variants | DELETE '/:id' | user | global only | requireAuth | 121 |
| verification | /api/verification | POST '/documents' | user | global only | requireAuth, acceptDocument | 62 |
| verification | /api/verification | POST '/request' | user | global only | requireAuth | 79 |
| verification | /api/verification | GET '/status' | user | global only | requireAuth | 127 |
| verification | /api/verification | GET '/my-request' | user | global only | requireAuth | 147 |
| verification | /api/verification | GET '/' | admin | global only | requireAuth, requireAdmin | 157 |
| verification | /api/verification | GET '/:id/documents' | user | global only | requireAuth | 174 |
| verification | /api/verification | PUT '/:id/approve' | admin | global only | requireAuth, requireAdmin | 197 |
| verification | /api/verification | PUT '/:id/reject' | admin | global only | requireAuth, requireAdmin | 212 |
| wallet | /api/wallet | GET '/me' | user | global only | requireAuth | 106 |
| wallet | /api/wallet | POST '/topup' | user | global only | walletRetired, requireAuth | 117 |
| wallet | /api/wallet | POST '/withdraw' | user | global only | requireAuth, requireIsolatedPaymentEnvironment | 130 |
| wallet | /api/wallet | POST '/debit' | user | global only | walletRetired, requireAuth | 144 |
| wallet | /api/wallet | POST '/refund' | user | global only | walletRetired, requireAuth | 157 |
| wallet | /api/wallet | POST '/topup/chapa' | user | global only | walletRetired, requireAuth, requireIsolatedPaymentEnvironment, requireFeatureFlag('chapa_payments', 'Chapa pay | 172 |
| wallet | /api/wallet | GET '/topup/chapa/sandbox' | none | global only | — | 209 |
| wallet | /api/wallet | GET '/topup/chapa/verify/:tx_ref' | none | global only | — | 224 |
| wallet | /api/wallet | POST '/topup/stripe' | user | global only | walletRetired, requireAuth, requireIsolatedPaymentEnvironment, requireFeatureFlag('stripe_payments', 'Stripe p | 296 |
| wishlists | /api/wishlists + /api/price-alerts | GET '/' | user | global only | requireAuth | 8 |
| wishlists | /api/wishlists + /api/price-alerts | GET '/check/:productId' | user | global only | requireAuth | 19 |
| wishlists | /api/wishlists + /api/price-alerts | POST '/' | user | global only | requireAuth | 26 |
| wishlists | /api/wishlists + /api/price-alerts | DELETE '/:productId' | user | global only | requireAuth | 35 |
| wishlists | /api/wishlists + /api/price-alerts | GET '/price-alerts' | user | global only | requireAuth | 44 |
| wishlists | /api/wishlists + /api/price-alerts | POST '/price-alerts' | user | global only | requireAuth | 54 |
| wishlists | /api/wishlists + /api/price-alerts | DELETE '/price-alerts/:productId' | user | global only | requireAuth | 67 |


Non-router endpoints in index.ts: `GET /livez` (index.ts:128, none), `GET /readyz` (129, none; DB+Redis), `GET /health` + `/api/health` (343, optionalAuth; provider details only for admin+MFA), `GET /metrics` + `/api/metrics` (420, admin; pool counts only), `/uploads/*` static (309-337; demo assets need signed `demo_asset` token), 404 catch-all `app.all('/{*path}')` (438).

Mount anomalies: `wishlists` router mounted twice (`/api/wishlists` and `/api/price-alerts`, index.ts:399-400) so every wishlist route is reachable under both prefixes; two routers share `/api/subscriptions` (subscriptionsEtb then Stripe subscriptions, 413-414); four routers share `/api/businesses/:businessId` (businessAppointments, giftCards, publishAcknowledgements, 364-368) before `/api/businesses` (371) — ordering/shadowing sensitive; `/api/auth/mfa` mounted after `/api/auth` (346-347).

---

## 3. Middleware chain (index.ts, in registration order)

1. `dotenv/config`; `initSentryCore()` before express import (23-27)
2. `app.set('trust proxy', 1)` (70) + `trustedClientIp()` (72; signed client IP from web proxy, `API_PROXY_SECRET`)
3. `attachSentryToApp` (84)
4. `compression()` (87); `etag: strong` (88)
5. `responseTime` (X-Response-Time) (91); `Vary: Accept-Encoding` (92-95)
6. COOP `same-origin-allow-popups` for /api/auth/google & /refresh (100-105)
7. `requestId` (X-Request-ID, AsyncLocalStorage context, inbound id accepted if /^[\w-]{8,64}$/) (110)
8. `httpLogger` (pino, on finish, URL redacted) (111); `apiVersion` (API-Version: 1) (112)
9. `GET /livez`, `GET /readyz` (128-129) — before CORS/body
10. `checkEnv()` at boot (132-202): exits if DATABASE_URL/JWT_SECRET missing; prod exits if GOOGLE_CLIENT_ID missing, OTP_SALT <32, no Supabase/R2 storage; password blocklist asserted
11. `x-powered-by` disabled; `helmet` (215-238): CORP cross-origin, frameguard deny, HSTS 1y+subdomains (prod only, no preload), nosniff, referrer strict-origin-when-cross-origin, **CSP only in production** (default-src 'none', connect-src 'self', frame-ancestors 'none'); strip Server headers (240-245)
12. `cors` with allow-list from `lib/corsOrigins.ts`, `credentials: true`, **requests with no Origin allowed** (252-258)
13. `requireTrustedOrigin` on /api/auth/refresh, /logout, /logout-all, /demo (264-266) (CSRF guard for SameSite=None refresh cookie)
14. Rate limiters (274-291), see §2
15. `express.raw` for `/api/orders/webhook` and `/api/subscriptions/webhook*` (294-295); `express.json` 2mb, `urlencoded` 2mb (297-298); `defaultBody`; `textLimits`; `cookieParser()` (unsigned) (299-301)
16. `demoEnvironmentMiddleware` (demo cookie → AsyncLocalStorage DB context, demo origin check) (304); `realModeMiddleware` (305)
17. `/uploads` static with demo-token gate (309-337)
18. `/health` (343) → 58 route mounts (346-417) → `/metrics` (420)
19. Sentry error handler (431-432) → `errorMiddleware` (lib/errorCollector.ts:134; 5xx → `{error:'Internal server error'}`, 4xx echoes err.message, 413 for LIMIT_FILE_SIZE) → `installProcessHandlers()` (uncaught/unhandled → exit) → 404 catch-all
20. Boot: `initSocket` (452), `verifySharedDatabaseIsolation().then(verifyDemoStorageIsolation)` then `listen` and start schedulers (454-464); Supabase bucket auto-create **`public: true`** (470-495); prod keep-alive `SELECT 1` every 4 min and self-ping `/livez` every 10 min (519-532) to defeat Render free-tier sleep; graceful shutdown with 10 s force-exit (540-559).

---

## 4. Data layer

- Client: `pg` Pool, raw SQL everywhere (no ORM/query builder). `db/pool.ts` (273 L) builds two pools (real + demo) selected per request through `AsyncLocalStorage` (`runWithDatabaseEnvironment`, `getCurrentDatabaseContext`); `db/poolJsShim.cjs` for JS scripts; `utils/crud.ts` generic helper.
- Pool settings (`db/pool.ts:86-99`): `max` = `DB_POOL_MAX` / `DEMO_DB_POOL_MAX` (default **5**), `idleTimeoutMillis 60000`, `connectionTimeoutMillis` = `DB_CONNECTION_TIMEOUT_MS` (15000), `statement_timeout 10000`, `application_name nodbusiness-<env>-backend`, TLS `rejectUnauthorized: true` with optional CA file (`certs/prod-ca-2021.crt`), schema isolation via `options=-c search_path=<schema>,pg_catalog` in the URL (pool.ts:83). render.yaml says DATABASE_URL is the **Supabase transaction-mode pooler (6543)** — startup `options`/session settings behaviour through the pooler must be verified.
- Startup isolation check `verifySharedDatabaseIsolation()` (pool.ts:192) — refuses to start if real/demo share access.
- Transactions: no shared helper; manual `pool.connect()` + `BEGIN/COMMIT/ROLLBACK` in 25 files (99 sites) — routes: directOrders, referral, admin, giftCards, businessReviews, businessDelivery, businesses, devops, profilePartnerships, businessClasses, auth, orders, profiles, messages, social, products, returns, businessAppointments, wallet; lib: businessDeletion, subscriptionPayments, moderationRetention, appeals, moderation; services/orderInventory. Row locks `FOR UPDATE` / `SKIP LOCKED` used for wallets, bookings capacity, orders, deletions, appeals.
- Dynamic SQL: 42 `query(\`...${}...\`)` sites (search.ts 8, social 3, accountData 3, …). Interpolated fragments seen are server-built (sort whitelists `SORTS`/`TYPES` in search.ts:24-25, `realOnlyFilter`, column lists in orders.ts:250-256, `sp.${column}` subscriptionsEtb.ts:123) — each needs whitelist confirmation in audit.
- Migrations: `db/migrate-all.js` runner; files `migrate.js` + `migrate2.js … migrate115.js` = **113 files** (numbers 52 and 102 absent), numeric order; ledger table `migration_ledger` with checksum (edits to applied files are rejected), `pg_advisory_lock` single-runner (migrate-all.js:123,212). Two styles: **77 exported** `module.exports = async function migrateNN(pool)` and **36 legacy** side-effect scripts run as child processes. 52 files use explicit BEGIN; rollback is **forward-only, documented in header comments** (~50 mention rollback); `CREATE INDEX CONCURRENTLY` in only 2 files. ~120 distinct `CREATE TABLE` names, ~264 index statements. One-time data patches migrate83-85 also callable via `/api/internal/jobs`. Separate `migrate-demo.js` for demo schema.
- Seeds: 10 seed*.js (+ demo-fixtures.cjs); safety guards in `db/operationSafety.js` (tests: seedEnvironmentSafety, seedCleanupSafety).

---

## 5. Integrations (file paths)

| Integration | Files | Notes |
|---|---|---|
| Stripe (orders, wallet top-up, USD subscriptions) | lib/stripeClient.ts (client Map per key), routes/orders.ts:366,680 (webhook, `webhook_events` idempotency), routes/subscriptions.ts:158,302, routes/wallet.ts:296, lib/stripeSubscriptionPeriod.ts | Gated by `FF_STRIPE_PAYMENTS`, `requireIsolatedPaymentEnvironment`; render.yaml has Stripe keys commented out |
| Chapa (ETB) | lib/chapaClient.ts (HMAC-SHA256 `x-chapa-signature`, 10 s timeout + retry, sandbox mode `SANDBOX` key non-prod), lib/subscriptionPayments.ts, routes/subscriptionsEtb.ts:82 (webhook), :105 callback, :187/:204 sandbox pages; routes/orders.ts:716-736; routes/wallet.ts:172-224 | Public verify endpoints re-verify with Chapa; in-memory `sandboxPaid` Map (chapaClient.ts:179) |
| Postgres / Supabase | db/pool.ts, certs/, scripts/setup-supabase.js, verify-db.js | |
| Storage | middleware/upload.ts (Supabase Storage REST, Cloudflare R2 via S3Client, local disk fallback; multer memory/disk; magic-byte sniff `validateFileBytes`), lib/storedFiles.ts, lib/privateFiles.ts, lib/privateReceipts.ts, lib/chatMedia.ts, routes/upload.ts, routes/privateFiles.ts | Bucket auto-created public (index.ts:485) |
| Redis | lib/redis.ts (ioredis singleton; no-op fallback; 5-min quota cooldown; `redisTlsOptions`, `REDIS_TLS_REJECT_UNAUTHORIZED`), lib/rateLimitStore.ts, middleware/cache.ts, middleware/tierLimit.ts, middleware/auth.ts | REDIS_URL commented out in render.yaml:105 → production likely runs without Redis |
| Queues (BullMQ) | lib/queue.ts (email, notification, AI, webhook delivery 5 attempts exp backoff, usage recalc; producers only if `ENABLE_QUEUE_PRODUCERS` + prod; workers if `ENABLE_QUEUE_WORKERS`, concurrency 1) | Falls back to inline execution |
| Socket.IO | socket.ts (JWT handshake, revocation **fail-closed** :99, connectionStateRecovery 2 min, rooms for conversations & business tracking, optional Redis adapter `ENABLE_SOCKET_REDIS_ADAPTER`) | in-memory `lastTyping`, `socketUserCache` Maps |
| Email | utils/mailer.ts (Resend REST via fetch, else nodemailer SMTP, else console) | no fetch timeout |
| AI | lib/ai.ts (Gemini, OpenAI, Anthropic, Cloudflare Workers AI; primary + fallback, AbortSignal deadlines), lib/aiChatFormat, aiGuideFocus, aiGuidePrompt, aiWorkspaceContext, lib/copilot.ts (admin devops copilot), routes/ai.ts | |
| Web Push | lib/webPush.ts, routes/push.ts (VAPID_*) | |
| Telegram | routes/telegram.ts (`notifyUser`, HTML parse mode, no timeout), lib/alerts.ts (ops alerts) | Product titles interpolated into HTML messages (orders.ts:525,755) |
| Google Sign-In | routes/auth.ts:964-1200 (google-auth-library OAuth2Client ID token verify) | |
| Sentry | lib/sentry.ts (sendDefaultPii false, beforeSend/beforeSendSpan scrubbers, traces 0.2 prod), lib/errorCollector.ts | |
| External sources / proxy | services/proxyGateway.ts (SSRF check, `redirect: 'error'`, 10 s timeout, in-memory circuit breaker `failureCounts`), services/ssrfValidator.ts (DNS lookup + blocked ranges; resolve-then-fetch), services/credentialEncryption.ts (AES-256-GCM, EXTERNAL_API_ENCRYPTION_KEY), routes/externalSources.ts, routes/proxy.ts | |
| Outbound business webhooks | routes/businessWebhooks.ts, lib/queue.ts:326-343 (validateUrl + `redirect: 'error'`) | |
| Product barcode lookup / image import | lib/productLookup.ts (host allow-list, 8 s timeout), lib/barcode.ts, lib/clef.ts | |
| MFA | lib/mfa.ts, lib/totp.ts, lib/adminMfa.ts, routes/mfa.ts (AES-256-GCM key derived from MFA_ENCRYPTION_KEY **or JWT_SECRET**) | |
| Unsplash | not referenced in backend code (only a test + demo fixtures) | |
| Backups | scripts/backup-database.js (pg_dump → gzip → R2, hourly tick), backup-storage.js, verify-backup.js | |

---

## 6. Cross-cutting

- Logging: pino JSON in prod (pino-pretty in dev), `base {service, env}`, request id injected via `mixin()` from AsyncLocalStorage, `redact` paths for auth headers/cookies/passwords/tokens/otp/DOB/secret (lib/logger.ts), URL redaction lib/redact.ts. Some `console.*` remain (index.ts:80, migrations).
- Health: `/livez` (process), `/readyz` (DB with timeout + Redis status, 503 when not ready), `/health` & `/api/health` (lib/health.ts; provider details admin+MFA only), Docker HEALTHCHECK `/health`, Render `/livez`.
- Metrics: `/metrics` admin-only JSON of pool counts — no Prometheus/OTel. Telemetry ledger `lib/telemetry.ts` → `telemetry_events` table; `lib/errorCollector.ts` → `error_events`; devops console routes; `lib/scorecard.ts`; alerts via Telegram (`lib/alerts.ts`).
- Tracing: Sentry performance only (0.2 sample). X-Request-ID propagated in responses and auth error bodies (`request_id`).
- Config validation: ad-hoc `checkEnv()` in index.ts:132-202 + per-module checks; no schema. 104 distinct `process.env.*` names in code; `.env.example` lists only 19 names and `.env.production.example` 33 (e.g. JOBS_SECRET, DEMO_SESSION_SECRET, MFA_ENCRYPTION_KEY, API_PROXY_SECRET, CHAPA_WEBHOOK_SECRET, AI keys absent from templates; `__tests__/envReference.test.ts` exists for docs).
- Error shape: preferred `{ error, code, request_id }` via lib/apiError.ts (used by 18 route files); 565 raw `res.status(4xx).json({ error … })` sites, only 107 status+json calls carry `code`; 236 raw `res.status(500)`; 6 `{ message: … }` bodies; lib/response.ts `success/created/paginated` (`{data, meta}`) envelope **has 0 users**. Success bodies are bare arrays/objects per route.
- i18n of errors: none — English literal strings in handlers (no Accept-Language handling).
- Secrets: same `JWT_SECRET` signs access, refresh, MFA, Google-signup and appeal tokens (separated by `type`/`audience` claims), `jwt.verify` calls do **not pin `algorithms`** (middleware/auth.ts:262, routes/auth.ts:207,909,1155,1564,1640,1667, lib/appeals.ts:323). Demo tokens use DEMO_SESSION_SECRET (must differ from JWT_SECRET). OTP hashes salted with OTP_SALT. Refresh cookie httpOnly, secure in prod, SameSite from `refreshCookieSameSite()` (None in prod).

---

## 7. Scalability-relevant patterns

In-process state (per instance, not shared):
- middleware/auth.ts:52-54 `localUserCache` (30 s) and `localRevocationCache` (10 s), cap 5000 FIFO → bans/role changes/revocations can lag up to 30 s/10 s on other instances; revocation check **fails open** if Redis and Postgres both fail (auth.ts ~185).
- middleware/cache.ts:27 `_liveKeys` registry → `invalidateCache()` only deletes keys this instance wrote (cross-instance stale cache). Cache only used for signed-in Real users; non-`varyByUser` responses for signed-in users get `public` Cache-Control.
- middleware/tierLimit.ts:49,65 `localSubCache`, `localBizCache`; lib/featureFlags.ts:129 `localFlagCache`; lib/stripeClient.ts:3; lib/chapaClient.ts:179 `sandboxPaid`; routes/messages.ts:41 `memPresence`; socket.ts:59,78 `lastTyping`, `socketUserCache`; services/rateLimiter.ts:15 `fallbackStore`; services/proxyGateway.ts:143 circuit breaker `failureCounts`; all route-level express-rate-limit MemoryStores.
Singletons: Redis client (lib/redis.ts), pools (db/pool.ts), Socket.IO `ioInstance`, R2 S3Client, BullMQ queues.
In-process schedulers started on every instance at boot (index.ts:458-464): stories cleanup hourly (db/cleanupStories.ts:54, no `.unref()`), BullMQ workers, backup hourly tick (scripts/backup-database.js:453), showroom digests hourly (showroom-digests.js:156), subscription lifecycle (business-subscription-lifecycle.js:417), direct-order expiry + appointment reminders (lib/directOrderExpiry.ts:45), business deletions (lib/businessDeletion.ts:206, uses SKIP LOCKED). Each gated by `*_ENABLED` env vars. Cross-instance lease (`job_leases`) exists **only on the HTTP path** `POST /api/internal/jobs/:name` (routes/internalJobs.ts, driven by `.github/workflows/scheduled-jobs.yml` every 15 min); in-process timers rely on job idempotency.
Other timers: prod keep-alive DB ping 4 min + self-ping 10 min (index.ts:519-532), Redis recovery timer (lib/redis.ts:66).
File-system writes: local uploads when no cloud storage (middleware/upload.ts:372-389; prod boot refuses without cloud storage), `/app/uploads`, `/app/backups` (Dockerfile), backup temp gz files (scripts/backup-database.js:270-347), generate-api-docs output.
Startup: Supabase bucket creation and optional cache warm (`ENABLE_STARTUP_CACHE_WARM`) on boot.
DB pool default max 5 per instance; `statement_timeout` 10 s; search uses ILIKE '%term%' fallbacks and FTS (`to_tsquery`) on user_profiles/products/showrooms/posts (routes/search.ts:113-179); hard caps like `LIMIT 500` maps.ts:105, `LIMIT 200` stories/giftCards/devops/profilePartnerships.

---

## 8. Conventions and inconsistencies

Conventions: kebab-case URL segments; camelCase file names; routers export via both `export` and `module.exports =` (dual CJS/ESM style in nearly every TS file, e.g. middleware/auth.ts:419-424, lib/apiError.ts:98); routes loaded with `require()` in index.ts; UUID guarding via `lib/uuidParams.ts` / `isUuid` per router (e.g. businessRooms.ts:28-29); domain error codes in SCREAMING_SNAKE (`TOKEN_EXPIRED`, `FEATURE_DISABLED`, `WORKSPACE_SWITCH_REQUIRED`, `TEXT_TOO_LONG`, `PLATFORM_COLLECTION_RETIRED` 410); feature flags via `requireFeatureFlag()` (503) and `isEnabled()`; audit IDs in comments (F-0xx, NB-0xx, SEC-xx, TD-xxx).

Inconsistencies (cite):
- Error envelope mix: apiError helper vs raw `{error}` vs `{error, code}` vs `{message}`; `lib/response.ts` unused (§6). Example 403 without code: routes/businessRooms.ts:34 `res.status(403).json({ error: 'Forbidden' })` vs `apiError.forbidden`.
- Rate-limit store/skip: index.ts:274 Redis-capable, prod-only vs routes/directOrders.ts:65-70 memory + `isDev` vs routes/businessReviews.ts:30, messages.ts:44-47, products.ts:210, showrooms.ts:200 memory + `NODE_ENV==='test'` (active in dev) vs giftCards.ts:37-40 (no skip at all).
- `express-rate-limit` option name mix: `max` (directOrders, products, showrooms, tracking, businessReviews) vs `limit` (giftCards, messages).
- Pagination: OFFSET in admin, verification, businessReviews, devops, messages, products, businessAppointments, posts; cursor in admin, orders, messages, notifications, products, wallet, posts; no shared shape (`{items}`, bare arrays, `{apiKeys}` businessApiKeys.ts:65).
- Code style: routes/search.ts:110-179 dense minified one-liners vs formatted code elsewhere.
- Middleware ordering: some routes put limiter before auth (directOrders `guestLimiter, optionalAuth`), others after (`requireAuth, writeLimiter`).
- Two migration styles (legacy child-process vs exported), numbering gaps (52, 102), mixed transaction usage.
- Auth-token verify: demo verifies with `audience`; main access/refresh tokens no audience/issuer and no `algorithms` pin.
- `routes/businessApiKeys.ts`: `validateApiKey` defined/exported (line ~148) but file ends `module.exports = router` and **no route/middleware consumes business API keys** (grep: only businessApiKeys.ts and lib/businessDeletion.ts reference `business_api_keys`) — issued keys authenticate nothing.
- Header comment in index.ts:4-21 lists order "Real-mode filter" at step 5, but realMode actually runs after body parsing (index.ts:305).
- Env templates list far fewer variables than code reads (§6).
- jest 30 with ts-jest 29.

---

## 9. Test inventory

| Type | Location | Count | Runner |
|---|---|---|---|
| Unit | `__tests__/*.test.ts/js` | 90 | `npm run test:unit` (jest, mocked pool via test/helpers/setupTests.js) |
| Unit/legacy + property-based | `test/*.test.js` | 41 (8 `*.pbt.test.js` fast-check; 5 excluded from jest: e2e, api, presence, realtime_chat, profile_picture) | jest / node |
| Integration (supertest, mocked pool) | `test/integration` | 24 | jest |
| DB-backed (real Postgres) | `test/db/*.db.test.js` | 94 | `npm run test:db` (jest.db.config.js, 120 s timeout); CI `.github/workflows/ci.yml:101` |
| E2E | `test/e2e.test.js` (`npm test`, ci.yml:182), keploy.yml record/replay | 1 + keploy | node |
CI workflows touching backend: ci.yml, deploy.yml (migrations before deploy), db-migrate-to-supabase.yml, e2e-messaging.yml, restore-drill.yml, storage-backup.yml, scheduled-jobs.yml, supabase-keepalive.yml, onboarding.yml.

Areas with no direct test reference (by file path or API prefix; static grep, may miss indirect coverage): routes **polls**, **wishlists / price-alerts**, **suggestions**, **docs**, **proxy** route (service has pbt tests), **locations** (2 refs only), **rooms/returns/commission/hashtags/friends/business-api-keys** (≤5 refs each); lib **adminDeletionOverride** (db test exists by name), **adminMfa**, **apiError**, **appeals** (db test exists), **checkoutPricing**, **classes**, **frontendUrl**, **itemChoices** lib, **messaging** lib, **mfa** lib (db test exists), **newsletterSignups**, **personProfile**, **privateReceipts**, **productBusiness**, **productLimits**, **response**, **roomTypes**, **sandboxPage**, **slotAvailability**, **subscriptionPayments** (db test exists), **suggestionScore**, **tours**, **uuidParams**; middleware **apiVersion**, **platformCollectionRetired**, **realMode**. Socket.IO coverage: messagingSocket.db.test.js + excluded realtime_chat/presence runners. No load/performance tests, no contract/OpenAPI conformance beyond `__tests__/openapi.test.ts`, no authorization-matrix test across all 471 endpoints (route-ownership.test.js covers ownership for some).

---

## 10. Top 30 highest-risk files for a security/performance audit

1. routes/directOrders.ts (2544 L) — guest (optionalAuth) bookings/orders/enquiries, token links `/link/:token`, receipt upload, row locks; memory-store limiters.
2. routes/auth.ts (1684 L) — register/login/OTP/Google/MFA/refresh rotation/logout, cookies, account delete/export; jwt.verify without algorithm pin.
3. middleware/auth.ts — every protected route; per-pod caches, fail-open revocation fallback, age gates.
4. routes/messages.ts (1484 L) — 51 endpoints, attachments, conversation authorization, in-memory presence.
5. socket.ts — real-time auth, room joins (conversation/business tracking authorization), no per-event rate limiting beyond typing.
6. routes/orders.ts — Stripe webhook (raw body/idempotency), public Chapa verify, dynamic INSERT column list, Telegram HTML.
7. routes/wallet.ts — money balances, withdraw, Chapa verify/sandbox HTML, top-up crediting.
8. lib/subscriptionPayments.ts + routes/subscriptionsEtb.ts — Chapa webhook HMAC, activation, sandbox pay with return_url.
9. routes/subscriptions.ts — Stripe subscription webhook, plan changes.
10. lib/chapaClient.ts — signature verification, sandbox mode switch, in-memory sandbox state.
11. middleware/upload.ts — MIME/magic-byte validation, storage keys, public bucket, local disk, deletion by URL.
12. routes/upload.ts — authenticated uploads, single/multiple.
13. db/pool.ts — real/demo isolation via AsyncLocalStorage + search_path through transaction pooler; pool size 5.
14. middleware/demoEnvironment.ts — demo session cookie/JWT, origin check, environment switching.
15. routes/admin.ts — role changes, user delete/ban, verification, revenue, audit logs.
16. routes/devops.ts — admin console, public `POST /errors/report` (optionalAuth) ingestion, AI copilot.
17. services/ssrfValidator.ts — DNS resolve-then-fetch (rebinding/TOCTOU), blocked ranges.
18. services/proxyGateway.ts + routes/proxy.ts + routes/externalSources.ts — outbound fetch to user-supplied URLs, decrypted credentials, in-memory circuit breaker.
19. routes/businessWebhooks.ts + lib/queue.ts — outbound webhooks to user URLs, retries, BullMQ.
20. routes/search.ts — dynamic ORDER BY / filter fragments, ILIKE/FTS performance, people privacy.
21. routes/internalJobs.ts — JOBS_SECRET bearer, job leases, runs data-patch migrations on demand.
22. middleware/cache.ts — shared response cache keys, cross-user/public Cache-Control, per-pod invalidation.
23. lib/moderation.ts + lib/appeals.ts + routes/appeals.ts — unauthenticated email-OTP appeal flow, report handling.
24. routes/businessApiKeys.ts — key issuance with no consuming auth path; SHA-256 unsalted (acceptable for random keys).
25. lib/accountData.ts + lib/businessDeletion.ts — GDPR export/anonymization/deletion, dynamic SQL, scheduled deletion.
26. routes/sharePreview.ts — public HTML/meta + sitemap data (output encoding, enumeration).
27. lib/ai.ts + routes/ai.ts — third-party AI calls, prompt content from user data, per-user hourly limits, cost.
28. lib/mfa.ts / routes/mfa.ts — TOTP secret encryption key derived from JWT_SECRET fallback.
29. index.ts — middleware order, CSP prod-only, CORS no-origin allowed, rate-limit skip in non-prod, public bucket creation, keep-alive timers.
30. db/migrate-all.js + db/migrate*.js — 113 forward-only migrations, 36 legacy child-process style, few CONCURRENTLY indexes (lock risk on large tables).

(Endpoint table generator: /tmp/claude-0/s/704292731983/scratchpad/routes2.js.)
