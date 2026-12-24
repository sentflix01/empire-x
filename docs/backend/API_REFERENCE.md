# Nodbusiness — API Reference

> **AUTO-GENERATED** from the route sources by `backend/scripts/generate-api-docs.js`.
> Do not hand-edit. After any route change run `npm run docs:api` (in `backend/`)
> and commit the regenerated file in the same PR.
> Endpoints: **571** across **67** mounted modules · Generated: 2026-12-24

| Legend | Meaning |
|---|---|
| 🔒 auth | Valid access token required (`requireAuth`) |
| 👑 admin | Admin role required (`requireAuth` + `requireAdmin`) |
| ⚪ optional | Token personalizes the response when present |
| 🌐 public | No token required |

### Errors

Every error is JSON with an `error` field. Three shapes are in use (counted from the route sources at generation time):

| Shape | Example | Where | Count |
|---|---|---|---|
| A, standard | `{ "error": "Order not found", "code": "NOT_FOUND", "request_id": "…" }` | `lib/apiError.ts` helpers, sign-in checks, some handlers | 594 helper calls + 144 direct |
| B, message only | `{ "error": "Forbidden" }` | older handlers that write `res.status(…).json` directly | 715 |
| C, code in `error` | `{ "error": "messages_not_allowed", "code": "MESSAGES_NOT_ALLOWED", "message": "…" }` | a few handlers that also return a readable `message` | 64 |

Direct `res.status(4xx/5xx).json` calls in routes: 923. Clients should show `message` when `error` is a snake_case code, else `error`, and branch on `code` when present (`frontend-next/lib/apiErrorMessage.ts` does this). New code uses shape A; `backend/__tests__/errorEnvelope.test.ts` fails when the number of direct calls grows (audit NB-050). Common codes: `422 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `429 RATE_LIMITED`, `500 INTERNAL_ERROR`. Every response also carries `API-Version: 1`.

Sign-in failures (`requireAuth`, `requireAdmin`) use the same shape with these codes: `401 UNAUTHORIZED` (no token), `401 INVALID_TOKEN`, `401 TOKEN_EXPIRED` (refresh and retry), `401 TOKEN_REVOKED`, `401 USER_NOT_FOUND`, `403 ACCOUNT_SUSPENDED`, `403 ADMIN_REQUIRED`, `403 MFA_SETUP_REQUIRED`, and `503 AUTH_UNAVAILABLE` when the check itself fails on the server (for example the database is unavailable); the session is still good, so retry rather than sign out. `optionalAuth` continues as a guest for a missing or bad token but answers the same `503 AUTH_UNAVAILABLE` when a token was sent and the check fails.

### Rate limits

Over a limit the API answers `429` with `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` headers (`standardHeaders: true`, IETF draft 6) and `{ "error": "…", "code": "RATE_LIMITED" }`. Counts are shared through Redis when it is configured, otherwise per instance (`lib/rateLimitStore.ts`). Client addresses come from the trusted proxy header only when `API_PROXY_SECRET` is set (`/health` shows it to admins).

| Path or action | Limit | Counted |
|---|---|---|
| `/api/` | 500 per 15 minutes | per client address (every API path) |
| `/api/auth/login` | 20 per 15 minutes | per client address |
| `/api/auth/login-code` | 10 per 15 minutes | per client address |
| `/api/auth/register` | 20 per 15 minutes | per client address |
| `/api/auth/demo` | 10 per 15 minutes | per client address |
| `/api/auth/google` | 20 per 15 minutes | per client address |
| `/api/auth/verify-otp` | 10 per 15 minutes | per client address |
| `/api/auth/resend-otp` | 5 per 15 minutes | per client address |
| `/api/auth/forgot-password` | 5 per 15 minutes | per client address |
| `/api/auth/reset-password` | 10 per 15 minutes | per client address |
| `/api/auth/change-password` | 10 per 15 minutes | per client address |
| `/api/auth/refresh` | 60 per 15 minutes | per client address |
| `/api/auth/mfa` | 20 per 15 minutes | per client address |
| `/api/appeals/start` | 10 per 15 minutes | per client address |
| `/api/appeals/verify` | 20 per 15 minutes | per client address |
| `/api/coupons/validate` | 30 per 15 minutes | per client address |
| `/api/vitals` | 60 per 15 minutes | per client address |
| `/uploads` | 3000 per 15 minutes | per client address |
| posts (`lib/perUserLimit.ts`) | 30 per hour | per signed-in person |
| comments (`lib/perUserLimit.ts`) | 60 per hour | per signed-in person |
| reactions (`lib/perUserLimit.ts`) | 300 per hour | per signed-in person |
| follows (`lib/perUserLimit.ts`) | 60 per hour | per signed-in person |

Routes with their own limiters as well: `businessReviews.ts`, `businesses.ts`, `directOrders.ts`, `giftCards.ts`, `messages.ts`, `orders.ts`, `products.ts`, `showrooms.ts`, `telegram.ts`, `tracking.ts`, `verification.ts`, `wallet.ts`. Their limits are in each file.

### Pagination

List endpoints cap the page size: a requested `limit` above the endpoint's maximum (often 100) is lowered to it. Two styles are in use:

- **Cursor** (`?limit=&cursor=`, the response carries `next_cursor`, `null` on the last page; pass it back as `cursor`): `admin.ts`, `notifications.ts`, `orders.ts`, `posts.ts`, `products.ts`.
- **Offset** (`?limit=&offset=`, the response is the page; ask for the next until it is shorter than `limit`): `admin.ts`, `appeals.ts`, `businessReviews.ts`, `moderation.ts`.

The files are found by the generator (handlers that read `cursor` or `offset` from the query); an endpoint's own section and handler give its maximum.

## Contents
- [`admin`](#admin--admin) (26)
- [`ai`](#ai--ai) (4)
- [`appeals`](#appeals--appeals-against-moderation-decisions-audit-nb-012) (6)
- [`auth`](#auth--authentication-endpoints) (29)
- [`businessApiKeys`](#businessapikeys--business-api-key-management) (3)
- [`businessAppointments`](#businessappointments--bookable-services-weekly-hours-and-the) (14)
- [`businessClasses`](#businessclasses--a-schools-course-intakes-and-classes-with-a) (4)
- [`businessDeliveries`](#businessdeliveries--parcel-tracking-by-reference-number) (4)
- [`businessDelivery`](#businessdelivery--a-businesss-pickup-and-delivery-choices) (2)
- [`businesses`](#businesses--businesses) (15)
- [`businessReviews`](#businessreviews--reviews-of-a-business-by-verified-customers) (5)
- [`businessRooms`](#businessrooms--a-businesss-room-types-and-its-bookings-calendar) (5)
- [`businessTours`](#businesstours--a-businesss-tours-and-their-departure-dates) (7)
- [`businessWebhooks`](#businesswebhooks--business-webhook-management) (4)
- [`cart`](#cart--cart) (5)
- [`commission`](#commission--platform-commission-tracking) (2)
- [`coupons`](#coupons--coupons) (6)
- [`delivery`](#delivery--delivery) (2)
- [`devops`](#devops--devops) (19)
- [`directOrders`](#directorders--buy-by-paying-the-seller-directly-guest-or-signed-in) (39)
- [`docs`](#docs--docs) (1)
- [`externalSources`](#externalsources--external-data-sources) (9)
- [`feed`](#feed--the-business-feed-built-on-the-server) (1)
- [`flags`](#flags--flags) (74)
- [`friends`](#friends--friends) (1)
- [`giftCards`](#giftcards--gift-cards-and-packages-a-business-sells-beauty-) (7)
- [`hashtags`](#hashtags--hashtags) (3)
- [`index`](#index--server-endpoints-indexts) (6)
- [`internalJobs`](#internaljobs--run-scheduled-jobs-on-request) (1)
- [`locations`](#locations--live-gps-location-for-enterprise-businesses) (2)
- [`maps`](#maps--maps) (2)
- [`messages`](#messages--conversations-and-real-time-messaging) (51)
- [`mfa`](#mfa--managing-two-factor-sign-in-audit-f-017-mounted-at) (5)
- [`moderation`](#moderation--reports-and-the-moderation-queue) (4)
- [`notifications`](#notifications--notifications) (7)
- [`orders`](#orders--orders-stripe--chapa-payments-webhooks) (10)
- [`polls`](#polls--polls) (2)
- [`posts`](#posts--social-feed-posts) (19)
- [`privateFiles`](#privatefiles--get-apiprivate-filesexpiressignature--local-development-only) (1)
- [`products`](#products--marketplace-products) (10)
- [`profilePartnerships`](#profilepartnerships--profilepartnerships) (10)
- [`profiles`](#profiles--profiles) (11)
- [`proxy`](#proxy--public-proxy-route) (1)
- [`publishAcknowledgements`](#publishacknowledgements--before-you-publish-owner-decision) (2)
- [`push`](#push--push) (4)
- [`referral`](#referral--referral) (3)
- [`returns`](#returns--returns) (6)
- [`reviews`](#reviews--reviews) (5)
- [`rooms`](#rooms--availability-per-night-and-closed-nights-for-a-room-type) (2)
- [`salesSummary`](#salessummary--totals-for-business-analytics-get-apiorderssales-summary) (1)
- [`saves`](#saves--saves) (4)
- [`search`](#search--cross-entity-full-text-search) (1)
- [`sharePreview`](#sharepreview--link-preview-data-for-shared-business-and-product-links) (4)
- [`showrooms`](#showrooms--showrooms) (15)
- [`social`](#social--how-you-relate-to-another-person-and-your-privacy) (10)
- [`stories`](#stories--stories) (8)
- [`subscriptions`](#subscriptions--business-subscription-lifecycle) (6)
- [`subscriptionsEtb`](#subscriptionsetb--prepaid-etb-subscriptions-through-chapa-phase-1) (10)
- [`suggestions`](#suggestions--suggestions) (2)
- [`telegram`](#telegram--telegram) (8)
- [`tracking`](#tracking--public-parcel-tracking-transport--logistics-audit-f-003) (1)
- [`trending`](#trending--trending) (2)
- [`upload`](#upload--upload) (2)
- [`variants`](#variants--variants) (4)
- [`verification`](#verification--verification) (9)
- [`wallet`](#wallet--wallet-management) (9)
- [`wishlists`](#wishlists--wishlists) (14)


## admin — admin

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/admin/stats` | 👑 admin | routes/admin.ts:42 |
| `GET` | `/api/admin/users` | 👑 admin | routes/admin.ts:70 |
| `PUT` | `/api/admin/users/:id/role` | 👑 admin | routes/admin.ts:103 |
| `DELETE` | `/api/admin/users/:id` | 👑 admin | routes/admin.ts:142 |
| `POST` | `/api/admin/users/:id/ban` | 👑 admin | routes/admin.ts:222 |
| `POST` | `/api/admin/users/:id/unban` | 👑 admin | routes/admin.ts:234 |
| `GET` | `/api/admin/verifications` | 👑 admin | routes/admin.ts:249 |
| `POST` | `/api/admin/verifications/:userId` | 👑 admin | routes/admin.ts:264 |
| `DELETE` | `/api/admin/verifications/:userId` | 👑 admin | routes/admin.ts:297 |
| `GET` | `/api/admin/business-deletions` | 👑 admin | routes/admin.ts:314 |
| `POST` | `/api/admin/business-deletions/:id/approve` | 👑 admin | routes/admin.ts:346 |
| `POST` | `/api/admin/business-deletions/:id/reject` | 👑 admin | routes/admin.ts:354 |
| `GET` | `/api/admin/posts` | 👑 admin | routes/admin.ts:365 |
| `DELETE` | `/api/admin/posts/:id` | 👑 admin | routes/admin.ts:400 |
| `GET` | `/api/admin/products` | 👑 admin | routes/admin.ts:410 |
| `DELETE` | `/api/admin/products/:id` | 👑 admin | routes/admin.ts:424 |
| `GET` | `/api/admin/showrooms` | 👑 admin | routes/admin.ts:433 |
| `POST` | `/api/admin/showrooms/:id/takedown` | 👑 admin | routes/admin.ts:464 |
| `POST` | `/api/admin/showrooms/:id/restore` | 👑 admin | routes/admin.ts:481 |
| `GET` | `/api/admin/enterprise` | 👑 admin | routes/admin.ts:503 |
| `PUT` | `/api/admin/enterprise/:id` | 👑 admin | routes/admin.ts:509 |
| `DELETE` | `/api/admin/enterprise/:id` | 👑 admin | routes/admin.ts:521 |
| `GET` | `/api/admin/orders` | 👑 admin | routes/admin.ts:530 |
| `PUT` | `/api/admin/users/:id/verify` | 👑 admin | routes/admin.ts:548 |
| `GET` | `/api/admin/stats/revenue` | 👑 admin | routes/admin.ts:557 |
| `GET` | `/api/admin/audit-logs` | 👑 admin | routes/admin.ts:577 |

