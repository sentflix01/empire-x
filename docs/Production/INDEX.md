# Production notes — index

142 hand-written notes, frozen on 2026-12-09 (see [README](README.md)). The code wins over
any note; endpoints and auth are in the generated [API reference](../backend/API_REFERENCE.md).
Do not add pages here.

## backend/__tests__

- [Local development account bootstrap safety tests](backend/__tests__/createAdminSafety.test.md)
- [Development seed environment safety tests](backend/__tests__/seedEnvironmentSafety.test.md)

## backend/db

- [backend/db/clean-seed-data.js](backend/db/clean-seed-data.md)
- [backend/db/cleanup-demo](backend/db/cleanup-demo.md)
- [backend/db/cleanup-seed-data.js](backend/db/cleanup-seed-data.md)
- [Local development account bootstrap](backend/db/create-admin.md)
- [Deprecated account reset command](backend/db/fix-dev-accounts.md)
- [db/migrate-all.js - Migration Runner](backend/db/migrate-all.md)
- [backend/db/migrate-demo](backend/db/migrate-demo.md)
- [`backend/db/migrate46.js`](backend/db/migrate46.md)
- [db/migrate*.js - Schema Migrations Registry (47 files, grouped)](backend/db/migrations.md)
- [Database operation safety helpers](backend/db/operationSafety.md)
- [db/pool.ts - PostgreSQL Connection Pool](backend/db/pool.md)
- [Seed data cleanup compatibility command](backend/db/remove-faker-data.md)
- [Local development seed](backend/db/seed.md)

## backend

- [backend/index.ts — Server Entry Point](backend/index.md)

## backend/lib

- [lib/ai.ts - Multi-Provider AI Client](backend/lib/ai.md)
- [lib/apiError.ts - Standardized Error Responses](backend/lib/apiError.md)
- [lib/errorCollector.ts - Central Error Capture + DevOps Feed](backend/lib/errorCollector.md)
- [lib/featureFlags.ts - Runtime Feature Flags](backend/lib/featureFlags.md)
- [lib/frontendUrl.ts - Trusted Frontend URL Resolver](backend/lib/frontendUrl.md)
- [backend/lib/logger.ts — Structured Logging (Pino)](backend/lib/logger.md)
- [lib/queue.ts - BullMQ Job Queues](backend/lib/queue.md)
- [backend/lib/redis.ts — Redis Connection & No-Op Fallback](backend/lib/redis.md)
- [lib/response.ts - Success Response Helpers](backend/lib/response.md)
- [lib/sentry.ts - Error Tracking (Sentry)](backend/lib/sentry.md)
- [lib/suggestionScore.ts - Friend-Suggestion Scoring](backend/lib/suggestionScore.md)
- [lib/types.ts - Shared Backend Types](backend/lib/types.md)

## backend/middleware

- [middleware/apiVersion.ts - API Version Header](backend/middleware/apiVersion.md)
- [middleware/auth.ts - JWT Authentication Core](backend/middleware/auth.md)
- [middleware/cache.ts - Redis HTTP Response Cache](backend/middleware/cache.md)
- [middleware/httpLogger.ts - Request Logging](backend/middleware/httpLogger.md)
- [middleware/realMode.ts - Seed-Data Filter](backend/middleware/realMode.md)
- [middleware/requestId.ts - Request Correlation IDs](backend/middleware/requestId.md)
- [middleware/responseTime.ts - Timing Header](backend/middleware/responseTime.md)
- [middleware/upload.ts - File Upload Pipeline](backend/middleware/upload.md)

## backend/routes