## ai — ai

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/ai/status` | 🌐 public | routes/ai.ts:36 |
| `POST` | `/api/ai/generate-description` | 🔒 auth | routes/ai.ts:62 |
| `POST` | `/api/ai/chat` | 🔒 auth | routes/ai.ts:186 |
| `POST` | `/api/ai/chat/stream` | 🔒 auth | routes/ai.ts:212 |

## appeals — appeals against moderation decisions (audit NB-012).

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/appeals/mine` | 🌐 public | routes/appeals.ts:62 |
| `POST` | `/api/appeals/` | 🌐 public | routes/appeals.ts:69 |
| `POST` | `/api/appeals/start` | 🌐 public | routes/appeals.ts:77 |
| `POST` | `/api/appeals/verify` | 🌐 public | routes/appeals.ts:89 |
| `GET` | `/api/appeals/queue` | 👑 admin | routes/appeals.ts:101 |
| `POST` | `/api/appeals/:id/decide` | 👑 admin | routes/appeals.ts:112 |

## auth — Authentication endpoints

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/auth/register` | 🌐 public | routes/auth.ts:335 |
| `POST` | `/api/auth/verify-otp` | 🌐 public | routes/auth.ts:446 |
| `POST` | `/api/auth/resend-otp` | 🌐 public | routes/auth.ts:522 |
| `POST` | `/api/auth/demo` | 🌐 public | routes/auth.ts:559 |
| `POST` | `/api/auth/demo/exit` | 🌐 public | routes/auth.ts:628 |
| `POST` | `/api/auth/demo/reset` | 🌐 public | routes/auth.ts:648 |
| `POST` | `/api/auth/workspace` | 🔒 auth | routes/auth.ts:666 |
| `POST` | `/api/auth/onboarding-mode` | 🌐 public | routes/auth.ts:672 |
| `POST` | `/api/auth/login-code` | 🌐 public | routes/auth.ts:743 |
| `POST` | `/api/auth/login-code/verify` | 🌐 public | routes/auth.ts:777 |
| `POST` | `/api/auth/login` | 🌐 public | routes/auth.ts:831 |
| `POST` | `/api/auth/mfa/verify` | 🌐 public | routes/auth.ts:957 |
| `GET` | `/api/auth/step-up` | 🔒 auth | routes/auth.ts:1040 |
| `POST` | `/api/auth/step-up/email-code` | 🔒 auth | routes/auth.ts:1052 |
| `POST` | `/api/auth/step-up` | 🔒 auth | routes/auth.ts:1077 |
| `POST` | `/api/auth/google/nonce` | 🌐 public | routes/auth.ts:1136 |
| `POST` | `/api/auth/google` | 🌐 public | routes/auth.ts:1150 |
| `POST` | `/api/auth/google/complete` | 🌐 public | routes/auth.ts:1337 |
| `POST` | `/api/auth/confirm-age` | 🔒 auth | routes/auth.ts:1400 |
| `GET` | `/api/auth/me` | 🔒 auth | routes/auth.ts:1466 |
| `GET` | `/api/auth/me/export` | 🔒 auth | routes/auth.ts:1517 |
| `DELETE` | `/api/auth/me` | 🔒 auth | routes/auth.ts:1530 |
| `POST` | `/api/auth/forgot-password` | 🌐 public | routes/auth.ts:1589 |
| `POST` | `/api/auth/reset-password` | 🌐 public | routes/auth.ts:1625 |
| `PUT` | `/api/auth/update-name` | 🔒 auth | routes/auth.ts:1676 |
| `PUT` | `/api/auth/change-password` | 🔒 auth | routes/auth.ts:1698 |
| `POST` | `/api/auth/refresh` | 🌐 public | routes/auth.ts:1737 |
| `POST` | `/api/auth/logout` | 🌐 public | routes/auth.ts:1862 |
| `POST` | `/api/auth/logout-all` | 🔒 auth | routes/auth.ts:1902 |

## businessApiKeys — Business API key management

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/business-api-keys/` | 🔒 auth | routes/businessApiKeys.ts:54 |
| `POST` | `/api/business-api-keys/` | 🔒 auth | routes/businessApiKeys.ts:80 |
| `DELETE` | `/api/business-api-keys/:id` | 🔒 auth | routes/businessApiKeys.ts:119 |

## businessAppointments — bookable services, weekly hours and the

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/services` | ⚪ optional | routes/businessAppointments.ts:179 |
| `POST` | `/api/businesses/:businessId/services` | 🔒 auth | routes/businessAppointments.ts:213 |
| `PUT` | `/api/businesses/:businessId/services/:serviceId` | 🔒 auth | routes/businessAppointments.ts:237 |
| `DELETE` | `/api/businesses/:businessId/services/:serviceId` | 🔒 auth | routes/businessAppointments.ts:264 |
| `GET` | `/api/businesses/:businessId/services/:serviceId/slots` | ⚪ optional | routes/businessAppointments.ts:281 |
| `GET` | `/api/businesses/:businessId/availability` | 🔒 auth | routes/businessAppointments.ts:326 |
| `PUT` | `/api/businesses/:businessId/availability` | 🔒 auth | routes/businessAppointments.ts:334 |
| `POST` | `/api/businesses/:businessId/availability/blocks` | 🔒 auth | routes/businessAppointments.ts:368 |
| `DELETE` | `/api/businesses/:businessId/availability/blocks/:blockId` | 🔒 auth | routes/businessAppointments.ts:386 |
| `GET` | `/api/businesses/:businessId/appointments` | 🔒 auth | routes/businessAppointments.ts:398 |
| `GET` | `/api/businesses/:businessId/staff` | 🔒 auth | routes/businessAppointments.ts:486 |
| `POST` | `/api/businesses/:businessId/staff` | 🔒 auth | routes/businessAppointments.ts:494 |
| `PUT` | `/api/businesses/:businessId/staff/:staffId` | 🔒 auth | routes/businessAppointments.ts:529 |
| `DELETE` | `/api/businesses/:businessId/staff/:staffId` | 🔒 auth | routes/businessAppointments.ts:562 |

## businessClasses — a school's course intakes and classes with a

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/classes/` | ⚪ optional | routes/businessClasses.ts:51 |
| `POST` | `/api/businesses/:businessId/classes/` | 🔒 auth | routes/businessClasses.ts:67 |
| `PUT` | `/api/businesses/:businessId/classes/:classId` | 🔒 auth | routes/businessClasses.ts:89 |
| `DELETE` | `/api/businesses/:businessId/classes/:classId` | 🔒 auth | routes/businessClasses.ts:152 |

## businessDeliveries — parcel tracking by reference number

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/deliveries/` | 🔒 auth | routes/businessDeliveries.ts:51 |
| `POST` | `/api/businesses/:businessId/deliveries/` | 🔒 auth | routes/businessDeliveries.ts:62 |
| `PUT` | `/api/businesses/:businessId/deliveries/:deliveryId` | 🔒 auth | routes/businessDeliveries.ts:103 |
| `DELETE` | `/api/businesses/:businessId/deliveries/:deliveryId` | 🔒 auth | routes/businessDeliveries.ts:129 |

## businessDelivery — a business's pickup and delivery choices.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/delivery/` | 🔒 auth | routes/businessDelivery.ts:71 |
| `PUT` | `/api/businesses/:businessId/delivery/` | 🔒 auth | routes/businessDelivery.ts:81 |

## businesses — businesses

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/` | ⚪ optional | routes/businesses.ts:151 |
| `GET` | `/api/businesses/mine/overview` | 🔒 auth | routes/businesses.ts:175 |
| `GET` | `/api/businesses/:id` | ⚪ optional | routes/businesses.ts:185 |
| `POST` | `/api/businesses/` | 🔒 auth | routes/businesses.ts:197 |
| `PUT` | `/api/businesses/:id` | 🔒 auth | routes/businesses.ts:234 |
| `DELETE` | `/api/businesses/:id` | 🔒 auth | routes/businesses.ts:262 |
| `GET` | `/api/businesses/:id/deletion` | 🔒 auth | routes/businesses.ts:319 |
| `POST` | `/api/businesses/:id/deletion-requests` | 🔒 auth | routes/businesses.ts:341 |
| `POST` | `/api/businesses/:id/deletion-requests/cancel` | 🔒 auth | routes/businesses.ts:381 |
| `GET` | `/api/businesses/:id/closing-notice` | 🌐 public | routes/businesses.ts:396 |
| `GET` | `/api/businesses/:id/payment-accounts` | 🔒 auth | routes/businesses.ts:453 |
| `POST` | `/api/businesses/:id/payment-accounts` | 🔒 auth | routes/businesses.ts:461 |
| `PUT` | `/api/businesses/:id/payment-accounts/:accountId` | 🔒 auth | routes/businesses.ts:479 |
| `DELETE` | `/api/businesses/:id/payment-accounts/:accountId` | 🔒 auth | routes/businesses.ts:501 |
| `GET` | `/api/businesses/:id/checkout-info` | ⚪ optional | routes/businesses.ts:515 |

## businessReviews — Reviews of a business by verified customers.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/reviews/` | ⚪ optional | routes/businessReviews.ts:70 |
| `GET` | `/api/businesses/:businessId/reviews/mine` | 🔒 auth | routes/businessReviews.ts:98 |
| `POST` | `/api/businesses/:businessId/reviews/` | 🔒 auth | routes/businessReviews.ts:115 |
| `DELETE` | `/api/businesses/:businessId/reviews/:reviewId` | 🔒 auth | routes/businessReviews.ts:161 |
| `PUT` | `/api/businesses/:businessId/reviews/:reviewId/status` | 👑 admin | routes/businessReviews.ts:176 |

## businessRooms — a business's room types and its bookings calendar.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/rooms/` | ⚪ optional | routes/businessRooms.ts:40 |
| `POST` | `/api/businesses/:businessId/rooms/` | 🔒 auth | routes/businessRooms.ts:84 |
| `PUT` | `/api/businesses/:businessId/rooms/:roomId` | 🔒 auth | routes/businessRooms.ts:109 |
| `DELETE` | `/api/businesses/:businessId/rooms/:roomId` | 🔒 auth | routes/businessRooms.ts:136 |
| `GET` | `/api/businesses/:businessId/rooms/bookings` | 🔒 auth | routes/businessRooms.ts:151 |

## businessTours — a business's tours and their departure dates

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/tours/` | ⚪ optional | routes/businessTours.ts:54 |
| `POST` | `/api/businesses/:businessId/tours/` | 🔒 auth | routes/businessTours.ts:80 |
| `PUT` | `/api/businesses/:businessId/tours/:tourId` | 🔒 auth | routes/businessTours.ts:101 |
| `DELETE` | `/api/businesses/:businessId/tours/:tourId` | 🔒 auth | routes/businessTours.ts:121 |
| `POST` | `/api/businesses/:businessId/tours/:tourId/departures` | 🔒 auth | routes/businessTours.ts:137 |
| `PUT` | `/api/businesses/:businessId/tours/:tourId/departures/:departureId` | 🔒 auth | routes/businessTours.ts:162 |
| `DELETE` | `/api/businesses/:businessId/tours/:tourId/departures/:departureId` | 🔒 auth | routes/businessTours.ts:194 |

## businessWebhooks — Business webhook management

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/business-webhooks/` | 🔒 auth | routes/businessWebhooks.ts:57 |
| `POST` | `/api/business-webhooks/` | 🔒 auth | routes/businessWebhooks.ts:81 |
| `PUT` | `/api/business-webhooks/:id` | 🔒 auth | routes/businessWebhooks.ts:136 |
| `DELETE` | `/api/business-webhooks/:id` | 🔒 auth | routes/businessWebhooks.ts:231 |

## cart — cart

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/cart/` | 🔒 auth | routes/cart.ts:10 |
| `POST` | `/api/cart/add` | 🔒 auth | routes/cart.ts:28 |
| `PUT` | `/api/cart/:itemId` | 🔒 auth | routes/cart.ts:60 |
| `DELETE` | `/api/cart/:itemId` | 🔒 auth | routes/cart.ts:82 |
| `DELETE` | `/api/cart/` | 🔒 auth | routes/cart.ts:89 |

## commission — Platform commission tracking

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/commission/my-commissions` | 🔒 auth | routes/commission.ts:19 |
| `GET` | `/api/commission/admin/summary` | 👑 admin | routes/commission.ts:30 |