- [backend/routes/admin.ts](backend/routes/admin.md)
- [backend/routes/ai.ts](backend/routes/ai.md)
- [backend/routes/auth.ts](backend/routes/auth.md)
- [backend/routes/businesses.ts](backend/routes/businesses.md)
- [backend/routes/cart.ts](backend/routes/cart.md)
- [backend/routes/commission.ts](backend/routes/commission.md)
- [backend/routes/coupons.ts](backend/routes/coupons.md)
- [backend/routes/delivery.ts](backend/routes/delivery.md)
- [backend/routes/devops.ts](backend/routes/devops.md)
- [backend/routes/docs.ts](backend/routes/docs.md)
- [backend/routes/externalSources.ts](backend/routes/externalSources.md)
- [backend/routes/flags.ts](backend/routes/flags.md)
- [backend/routes/friends.ts](backend/routes/friends.md)
- [backend/routes/hashtags.ts](backend/routes/hashtags.md)
- [backend/routes/maps.ts](backend/routes/maps.md)
- [backend/routes/messages.ts](backend/routes/messages.md)
- [backend/routes/moderation.ts](backend/routes/moderation.md)
- [backend/routes/notifications.ts](backend/routes/notifications.md)
- [backend/routes/orders.ts](backend/routes/orders.md)
- [backend/routes/polls.ts](backend/routes/polls.md)
- [backend/routes/posts.ts](backend/routes/posts.md)
- [backend/routes/products.ts](backend/routes/products.md)
- [backend/routes/profilePartnerships.ts](backend/routes/profilePartnerships.md)
- [backend/routes/profiles.ts](backend/routes/profiles.md)
- [backend/routes/proxy.ts](backend/routes/proxy.md)
- [backend/routes/push.ts](backend/routes/push.md)
- [backend/routes/referral.ts](backend/routes/referral.md)
- [backend/routes/returns.ts](backend/routes/returns.md)
- [backend/routes/reviews.ts](backend/routes/reviews.md)
- [backend/routes/saves.ts](backend/routes/saves.md)
- [backend/routes/search.ts](backend/routes/search.md)
- [backend/routes/showrooms.ts](backend/routes/showrooms.md)
- [backend/routes/stories.ts](backend/routes/stories.md)
- [backend/routes/suggestions.ts](backend/routes/suggestions.md)
- [backend/routes/telegram.ts](backend/routes/telegram.md)
- [backend/routes/trending.ts](backend/routes/trending.md)
- [backend/routes/upload.ts](backend/routes/upload.md)
- [backend/routes/variants.ts](backend/routes/variants.md)
- [backend/routes/verification.ts](backend/routes/verification.md)
- [backend/routes/wallet.ts](backend/routes/wallet.md)
- [backend/routes/wishlists.ts](backend/routes/wishlists.md)

## backend/scripts

- [scripts/backup-database.js - Automated DB Backups (TD-020)](backend/scripts/backup-database.md)
- [scripts/generate-api-docs.js - API Reference Generator (anti-drift)](backend/scripts/generate-api-docs.md)
- [scripts/reset-admin.js — Safe Local Admin Password Reset](backend/scripts/reset-admin.md)
- [scripts/setup-supabase.js - Storage Bucket Bootstrap](backend/scripts/setup-supabase.md)
- [scripts/verify-backup.js - Backup Restorability Proof](backend/scripts/verify-backup.md)
- [backend/scripts/verify-db](backend/scripts/verify-db.md)

## backend/services

- [services/credentialEncryption.ts - AES-256-GCM Credential Vault](backend/services/credentialEncryption.md)
- [services/proxyGateway.ts - The Secured Egress Gateway (Patent 4 core)](backend/services/proxyGateway.md)
- [services/rateLimiter.ts - Per-Tenant Section Quota](backend/services/rateLimiter.md)
- [services/ssrfValidator.ts - SSRF Protection](backend/services/ssrfValidator.md)

## backend/test

- [backend/test - Test Suite Overview (18 suites / 260 tests)](backend/test/overview.md)

## backend/utils

- [utils/crud.ts - Generic CRUD Helpers (SQL-Safety Core)](backend/utils/crud.md)
- [utils/mailer.ts - Transactional Email](backend/utils/mailer.md)

## frontend-next

- [frontend-next/app — Route Pages (grouped)](frontend-next/app-routes.md)
- [frontend-next — Architecture & Data Flow](frontend-next/architecture.md)
- [Grouped: components](frontend-next/components.md)
- [Config Files Grouped](frontend-next/configs.md)
- [e2e/ - Playwright End-to-End Suite (TD-003)](frontend-next/e2e.md)
- [Grouped: hooks](frontend-next/hooks.md)
- [Grouped: lib](frontend-next/lib.md)
- [next.config.ts - Next.js Configuration](frontend-next/next-config.md)
- [proxy.ts - Route Gating Middleware (Next 16)](frontend-next/proxy-ts.md)
- [Grouped: ui-primitives](frontend-next/ui-primitives.md)