## coupons — coupons

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/coupons/` | 🔒 auth | routes/coupons.ts:13 |
| `GET` | `/api/coupons/mine` | 🔒 auth | routes/coupons.ts:42 |
| `POST` | `/api/coupons/validate` | 🌐 public | routes/coupons.ts:49 |
| `POST` | `/api/coupons/use` | 🔒 auth | routes/coupons.ts:79 |
| `PATCH` | `/api/coupons/:id/toggle` | 🔒 auth | routes/coupons.ts:85 |
| `DELETE` | `/api/coupons/:id` | 🔒 auth | routes/coupons.ts:96 |

## delivery — delivery

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/delivery/order/:orderId` | 🔒 auth | routes/delivery.ts:14 |
| `POST` | `/api/delivery/` | 🔒 auth | routes/delivery.ts:46 |

## devops — devops

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/devops/` | 👑 admin | routes/devops.ts:24 |
| `GET` | `/api/devops/stats` | 👑 admin | routes/devops.ts:32 |
| `POST` | `/api/devops/` | 👑 admin | routes/devops.ts:47 |
| `PUT` | `/api/devops/:id` | 👑 admin | routes/devops.ts:71 |
| `DELETE` | `/api/devops/:id` | 👑 admin | routes/devops.ts:94 |
| `GET` | `/api/devops/errors` | 👑 admin | routes/devops.ts:112 |
| `GET` | `/api/devops/errors/stats` | 👑 admin | routes/devops.ts:140 |
| `PATCH` | `/api/devops/errors/:id/resolve` | 👑 admin | routes/devops.ts:174 |
| `PUT` | `/api/devops/errors/:id/resolve` | 👑 admin | routes/devops.ts:175 |
| `PATCH` | `/api/devops/errors/resolve-all` | 👑 admin | routes/devops.ts:177 |
| `POST` | `/api/devops/errors/:id/to-ticket` | 👑 admin | routes/devops.ts:194 |
| `POST` | `/api/devops/errors/report` | ⚪ optional | routes/devops.ts:242 |
| `GET` | `/api/devops/versions` | 👑 admin | routes/devops.ts:275 |
| `PUT` | `/api/devops/versions` | 👑 admin | routes/devops.ts:282 |
| `PUT` | `/api/devops/versions/:version` | 👑 admin | routes/devops.ts:296 |
| `GET` | `/api/devops/health-summary` | 👑 admin | routes/devops.ts:320 |
| `GET` | `/api/devops/telemetry` | 👑 admin | routes/devops.ts:339 |
| `POST` | `/api/devops/copilot` | 👑 admin | routes/devops.ts:490 |
| `GET` | `/api/devops/scorecard` | 👑 admin | routes/devops.ts:513 |

## directOrders — Buy by paying the seller directly (guest or signed in).

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/direct-orders/checkout-info` | ⚪ optional | routes/directOrders.ts:102 |
| `POST` | `/api/direct-orders/requests` | ⚪ optional | routes/directOrders.ts:234 |
| `POST` | `/api/direct-orders/bookings` | ⚪ optional | routes/directOrders.ts:340 |
| `POST` | `/api/direct-orders/tour-bookings` | ⚪ optional | routes/directOrders.ts:474 |
| `POST` | `/api/direct-orders/` | ⚪ optional | routes/directOrders.ts:734 |
| `POST` | `/api/direct-orders/cart` | ⚪ optional | routes/directOrders.ts:747 |
| `POST` | `/api/direct-orders/quote` | ⚪ optional | routes/directOrders.ts:772 |
| `GET` | `/api/direct-orders/:id/items` | 🔒 auth | routes/directOrders.ts:806 |
| `GET` | `/api/direct-orders/link/:token` | 🌐 public | routes/directOrders.ts:835 |
| `POST` | `/api/direct-orders/link/:token/report-payment` | 🌐 public | routes/directOrders.ts:873 |
| `POST` | `/api/direct-orders/:id/report-payment` | 🔒 auth | routes/directOrders.ts:881 |
| `POST` | `/api/direct-orders/:id/confirm-payment` | 🔒 auth | routes/directOrders.ts:891 |
| `POST` | `/api/direct-orders/:id/reject-payment` | 🔒 auth | routes/directOrders.ts:918 |
| `GET` | `/api/direct-orders/menu/times` | 🌐 public | routes/directOrders.ts:955 |
| `POST` | `/api/direct-orders/menu/quote` | ⚪ optional | routes/directOrders.ts:969 |
| `POST` | `/api/direct-orders/menu` | ⚪ optional | routes/directOrders.ts:987 |
| `POST` | `/api/direct-orders/catering` | ⚪ optional | routes/directOrders.ts:1141 |
| `POST` | `/api/direct-orders/event-request` | ⚪ optional | routes/directOrders.ts:1142 |
| `POST` | `/api/direct-orders/quote-request` | ⚪ optional | routes/directOrders.ts:1179 |
| `POST` | `/api/direct-orders/job-application` | ⚪ optional | routes/directOrders.ts:1267 |
| `POST` | `/api/direct-orders/vehicle-enquiry` | ⚪ optional | routes/directOrders.ts:1331 |
| `POST` | `/api/direct-orders/unit-enquiry` | ⚪ optional | routes/directOrders.ts:1405 |
| `POST` | `/api/direct-orders/animal-enquiry` | ⚪ optional | routes/directOrders.ts:1546 |
| `POST` | `/api/direct-orders/item-enquiry` | ⚪ optional | routes/directOrders.ts:1554 |
| `POST` | `/api/direct-orders/lot-request` | ⚪ optional | routes/directOrders.ts:1568 |
| `POST` | `/api/direct-orders/enrolments` | ⚪ optional | routes/directOrders.ts:1660 |
| `POST` | `/api/direct-orders/:id/offer-place` | 🔒 auth | routes/directOrders.ts:1780 |
| `POST` | `/api/direct-orders/school-application` | ⚪ optional | routes/directOrders.ts:1828 |
| `POST` | `/api/direct-orders/gifts` | ⚪ optional | routes/directOrders.ts:1908 |
| `POST` | `/api/direct-orders/:id/resend-gift-code` | 🔒 auth | routes/directOrders.ts:1957 |
| `POST` | `/api/direct-orders/appointments` | ⚪ optional | routes/directOrders.ts:2005 |
| `POST` | `/api/direct-orders/link/:token/cancel` | 🌐 public | routes/directOrders.ts:2220 |
| `POST` | `/api/direct-orders/:id/cancel-booking` | 🔒 auth | routes/directOrders.ts:2228 |
| `POST` | `/api/direct-orders/:id/attended` | 🔒 auth | routes/directOrders.ts:2242 |
| `POST` | `/api/direct-orders/:id/no-show` | 🔒 auth | routes/directOrders.ts:2257 |
| `POST` | `/api/direct-orders/:id/set-price` | 🔒 auth | routes/directOrders.ts:2275 |
| `POST` | `/api/direct-orders/:id/decline-request` | 🔒 auth | routes/directOrders.ts:2337 |
| `GET` | `/api/direct-orders/link/:token/receipt` | 🌐 public | routes/directOrders.ts:2379 |
| `GET` | `/api/direct-orders/:id/receipt` | 🔒 auth | routes/directOrders.ts:2387 |

## docs — docs

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/docs/` | 🌐 public | routes/docs.ts:6 |

## externalSources — External Data Sources

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/showrooms/:showroomId/external-sources/health` | 🔒 auth | routes/externalSources.ts:106 |
| `GET` | `/api/showrooms/:showroomId/external-sources/` | 🔒 auth | routes/externalSources.ts:130 |
| `POST` | `/api/showrooms/:showroomId/external-sources/` | 🔒 auth | routes/externalSources.ts:142 |
| `PUT` | `/api/showrooms/:showroomId/external-sources/:sourceId` | 🔒 auth | routes/externalSources.ts:165 |
| `DELETE` | `/api/showrooms/:showroomId/external-sources/:sourceId` | 🔒 auth | routes/externalSources.ts:190 |
| `GET` | `/api/showrooms/:showroomId/external-sources/:sourceId/mappings` | 🔒 auth | routes/externalSources.ts:205 |
| `POST` | `/api/showrooms/:showroomId/external-sources/:sourceId/mappings` | 🔒 auth | routes/externalSources.ts:215 |
| `DELETE` | `/api/showrooms/:showroomId/external-sources/:sourceId/mappings/:mappingId` | 🔒 auth | routes/externalSources.ts:231 |
| `POST` | `/api/showrooms/:showroomId/external-sources/:sourceId/refresh` | 🔒 auth | routes/externalSources.ts:243 |

## feed — The Business feed, built on the server.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/feed/businesses` | ⚪ optional | routes/feed.ts:49 |

## flags — flags

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/flags/page-guided-tours` | ⚪ optional | routes/flags.ts:11 |
| `GET` | `/api/flags/stories` | ⚪ optional | routes/flags.ts:18 |
| `GET` | `/api/flags/business-type-picker` | ⚪ optional | routes/flags.ts:25 |
| `GET` | `/api/flags/agriculture-starter-content` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/animal-enquiries` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/appointment-booking` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/appointment-deposits` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/appointment-reminders` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/appointment-staff` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/beauty-starter-content` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/catering-requests` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/checkout-coupons` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/checkout-delivery` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/class-enrolment` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/commerce-starter-content` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/construction-starter-content` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/date-requests` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/education-starter-content` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/equipment-hire` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/export-lots` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/farm-details` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/farm-units` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/fixed-start-times` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/food-starter-content` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/gift-cards` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/health-service-reviews` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/health-starter-content` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/hospitality-starter-content` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/item-choices` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/job-applications` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/job-details` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/learner-details` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/meeting-modes` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/menu-ordering` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/multi-item-checkout` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/my-business` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/order-times` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/parcel-tracking` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/product-variants` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/professional-starter-content` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/publish-acknowledgements` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/quote-requests` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/rental-options` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/rentals-by-day` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/repeat-orders` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/school-applications` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/studio-add-missing-words` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/studio-form-hidden-default` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/studio-inline-details` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/studio-inline-items` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/studio-inline-list-items` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/studio-inline-photos` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/studio-inline-settings` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/studio-inline-text` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/studio-item-drag` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/studio-page-words` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/studio-preview-editing` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/studio-section-drag` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/studio-settings-beside` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/studio-show-problems` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/studio-words-menu` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/tour-departures` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/transport-details` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/transport-starter-content` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/unit-enquiries` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/vehicle-enquiries` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/website-history` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/weekly-lessons` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/navigation-v2` | ⚪ optional | routes/flags.ts:108 |
| `GET` | `/api/flags/language-picker` | ⚪ optional | routes/flags.ts:115 |
| `GET` | `/api/flags/` | 🔒 auth | routes/flags.ts:121 |
| `GET` | `/api/flags/:name` | 🔒 auth | routes/flags.ts:135 |
| `PUT` | `/api/flags/:name` | 👑 admin | routes/flags.ts:144 |
| `DELETE` | `/api/flags/:name` | 👑 admin | routes/flags.ts:162 |

## friends — friends

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/friends/mutual` | 🔒 auth | routes/friends.ts:26 |

## giftCards — gift cards and packages a business sells (Beauty &

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/gift-offers` | ⚪ optional | routes/giftCards.ts:125 |
| `POST` | `/api/businesses/:businessId/gift-offers` | 🔒 auth | routes/giftCards.ts:143 |
| `PUT` | `/api/businesses/:businessId/gift-offers/:offerId` | 🔒 auth | routes/giftCards.ts:165 |
| `DELETE` | `/api/businesses/:businessId/gift-offers/:offerId` | 🔒 auth | routes/giftCards.ts:188 |
| `GET` | `/api/businesses/:businessId/gift-codes` | 🔒 auth | routes/giftCards.ts:203 |
| `POST` | `/api/businesses/:businessId/gift-codes/lookup` | 🔒 auth | routes/giftCards.ts:219 |
| `POST` | `/api/businesses/:businessId/gift-codes/redeem` | 🔒 auth | routes/giftCards.ts:233 |

## hashtags — hashtags

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/hashtags/trending` | 🌐 public | routes/hashtags.ts:41 |
| `GET` | `/api/hashtags/:name` | ⚪ optional | routes/hashtags.ts:61 |
| `GET` | `/api/hashtags/:name/posts` | ⚪ optional | routes/hashtags.ts:81 |

## index — Server endpoints (index.ts)

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/livez` | 🌐 public | index.ts:141 |
| `GET` | `/readyz` | 🌐 public | index.ts:142 |
| `GET` | `/api/health` | ⚪ optional | index.ts:377 |
| `GET` | `/health` | ⚪ optional | index.ts:377 |
| `GET` | `/api/metrics` | 👑 admin | index.ts:456 |
| `GET` | `/metrics` | 👑 admin | index.ts:456 |

## internalJobs — run scheduled jobs on request.

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/internal/jobs/:name` | 🌐 public | routes/internalJobs.ts:114 |

## locations — Live GPS location for Enterprise businesses

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/locations/update` | 🔒 auth | routes/locations.ts:38 |
| `GET` | `/api/locations/:businessId` | ⚪ optional | routes/locations.ts:114 |

## maps — maps

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/maps/nearby/product-search` | ⚪ optional | routes/maps.ts:62 |
| `GET` | `/api/maps/nearby` | ⚪ optional | routes/maps.ts:151 |

## messages — Conversations and real-time messaging

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/messages/conversations` | 🔒 auth | routes/messages.ts:227 |
| `GET` | `/api/messages/unread-count` | 🔒 auth | routes/messages.ts:238 |
| `GET` | `/api/messages/conversations/:id` | 🔒 auth | routes/messages.ts:260 |
| `POST` | `/api/messages/conversations/:id/read` | 🔒 auth | routes/messages.ts:281 |
| `POST` | `/api/messages/delivered` | 🔒 auth | routes/messages.ts:315 |
| `PUT` | `/api/messages/conversations/:id/mute` | 🔒 auth | routes/messages.ts:337 |
| `PUT` | `/api/messages/conversations/:id/archive` | 🔒 auth | routes/messages.ts:354 |
| `POST` | `/api/messages/conversations/:id/accept` | 🔒 auth | routes/messages.ts:367 |
| `DELETE` | `/api/messages/conversations/:id/for-me` | 🔒 auth | routes/messages.ts:391 |
| `POST` | `/api/messages/conversations/find-or-create` | 🔒 auth | routes/messages.ts:394 |
| `POST` | `/api/messages/conversations/business` | 🔒 auth | routes/messages.ts:499 |
| `GET` | `/api/messages/quick-replies` | 🔒 auth | routes/messages.ts:517 |
| `PUT` | `/api/messages/quick-replies` | 🔒 auth | routes/messages.ts:526 |
| `POST` | `/api/messages/conversations` | 🔒 auth | routes/messages.ts:554 |
| `PUT` | `/api/messages/conversations/:id` | 🔒 auth | routes/messages.ts:580 |
| `GET` | `/api/messages/conversations/:convId/messages` | 🔒 auth | routes/messages.ts:605 |
| `POST` | `/api/messages/conversations/:convId/messages` | 🔒 auth | routes/messages.ts:631 |
| `POST` | `/api/messages/conversations/:convId/attachments` | 🔒 auth | routes/messages.ts:675 |
| `GET` | `/api/messages/messages/:id/media` | 🔒 auth | routes/messages.ts:705 |
| `PUT` | `/api/messages/messages/:id` | 🔒 auth | routes/messages.ts:799 |
| `DELETE` | `/api/messages/messages/:id` | 🔒 auth | routes/messages.ts:800 |
| `DELETE` | `/api/messages/messages/:id/for-me` | 🔒 auth | routes/messages.ts:801 |
| `DELETE` | `/api/messages/conversations/:id/history` | 🔒 auth | routes/messages.ts:804 |
| `POST` | `/api/messages/conversations/:id/leave` | 🔒 auth | routes/messages.ts:806 |
| `POST` | `/api/messages/conversations/:id/members` | 🔒 auth | routes/messages.ts:835 |
| `DELETE` | `/api/messages/conversations/:id/members/:userId` | 🔒 auth | routes/messages.ts:853 |
| `PUT` | `/api/messages/conversations/:id/members/:userId` | 🔒 auth | routes/messages.ts:867 |
| `DELETE` | `/api/messages/conversations/:id` | 🔒 auth | routes/messages.ts:893 |
| `PUT` | `/api/messages/presence` | 🔒 auth | routes/messages.ts:910 |
| `GET` | `/api/messages/presence/:userId` | 🔒 auth | routes/messages.ts:927 |
| `PUT` | `/api/messages/presence/settings` | 🔒 auth | routes/messages.ts:953 |
| `POST` | `/api/messages/block/:targetId` | 🔒 auth | routes/messages.ts:989 |
| `DELETE` | `/api/messages/block/:targetId` | 🔒 auth | routes/messages.ts:990 |
| `GET` | `/api/messages/block/:targetId` | 🔒 auth | routes/messages.ts:995 |
| `POST` | `/api/messages/messages/:id/forward` | 🔒 auth | routes/messages.ts:1028 |
| `POST` | `/api/messages/inquiry` | 🔒 auth | routes/messages.ts:1032 |
| `POST` | `/api/messages/messages/:id/reactions` | 🔒 auth | routes/messages.ts:1102 |
| `DELETE` | `/api/messages/messages/:id/reactions` | 🔒 auth | routes/messages.ts:1127 |
| `GET` | `/api/messages/messages/:id/reactions` | 🔒 auth | routes/messages.ts:1154 |
| `GET` | `/api/messages/search` | 🔒 auth | routes/messages.ts:1186 |
| `POST` | `/api/messages/messages/:id/pin` | 🔒 auth | routes/messages.ts:1225 |
| `DELETE` | `/api/messages/messages/:id/pin` | 🔒 auth | routes/messages.ts:1251 |
| `GET` | `/api/messages/conversations/:convId/pins` | 🔒 auth | routes/messages.ts:1273 |
| `POST` | `/api/messages/saved/:id` | 🔒 auth | routes/messages.ts:1295 |
| `DELETE` | `/api/messages/saved/:id` | 🔒 auth | routes/messages.ts:1317 |
| `GET` | `/api/messages/saved` | 🔒 auth | routes/messages.ts:1329 |
| `POST` | `/api/messages/share-product` | 🔒 auth | routes/messages.ts:1358 |
| `PUT` | `/api/messages/:id` | 🔒 auth | routes/messages.ts:1411 |
| `DELETE` | `/api/messages/:id` | 🔒 auth | routes/messages.ts:1412 |
| `DELETE` | `/api/messages/:id/for-me` | 🔒 auth | routes/messages.ts:1413 |
| `POST` | `/api/messages/:id/forward` | 🔒 auth | routes/messages.ts:1414 |