## frontend-next/components

- [Grouped: components/analytics](frontend-next/components/analytics.md)
- [Grouped: components/profile](frontend-next/components/profile.md)

## frontend-next/components/profile

- [frontend-next/components/profile/ProfilePartnerships.tsx](frontend-next/components/profile/ProfilePartnerships.md)

## frontend-next/lib

- [frontend-next/lib/publicPaths](frontend-next/lib/publicPaths.md)

## frontend-next/views

- [frontend-next/views/AccountSettings.tsx](frontend-next/views/AccountSettings.md)
- [frontend-next/views/Admin.tsx](frontend-next/views/Admin.md)
- [frontend-next/views/Bookmarks.tsx](frontend-next/views/Bookmarks.md)
- [frontend-next/views/BusinessAnalytics.tsx](frontend-next/views/BusinessAnalytics.md)
- [frontend-next/views/BusinessCreate.tsx](frontend-next/views/BusinessCreate.md)
- [frontend-next/views/Businesses.tsx](frontend-next/views/Businesses.md)
- [Cart](frontend-next/views/Cart.md)
- [frontend-next/views/ChatRoom.tsx](frontend-next/views/ChatRoom.md)
- [frontend-next/views/CouponsManage.tsx](frontend-next/views/CouponsManage.md)
- [frontend-next/views/DevOps.tsx](frontend-next/views/DevOps.md)
- [frontend-next/views/Explore.tsx](frontend-next/views/Explore.md)
- [ForgotPassword](frontend-next/views/ForgotPassword.md)
- [frontend-next/views/Friends.tsx](frontend-next/views/Friends.md)
- [frontend-next/views/HashtagFeed.tsx](frontend-next/views/HashtagFeed.md)
- [frontend-next/views/Home.tsx](frontend-next/views/Home.md)
- [Login](frontend-next/views/Login.md)
- [frontend-next/views/Marketplace.tsx](frontend-next/views/Marketplace.md)
- [frontend-next/views/Messages.tsx](frontend-next/views/Messages.md)
- [frontend-next/views/NearbyMap.tsx](frontend-next/views/NearbyMap.md)
- [frontend-next/views/Notifications.tsx](frontend-next/views/Notifications.md)
- [frontend-next/views/Onboarding.tsx](frontend-next/views/Onboarding.md)
- [frontend-next/views/Orders.tsx](frontend-next/views/Orders.md)
- [frontend-next/views/PrivacyAndSecurity.tsx](frontend-next/views/PrivacyAndSecurity.md)
- [frontend-next/views/ProductCreate.tsx](frontend-next/views/ProductCreate.md)
- [frontend-next/views/ProductDetail.tsx](frontend-next/views/ProductDetail.md)
- [frontend-next/views/Profile.tsx](frontend-next/views/Profile.md)
- [frontend-next/views/ProfileEdit.tsx](frontend-next/views/ProfileEdit.md)
- [frontend-next/views/Referral.tsx](frontend-next/views/Referral.md)
- [Register](frontend-next/views/Register.md)
- [ResetPassword](frontend-next/views/ResetPassword.md)
- [frontend-next/views/Search.tsx](frontend-next/views/Search.md)
- [frontend-next/views/ServiceAgreement.tsx](frontend-next/views/ServiceAgreement.md)
- [frontend-next/views/ShowroomCreate.tsx](frontend-next/views/ShowroomCreate.md)
- [frontend-next/views/ShowroomView.tsx](frontend-next/views/ShowroomView.md)
- [ShowroomWizard](frontend-next/views/ShowroomWizard.md)
- [frontend-next/views/Showrooms.tsx](frontend-next/views/Showrooms.md)
- [frontend-next/views/Stories.tsx](frontend-next/views/Stories.md)
- [frontend-next/views/Wallet.tsx](frontend-next/views/Wallet.md)