## mfa — managing two-factor sign-in (audit F-017). Mounted at

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/auth/mfa/status` | 🔒 auth | routes/mfa.ts:47 |
| `POST` | `/api/auth/mfa/setup` | 🔒 auth | routes/mfa.ts:65 |
| `POST` | `/api/auth/mfa/enable` | 🔒 auth | routes/mfa.ts:86 |
| `POST` | `/api/auth/mfa/disable` | 🔒 auth | routes/mfa.ts:106 |
| `POST` | `/api/auth/mfa/recovery-codes` | 🔒 auth | routes/mfa.ts:132 |

## moderation — Reports and the moderation queue

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/moderation/report` | 🔒 auth | routes/moderation.ts:29 |
| `GET` | `/api/moderation/reports` | 👑 admin | routes/moderation.ts:54 |
| `PUT` | `/api/moderation/reports/:id` | 👑 admin | routes/moderation.ts:68 |
| `POST` | `/api/moderation/reports/:id/action` | 👑 admin | routes/moderation.ts:82 |

## notifications — notifications

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/notifications/` | 🔒 auth | routes/notifications.ts:14 |
| `GET` | `/api/notifications/unread-count` | 🔒 auth | routes/notifications.ts:89 |
| `POST` | `/api/notifications/` | 🔒 auth | routes/notifications.ts:101 |
| `PUT` | `/api/notifications/read-all` | 🔒 auth | routes/notifications.ts:121 |
| `POST` | `/api/notifications/mark-read` | 🔒 auth | routes/notifications.ts:128 |
| `PUT` | `/api/notifications/:id/read` | 🔒 auth | routes/notifications.ts:143 |
| `DELETE` | `/api/notifications/:id` | 🔒 auth | routes/notifications.ts:154 |

## orders — Orders, Stripe + Chapa payments, webhooks

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/orders/` | 🔒 auth | routes/orders.ts:99 |
| `GET` | `/api/orders/session/:sessionId` | 🔒 auth | routes/orders.ts:141 |
| `GET` | `/api/orders/:id` | 🔒 auth | routes/orders.ts:149 |
| `POST` | `/api/orders/` | 🔒 auth | routes/orders.ts:232 |
| `PUT` | `/api/orders/:id` | 🔒 auth | routes/orders.ts:356 |
| `POST` | `/api/orders/checkout/session` | 🔒 auth | routes/orders.ts:456 |
| `POST` | `/api/orders/webhook` | 🌐 public | routes/orders.ts:770 |
| `POST` | `/api/orders/checkout/chapa` | 🌐 public | routes/orders.ts:806 |
| `GET` | `/api/orders/chapa/status/:tx_ref` | 🔒 auth | routes/orders.ts:813 |
| `GET` | `/api/orders/chapa/verify/:tx_ref` | 🌐 public | routes/orders.ts:826 |

## polls — polls

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/polls/:postId/vote` | 🔒 auth | routes/polls.ts:33 |
| `GET` | `/api/polls/:postId/results` | ⚪ optional | routes/polls.ts:78 |

## posts — Social feed posts

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/posts/` | ⚪ optional | routes/posts.ts:102 |
| `GET` | `/api/posts/:id` | ⚪ optional | routes/posts.ts:232 |
| `POST` | `/api/posts/` | 🔒 auth | routes/posts.ts:248 |
| `PUT` | `/api/posts/:id` | 🔒 auth | routes/posts.ts:309 |
| `DELETE` | `/api/posts/:id` | 🔒 auth | routes/posts.ts:350 |
| `GET` | `/api/posts/:id/like` | ⚪ optional | routes/posts.ts:387 |
| `POST` | `/api/posts/:id/like` | 🔒 auth | routes/posts.ts:412 |
| `PUT` | `/api/posts/:id/reaction` | 🔒 auth | routes/posts.ts:460 |
| `DELETE` | `/api/posts/:id/reaction` | 🔒 auth | routes/posts.ts:490 |
| `GET` | `/api/posts/:id/reactions` | 🔒 auth | routes/posts.ts:500 |
| `POST` | `/api/posts/:id/hide` | 🔒 auth | routes/posts.ts:520 |
| `DELETE` | `/api/posts/:id/hide` | 🔒 auth | routes/posts.ts:527 |
| `PUT` | `/api/posts/:id/settings` | 🔒 auth | routes/posts.ts:536 |
| `GET` | `/api/posts/:id/comments` | ⚪ optional | routes/posts.ts:595 |
| `POST` | `/api/posts/:id/comments` | 🔒 auth | routes/posts.ts:675 |
| `DELETE` | `/api/posts/:postId/comments/:commentId` | 🔒 auth | routes/posts.ts:733 |
| `PUT` | `/api/posts/:postId/comments/:commentId` | 🔒 auth | routes/posts.ts:771 |
| `PUT` | `/api/posts/:postId/comments/:commentId/reaction` | 🔒 auth | routes/posts.ts:791 |
| `DELETE` | `/api/posts/:postId/comments/:commentId/reaction` | 🔒 auth | routes/posts.ts:809 |

## privateFiles — GET /api/private-files/<key>?expires=…&signature=… — local development only.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/private-files/*key` | 🌐 public | routes/privateFiles.ts:20 |

## products — Marketplace products

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/products/` | ⚪ optional | routes/products.ts:87 |
| `GET` | `/api/products/mine` | 🔒 auth | routes/products.ts:203 |
| `GET` | `/api/products/lookup/:code` | 🔒 auth | routes/products.ts:229 |
| `POST` | `/api/products/import-image` | 🔒 auth | routes/products.ts:243 |
| `POST` | `/api/products/scan-batch` | 🔒 auth | routes/products.ts:281 |
| `GET` | `/api/products/:id` | ⚪ optional | routes/products.ts:351 |
| `POST` | `/api/products/` | 🔒 auth | routes/products.ts:379 |
| `PUT` | `/api/products/:id` | 🔒 auth | routes/products.ts:439 |
| `DELETE` | `/api/products/:id` | 🔒 auth | routes/products.ts:533 |
| `POST` | `/api/products/bulk-import` | 🔒 auth | routes/products.ts:547 |

## profilePartnerships — profilePartnerships

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/profile-partnerships/mine` | 🔒 auth | routes/profilePartnerships.ts:24 |
| `GET` | `/api/profile-partnerships/business/:businessId/products` | 🔒 auth | routes/profilePartnerships.ts:37 |
| `GET` | `/api/profile-partnerships/profile/:userId` | ⚪ optional | routes/profilePartnerships.ts:54 |
| `POST` | `/api/profile-partnerships/` | 🔒 auth | routes/profilePartnerships.ts:82 |
| `PUT` | `/api/profile-partnerships/:id/accept` | 🔒 auth | routes/profilePartnerships.ts:136 |
| `PUT` | `/api/profile-partnerships/:id/decline` | 🔒 auth | routes/profilePartnerships.ts:146 |
| `PUT` | `/api/profile-partnerships/:id/terminate` | 🔒 auth | routes/profilePartnerships.ts:156 |
| `GET` | `/api/profile-partnerships/my-commissions` | 🔒 auth | routes/profilePartnerships.ts:166 |
| `GET` | `/api/profile-partnerships/payouts` | 🔒 auth | routes/profilePartnerships.ts:196 |
| `POST` | `/api/profile-partnerships/:id/payouts` | 🔒 auth | routes/profilePartnerships.ts:218 |

## profiles — profiles

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/profiles/me` | 🔒 auth | routes/profiles.ts:160 |
| `GET` | `/api/profiles/by-user/:userId` | ⚪ optional | routes/profiles.ts:168 |
| `GET` | `/api/profiles/me/follows` | 🔒 auth | routes/profiles.ts:182 |
| `GET` | `/api/profiles/follows` | 🔒 auth | routes/profiles.ts:189 |
| `GET` | `/api/profiles/:id` | ⚪ optional | routes/profiles.ts:196 |
| `GET` | `/api/profiles/` | ⚪ optional | routes/profiles.ts:225 |
| `POST` | `/api/profiles/` | 🔒 auth | routes/profiles.ts:282 |
| `PUT` | `/api/profiles/me/upsert` | 🔒 auth | routes/profiles.ts:299 |
| `PUT` | `/api/profiles/:id` | 🔒 auth | routes/profiles.ts:319 |
| `PATCH` | `/api/profiles/me/ticker` | 🔒 auth | routes/profiles.ts:338 |
| `POST` | `/api/profiles/follow/:targetUserId` | 🔒 auth | routes/profiles.ts:367 |

## proxy — Public Proxy Route

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/proxy/:showroomId/:sectionKey` | ⚪ optional | routes/proxy.ts:17 |

## publishAcknowledgements — "Before you publish" (owner decision

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/businesses/:businessId/publish-check` | 🔒 auth | routes/publishAcknowledgements.ts:29 |
| `POST` | `/api/businesses/:businessId/acknowledgements` | 🔒 auth | routes/publishAcknowledgements.ts:36 |

## push — push

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/push/vapid-public-key` | 🌐 public | routes/push.ts:13 |
| `POST` | `/api/push/subscribe` | 🔒 auth | routes/push.ts:18 |
| `DELETE` | `/api/push/unsubscribe` | 🔒 auth | routes/push.ts:57 |
| `DELETE` | `/api/push/subscribe` | 🔒 auth | routes/push.ts:60 |

## referral — referral

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/referral/my-code` | 🔒 auth | routes/referral.ts:13 |
| `POST` | `/api/referral/apply` | 🔒 auth | routes/referral.ts:49 |
| `POST` | `/api/referral/use` | 🔒 auth | routes/referral.ts:49 |

## returns — returns

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/returns/` | 🔒 auth | routes/returns.ts:15 |
| `GET` | `/api/returns/seller` | 🔒 auth | routes/returns.ts:33 |
| `POST` | `/api/returns/` | 🔒 auth | routes/returns.ts:49 |
| `PUT` | `/api/returns/:id/approve` | 🔒 auth | routes/returns.ts:191 |
| `PUT` | `/api/returns/:id/reject` | 🔒 auth | routes/returns.ts:192 |
| `PUT` | `/api/returns/:id` | 🔒 auth | routes/returns.ts:193 |

## reviews — reviews

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/reviews/` | ⚪ optional | routes/reviews.ts:23 |
| `GET` | `/api/reviews/product/:productId` | ⚪ optional | routes/reviews.ts:69 |
| `GET` | `/api/reviews/product/:productId/mine` | 🔒 auth | routes/reviews.ts:100 |
| `POST` | `/api/reviews/` | 🔒 auth | routes/reviews.ts:110 |
| `DELETE` | `/api/reviews/:id` | 🔒 auth | routes/reviews.ts:158 |

## rooms — availability per night and closed nights for a room type.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/rooms/:roomId/availability` | ⚪ optional | routes/rooms.ts:31 |
| `PUT` | `/api/rooms/:roomId/blocks/:night` | 🔒 auth | routes/rooms.ts:57 |

## salesSummary — totals for Business Analytics (GET /api/orders/sales-summary).

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/orders/sales-summary` | 🔒 auth | routes/salesSummary.ts:17 |

## saves — saves

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/saves/` | 🔒 auth | routes/saves.ts:10 |
| `POST` | `/api/saves/toggle` | 🔒 auth | routes/saves.ts:66 |
| `GET` | `/api/saves/my-products` | 🔒 auth | routes/saves.ts:89 |
| `GET` | `/api/saves/check/:targetId` | 🔒 auth | routes/saves.ts:112 |

## search — Cross-entity full-text search

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/search/` | ⚪ optional | routes/search.ts:72 |

## sharePreview — Link-preview data for shared business and product links.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/share-preview/showroom/:slug` | 🌐 public | routes/sharePreview.ts:126 |
| `GET` | `/api/share-preview/product/:id` | 🌐 public | routes/sharePreview.ts:156 |
| `GET` | `/api/share-preview/business/:ownerId` | 🌐 public | routes/sharePreview.ts:194 |
| `GET` | `/api/share-preview/sitemap/businesses` | 🌐 public | routes/sharePreview.ts:240 |

## showrooms — showrooms

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/showrooms/` | ⚪ optional | routes/showrooms.ts:51 |
| `GET` | `/api/showrooms/slug/:slug` | ⚪ optional | routes/showrooms.ts:89 |
| `POST` | `/api/showrooms/:id/recheck/:sectionKey` | 🔒 auth | routes/showrooms.ts:130 |
| `GET` | `/api/showrooms/:id/doctor` | 🔒 auth | routes/showrooms.ts:156 |
| `GET` | `/api/showrooms/sitemap-data` | 🌐 public | routes/showrooms.ts:214 |
| `POST` | `/api/showrooms/:id/newsletter` | ⚪ optional | routes/showrooms.ts:244 |
| `GET` | `/api/showrooms/:id/newsletter` | 🔒 auth | routes/showrooms.ts:262 |
| `PATCH` | `/api/showrooms/:id/spotlight` | 🔒 auth | routes/showrooms.ts:275 |
| `GET` | `/api/showrooms/:id` | ⚪ optional | routes/showrooms.ts:313 |
| `GET` | `/api/showrooms/:id/versions` | 🔒 auth | routes/showrooms.ts:340 |
| `GET` | `/api/showrooms/:id/versions/:versionId` | 🔒 auth | routes/showrooms.ts:349 |
| `DELETE` | `/api/showrooms/:id/versions/:versionId` | 🔒 auth | routes/showrooms.ts:362 |
| `POST` | `/api/showrooms/` | 🔒 auth | routes/showrooms.ts:375 |
| `PUT` | `/api/showrooms/:id` | 🔒 auth | routes/showrooms.ts:468 |
| `DELETE` | `/api/showrooms/:id` | 🔒 auth | routes/showrooms.ts:584 |

## social — how you relate to another person, and your privacy.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/social/relationship/:userId` | 🔒 auth | routes/social.ts:35 |
| `PUT` | `/api/social/mute/:userId` | 🔒 auth | routes/social.ts:74 |
| `DELETE` | `/api/social/mute/:userId` | 🔒 auth | routes/social.ts:75 |
| `PUT` | `/api/social/restrict/:userId` | 🔒 auth | routes/social.ts:78 |
| `DELETE` | `/api/social/restrict/:userId` | 🔒 auth | routes/social.ts:79 |
| `PUT` | `/api/social/block/:userId` | 🔒 auth | routes/social.ts:82 |
| `DELETE` | `/api/social/block/:userId` | 🔒 auth | routes/social.ts:107 |
| `GET` | `/api/social/people` | 🔒 auth | routes/social.ts:117 |
| `GET` | `/api/social/privacy` | 🔒 auth | routes/social.ts:147 |
| `PUT` | `/api/social/privacy` | 🔒 auth | routes/social.ts:155 |

## stories — stories

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/stories/` | ⚪ optional | routes/stories.ts:57 |
| `GET` | `/api/stories/user/:userId` | ⚪ optional | routes/stories.ts:72 |
| `POST` | `/api/stories/` | 🔒 auth | routes/stories.ts:87 |
| `POST` | `/api/stories/:id/view` | 🔒 auth | routes/stories.ts:116 |
| `POST` | `/api/stories/:id/reactions` | 🔒 auth | routes/stories.ts:125 |
| `GET` | `/api/stories/:id/comments` | 🔒 auth | routes/stories.ts:141 |
| `POST` | `/api/stories/:id/comments` | 🔒 auth | routes/stories.ts:149 |
| `DELETE` | `/api/stories/:id` | 🔒 auth | routes/stories.ts:166 |

## subscriptions — Business subscription lifecycle

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/subscriptions/plans` | 🌐 public | routes/subscriptions.ts:98 |
| `GET` | `/api/subscriptions/my` | 🔒 auth | routes/subscriptions.ts:134 |
| `GET` | `/api/subscriptions/features` | 🔒 auth | routes/subscriptions.ts:181 |
| `POST` | `/api/subscriptions/create` | 🔒 auth | routes/subscriptions.ts:203 |
| `POST` | `/api/subscriptions/cancel` | 🔒 auth | routes/subscriptions.ts:320 |
| `POST` | `/api/subscriptions/webhook` | 🌐 public | routes/subscriptions.ts:364 |

## subscriptionsEtb — Prepaid ETB subscriptions through Chapa (Phase 1).

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/subscriptions/quote` | 🔒 auth | routes/subscriptionsEtb.ts:56 |
| `POST` | `/api/subscriptions/checkout` | 🔒 auth | routes/subscriptionsEtb.ts:65 |
| `POST` | `/api/subscriptions/webhook/chapa` | 🌐 public | routes/subscriptionsEtb.ts:82 |
| `GET` | `/api/subscriptions/chapa/callback` | 🌐 public | routes/subscriptionsEtb.ts:105 |
| `GET` | `/api/subscriptions/payments` | 🔒 auth | routes/subscriptionsEtb.ts:130 |
| `GET` | `/api/subscriptions/payments/deleted-businesses` | 🔒 auth | routes/subscriptionsEtb.ts:140 |
| `GET` | `/api/subscriptions/payments/:ref/status` | 🔒 auth | routes/subscriptionsEtb.ts:148 |
| `GET` | `/api/subscriptions/payments/:id/receipt` | 🔒 auth | routes/subscriptionsEtb.ts:169 |
| `GET` | `/api/subscriptions/chapa/sandbox` | 🌐 public | routes/subscriptionsEtb.ts:187 |
| `POST` | `/api/subscriptions/chapa/sandbox/pay` | 🌐 public | routes/subscriptionsEtb.ts:206 |

## suggestions — suggestions

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/suggestions/people` | 🔒 auth | routes/suggestions.ts:14 |
| `POST` | `/api/suggestions/dismiss/:targetUserId` | 🔒 auth | routes/suggestions.ts:79 |

## telegram — telegram

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/telegram/connect` | 🔒 auth | routes/telegram.ts:39 |
| `POST` | `/api/telegram/link` | 🔒 auth | routes/telegram.ts:51 |
| `POST` | `/api/telegram/webhook` | 🌐 public | routes/telegram.ts:84 |
| `POST` | `/api/telegram/disconnect` | 🔒 auth | routes/telegram.ts:126 |
| `DELETE` | `/api/telegram/disconnect` | 🔒 auth | routes/telegram.ts:127 |
| `GET` | `/api/telegram/status` | 🔒 auth | routes/telegram.ts:129 |
| `PUT` | `/api/telegram/notifications` | 🔒 auth | routes/telegram.ts:151 |
| `POST` | `/api/telegram/test` | 🔒 auth | routes/telegram.ts:167 |

## tracking — public parcel tracking (Transport & Logistics audit F-003;

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/track/:ref` | 🌐 public | routes/tracking.ts:33 |

## trending — trending

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/trending/` | ⚪ optional | routes/trending.ts:63 |
| `GET` | `/api/trending/warm` | ⚪ optional | routes/trending.ts:105 |

## upload — upload

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/upload/` | 🔒 auth | routes/upload.ts:114 |
| `POST` | `/api/upload/multiple` | 🔒 auth | routes/upload.ts:138 |

## variants — variants

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/variants/product/:productId` | ⚪ optional | routes/variants.ts:28 |
| `POST` | `/api/variants/product/:productId` | 🔒 auth | routes/variants.ts:83 |
| `PUT` | `/api/variants/:id` | 🔒 auth | routes/variants.ts:103 |
| `DELETE` | `/api/variants/:id` | 🔒 auth | routes/variants.ts:125 |

## verification — verification

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/verification/documents` | 🔒 auth | routes/verification.ts:109 |
| `POST` | `/api/verification/request` | 🔒 auth | routes/verification.ts:133 |
| `GET` | `/api/verification/status` | 🔒 auth | routes/verification.ts:181 |
| `POST` | `/api/verification/withdraw` | 🔒 auth | routes/verification.ts:209 |
| `GET` | `/api/verification/my-request` | 🔒 auth | routes/verification.ts:220 |
| `GET` | `/api/verification/` | 👑 admin | routes/verification.ts:239 |
| `GET` | `/api/verification/:id/documents` | 🔒 auth | routes/verification.ts:266 |
| `PUT` | `/api/verification/:id/approve` | 👑 admin | routes/verification.ts:359 |
| `PUT` | `/api/verification/:id/reject` | 👑 admin | routes/verification.ts:360 |

## wallet — Wallet management

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/wallet/me` | 🔒 auth | routes/wallet.ts:111 |
| `POST` | `/api/wallet/topup` | 🔒 auth | routes/wallet.ts:122 |
| `POST` | `/api/wallet/withdraw` | 🔒 auth | routes/wallet.ts:159 |
| `POST` | `/api/wallet/debit` | 🔒 auth | routes/wallet.ts:185 |
| `POST` | `/api/wallet/refund` | 🔒 auth | routes/wallet.ts:198 |
| `POST` | `/api/wallet/topup/chapa` | 🔒 auth | routes/wallet.ts:213 |
| `GET` | `/api/wallet/topup/chapa/sandbox` | 🌐 public | routes/wallet.ts:250 |
| `GET` | `/api/wallet/topup/chapa/verify/:tx_ref` | 🌐 public | routes/wallet.ts:267 |
| `POST` | `/api/wallet/topup/stripe` | 🔒 auth | routes/wallet.ts:339 |

## wishlists — wishlists

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/wishlists/` | 🔒 auth | routes/wishlists.ts:16 |
| `GET` | `/api/price-alerts/` | 🔒 auth | routes/wishlists.ts:16 |
| `GET` | `/api/wishlists/check/:productId` | 🔒 auth | routes/wishlists.ts:28 |
| `GET` | `/api/price-alerts/check/:productId` | 🔒 auth | routes/wishlists.ts:28 |
| `POST` | `/api/wishlists/` | 🔒 auth | routes/wishlists.ts:35 |
| `POST` | `/api/price-alerts/` | 🔒 auth | routes/wishlists.ts:35 |
| `DELETE` | `/api/wishlists/:productId` | 🔒 auth | routes/wishlists.ts:45 |
| `DELETE` | `/api/price-alerts/:productId` | 🔒 auth | routes/wishlists.ts:45 |
| `GET` | `/api/wishlists/price-alerts` | 🔒 auth | routes/wishlists.ts:54 |
| `GET` | `/api/price-alerts/price-alerts` | 🔒 auth | routes/wishlists.ts:54 |
| `POST` | `/api/wishlists/price-alerts` | 🔒 auth | routes/wishlists.ts:65 |
| `POST` | `/api/price-alerts/price-alerts` | 🔒 auth | routes/wishlists.ts:65 |
| `DELETE` | `/api/wishlists/price-alerts/:productId` | 🔒 auth | routes/wishlists.ts:79 |
| `DELETE` | `/api/price-alerts/price-alerts/:productId` | 🔒 auth | routes/wishlists.ts:79 |

---

*Fields, status codes and typed bodies of the main flows are in
`openapi.json`; live events are in [SOCKET_EVENTS.md](SOCKET_EVENTS.md). Machine-readable versions: [`openapi.json`](openapi.json) (OpenAPI 3.1,
committed) and `backend/api-catalog.json` (generated locally).*