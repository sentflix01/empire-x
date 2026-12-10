# Nodbusiness — API Reference

> **AUTO-GENERATED** from the route sources by `backend/scripts/generate-api-docs.js`.
> Do not hand-edit. After any route change run `npm run docs:api` (in `backend/`)
> and commit the regenerated file in the same PR.
> Endpoints: **458** across **64** mounted modules · Generated: 2026-12-10

| Legend | Meaning |
|---|---|
| 🔒 auth | Valid access token required (`requireAuth`) |
| 👑 admin | Admin role required (`requireAuth` + `requireAdmin`) |
| ⚪ optional | Token personalizes the response when present |
| 🌐 public | No token required |

Standard error shape: `{ "error": string, "code": string, "request_id"?: string }`
with `422 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `500 INTERNAL_ERROR`. Every response also carries `API-Version: 1`.

Sign-in failures (`requireAuth`, `requireAdmin`) use the same shape with these codes: `401 UNAUTHORIZED` (no token), `401 INVALID_TOKEN`, `401 TOKEN_EXPIRED` (refresh and retry), `401 TOKEN_REVOKED`, `401 USER_NOT_FOUND`, `403 ACCOUNT_SUSPENDED`, `403 ADMIN_REQUIRED`, `403 MFA_SETUP_REQUIRED`, and `503 AUTH_UNAVAILABLE` when the check itself fails on the server (for example the database is unavailable); the session is still good, so retry rather than sign out. `optionalAuth` continues as a guest for a missing or bad token but answers the same `503 AUTH_UNAVAILABLE` when a token was sent and the check fails.

## Contents
- [`admin`](#admin) (19)
- [`ai`](#ai) (5)
- [`auth`](#auth) (23)
- [`businessApiKeys`](#businessapikeys) (3)
- [`businessAppointments`](#businessappointments) (14)
- [`businessClasses`](#businessclasses) (4)
- [`businessDeliveries`](#businessdeliveries) (4)
- [`businessDelivery`](#businessdelivery) (2)
- [`businesses`](#businesses) (10)
- [`businessReviews`](#businessreviews) (5)
- [`businessRooms`](#businessrooms) (5)
- [`businessTours`](#businesstours) (7)
- [`businessWebhooks`](#businesswebhooks) (4)
- [`cart`](#cart) (5)
- [`commission`](#commission) (2)
- [`coupons`](#coupons) (6)
- [`delivery`](#delivery) (2)
- [`devops`](#devops) (18)
- [`directOrders`](#directorders) (39)
- [`docs`](#docs) (1)
- [`externalSources`](#externalsources) (9)
- [`feed`](#feed) (1)
- [`flags`](#flags) (6)
- [`friends`](#friends) (1)
- [`giftCards`](#giftcards) (7)
- [`hashtags`](#hashtags) (3)
- [`internalJobs`](#internaljobs) (1)
- [`locations`](#locations) (2)
- [`maps`](#maps) (2)
- [`messages`](#messages) (49)
- [`mfa`](#mfa) (5)
- [`moderation`](#moderation) (3)
- [`notifications`](#notifications) (7)
- [`orders`](#orders) (11)
- [`polls`](#polls) (2)
- [`posts`](#posts) (19)
- [`privateFiles`](#privatefiles) (1)
- [`products`](#products) (10)
- [`profilePartnerships`](#profilepartnerships) (10)
- [`profiles`](#profiles) (11)
- [`proxy`](#proxy) (1)
- [`publishAcknowledgements`](#publishacknowledgements) (2)
- [`push`](#push) (3)
- [`referral`](#referral) (1)
- [`returns`](#returns) (6)
- [`reviews`](#reviews) (4)
- [`rooms`](#rooms) (2)
- [`saves`](#saves) (4)
- [`search`](#search) (1)
- [`sharePreview`](#sharepreview) (4)
- [`showrooms`](#showrooms) (12)
- [`social`](#social) (10)
- [`stories`](#stories) (8)
- [`subscriptions`](#subscriptions) (5)
- [`subscriptionsEtb`](#subscriptionsetb) (9)
- [`suggestions`](#suggestions) (2)
- [`telegram`](#telegram) (6)
- [`tracking`](#tracking) (1)
- [`trending`](#trending) (2)
- [`upload`](#upload) (2)
- [`variants`](#variants) (4)
- [`verification`](#verification) (8)
- [`wallet`](#wallet) (9)
- [`wishlists`](#wishlists) (14)


## admin — admin

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/admin/stats` | 👑 admin | routes/admin.ts:25 |
| `GET` | `/api/admin/users` | 👑 admin | routes/admin.ts:53 |
| `PUT` | `/api/admin/users/:id/role` | 👑 admin | routes/admin.ts:86 |
| `DELETE` | `/api/admin/users/:id` | 👑 admin | routes/admin.ts:107 |
| `POST` | `/api/admin/users/:id/ban` | 👑 admin | routes/admin.ts:135 |
| `POST` | `/api/admin/users/:id/unban` | 👑 admin | routes/admin.ts:161 |
| `GET` | `/api/admin/verifications` | 👑 admin | routes/admin.ts:174 |
| `POST` | `/api/admin/verifications/:userId` | 👑 admin | routes/admin.ts:189 |
| `DELETE` | `/api/admin/verifications/:userId` | 👑 admin | routes/admin.ts:208 |
| `GET` | `/api/admin/posts` | 👑 admin | routes/admin.ts:220 |
| `DELETE` | `/api/admin/posts/:id` | 👑 admin | routes/admin.ts:234 |
| `GET` | `/api/admin/products` | 👑 admin | routes/admin.ts:247 |
| `DELETE` | `/api/admin/products/:id` | 👑 admin | routes/admin.ts:261 |
| `GET` | `/api/admin/orders` | 👑 admin | routes/admin.ts:267 |
| `GET` | `/api/admin/reports` | 👑 admin | routes/admin.ts:282 |
| `PUT` | `/api/admin/reports/:id` | 👑 admin | routes/admin.ts:291 |
| `PUT` | `/api/admin/users/:id/verify` | 👑 admin | routes/admin.ts:299 |
| `GET` | `/api/admin/stats/revenue` | 👑 admin | routes/admin.ts:307 |
| `GET` | `/api/admin/audit-logs` | 👑 admin | routes/admin.ts:327 |

## ai — ai

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/ai/status` | 🌐 public | routes/ai.ts:53 |
| `POST` | `/api/ai/generate` | 🔒 auth | routes/ai.ts:57 |
| `POST` | `/api/ai/generate-description` | 🔒 auth | routes/ai.ts:94 |
| `POST` | `/api/ai/chat` | 🔒 auth | routes/ai.ts:215 |
| `POST` | `/api/ai/chat/stream` | 🔒 auth | routes/ai.ts:241 |

## auth — Authentication endpoints

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/auth/register` | 🌐 public | routes/auth.ts:240 |
| `POST` | `/api/auth/verify-otp` | 🌐 public | routes/auth.ts:335 |
| `POST` | `/api/auth/resend-otp` | 🌐 public | routes/auth.ts:427 |
| `POST` | `/api/auth/demo` | 🌐 public | routes/auth.ts:464 |
| `POST` | `/api/auth/demo/exit` | 🌐 public | routes/auth.ts:533 |
| `POST` | `/api/auth/demo/reset` | 🌐 public | routes/auth.ts:553 |
| `POST` | `/api/auth/workspace` | 🔒 auth | routes/auth.ts:571 |
| `POST` | `/api/auth/onboarding-mode` | 🌐 public | routes/auth.ts:577 |
| `POST` | `/api/auth/login-code` | 🌐 public | routes/auth.ts:593 |
| `POST` | `/api/auth/login-code/verify` | 🌐 public | routes/auth.ts:621 |
| `POST` | `/api/auth/login` | 🌐 public | routes/auth.ts:667 |
| `POST` | `/api/auth/mfa/verify` | 🌐 public | routes/auth.ts:786 |
| `POST` | `/api/auth/google` | 🌐 public | routes/auth.ts:849 |
| `GET` | `/api/auth/me` | 🔒 auth | routes/auth.ts:1004 |
| `GET` | `/api/auth/me/export` | 🔒 auth | routes/auth.ts:1049 |
| `DELETE` | `/api/auth/me` | 🔒 auth | routes/auth.ts:1062 |
| `POST` | `/api/auth/forgot-password` | 🌐 public | routes/auth.ts:1117 |
| `POST` | `/api/auth/reset-password` | 🌐 public | routes/auth.ts:1153 |
| `PUT` | `/api/auth/update-name` | 🔒 auth | routes/auth.ts:1204 |
| `PUT` | `/api/auth/change-password` | 🔒 auth | routes/auth.ts:1226 |
| `POST` | `/api/auth/refresh` | 🌐 public | routes/auth.ts:1265 |
| `POST` | `/api/auth/logout` | 🌐 public | routes/auth.ts:1354 |
| `POST` | `/api/auth/logout-all` | 🔒 auth | routes/auth.ts:1394 |

## businessApiKeys — Business API key management

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/business-api-keys/` | 🔒 auth | routes/businessApiKeys.ts:42 |
| `POST` | `/api/business-api-keys/` | 🔒 auth | routes/businessApiKeys.ts:68 |
| `DELETE` | `/api/business-api-keys/:id` | 🔒 auth | routes/businessApiKeys.ts:107 |

## businessAppointments — bookable services, weekly hours and the

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/services` | ⚪ optional | routes/businessAppointments.ts:176 |
| `POST` | `/api/businesses/:businessId/services` | 🔒 auth | routes/businessAppointments.ts:208 |
| `PUT` | `/api/businesses/:businessId/services/:serviceId` | 🔒 auth | routes/businessAppointments.ts:230 |
| `DELETE` | `/api/businesses/:businessId/services/:serviceId` | 🔒 auth | routes/businessAppointments.ts:252 |
| `GET` | `/api/businesses/:businessId/services/:serviceId/slots` | ⚪ optional | routes/businessAppointments.ts:269 |
| `GET` | `/api/businesses/:businessId/availability` | 🔒 auth | routes/businessAppointments.ts:312 |
| `PUT` | `/api/businesses/:businessId/availability` | 🔒 auth | routes/businessAppointments.ts:320 |
| `POST` | `/api/businesses/:businessId/availability/blocks` | 🔒 auth | routes/businessAppointments.ts:347 |
| `DELETE` | `/api/businesses/:businessId/availability/blocks/:blockId` | 🔒 auth | routes/businessAppointments.ts:365 |
| `GET` | `/api/businesses/:businessId/appointments` | 🔒 auth | routes/businessAppointments.ts:377 |
| `GET` | `/api/businesses/:businessId/staff` | 🔒 auth | routes/businessAppointments.ts:465 |
| `POST` | `/api/businesses/:businessId/staff` | 🔒 auth | routes/businessAppointments.ts:473 |
| `PUT` | `/api/businesses/:businessId/staff/:staffId` | 🔒 auth | routes/businessAppointments.ts:500 |
| `DELETE` | `/api/businesses/:businessId/staff/:staffId` | 🔒 auth | routes/businessAppointments.ts:526 |

## businessClasses — a school's course intakes and classes with a

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/classes/` | ⚪ optional | routes/businessClasses.ts:49 |
| `POST` | `/api/businesses/:businessId/classes/` | 🔒 auth | routes/businessClasses.ts:65 |
| `PUT` | `/api/businesses/:businessId/classes/:classId` | 🔒 auth | routes/businessClasses.ts:86 |
| `DELETE` | `/api/businesses/:businessId/classes/:classId` | 🔒 auth | routes/businessClasses.ts:149 |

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
| `GET` | `/api/businesses/` | ⚪ optional | routes/businesses.ts:39 |
| `GET` | `/api/businesses/:id` | ⚪ optional | routes/businesses.ts:62 |
| `POST` | `/api/businesses/` | 🔒 auth | routes/businesses.ts:74 |
| `PUT` | `/api/businesses/:id` | 🔒 auth | routes/businesses.ts:97 |
| `DELETE` | `/api/businesses/:id` | 🔒 auth | routes/businesses.ts:112 |
| `GET` | `/api/businesses/:id/payment-accounts` | 🔒 auth | routes/businesses.ts:169 |
| `POST` | `/api/businesses/:id/payment-accounts` | 🔒 auth | routes/businesses.ts:177 |
| `PUT` | `/api/businesses/:id/payment-accounts/:accountId` | 🔒 auth | routes/businesses.ts:194 |
| `DELETE` | `/api/businesses/:id/payment-accounts/:accountId` | 🔒 auth | routes/businesses.ts:212 |
| `GET` | `/api/businesses/:id/checkout-info` | ⚪ optional | routes/businesses.ts:225 |

## businessReviews — Reviews of a business by verified customers.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/reviews/` | ⚪ optional | routes/businessReviews.ts:64 |
| `GET` | `/api/businesses/:businessId/reviews/mine` | 🔒 auth | routes/businessReviews.ts:92 |
| `POST` | `/api/businesses/:businessId/reviews/` | 🔒 auth | routes/businessReviews.ts:109 |
| `DELETE` | `/api/businesses/:businessId/reviews/:reviewId` | 🔒 auth | routes/businessReviews.ts:155 |
| `PUT` | `/api/businesses/:businessId/reviews/:reviewId/status` | 👑 admin | routes/businessReviews.ts:169 |

## businessRooms — a business's room types and its bookings calendar.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/rooms/` | ⚪ optional | routes/businessRooms.ts:38 |
| `POST` | `/api/businesses/:businessId/rooms/` | 🔒 auth | routes/businessRooms.ts:82 |
| `PUT` | `/api/businesses/:businessId/rooms/:roomId` | 🔒 auth | routes/businessRooms.ts:106 |
| `DELETE` | `/api/businesses/:businessId/rooms/:roomId` | 🔒 auth | routes/businessRooms.ts:133 |
| `GET` | `/api/businesses/:businessId/rooms/bookings` | 🔒 auth | routes/businessRooms.ts:148 |

## businessTours — a business's tours and their departure dates

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/tours/` | ⚪ optional | routes/businessTours.ts:52 |
| `POST` | `/api/businesses/:businessId/tours/` | 🔒 auth | routes/businessTours.ts:78 |
| `PUT` | `/api/businesses/:businessId/tours/:tourId` | 🔒 auth | routes/businessTours.ts:98 |
| `DELETE` | `/api/businesses/:businessId/tours/:tourId` | 🔒 auth | routes/businessTours.ts:118 |
| `POST` | `/api/businesses/:businessId/tours/:tourId/departures` | 🔒 auth | routes/businessTours.ts:134 |
| `PUT` | `/api/businesses/:businessId/tours/:tourId/departures/:departureId` | 🔒 auth | routes/businessTours.ts:159 |
| `DELETE` | `/api/businesses/:businessId/tours/:tourId/departures/:departureId` | 🔒 auth | routes/businessTours.ts:191 |

## businessWebhooks — Business webhook management

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/business-webhooks/` | 🔒 auth | routes/businessWebhooks.ts:62 |
| `POST` | `/api/business-webhooks/` | 🔒 auth | routes/businessWebhooks.ts:86 |
| `PUT` | `/api/business-webhooks/:id` | 🔒 auth | routes/businessWebhooks.ts:141 |
| `DELETE` | `/api/business-webhooks/:id` | 🔒 auth | routes/businessWebhooks.ts:236 |

## cart — cart

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/cart/` | 🔒 auth | routes/cart.ts:9 |
| `POST` | `/api/cart/add` | 🔒 auth | routes/cart.ts:27 |
| `PUT` | `/api/cart/:itemId` | 🔒 auth | routes/cart.ts:55 |
| `DELETE` | `/api/cart/:itemId` | 🔒 auth | routes/cart.ts:77 |
| `DELETE` | `/api/cart/` | 🔒 auth | routes/cart.ts:84 |

## commission — Platform commission tracking

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/commission/my-commissions` | 🔒 auth | routes/commission.ts:19 |
| `GET` | `/api/commission/admin/summary` | 👑 admin | routes/commission.ts:30 |

## coupons — coupons

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/coupons/` | 🔒 auth | routes/coupons.ts:9 |
| `GET` | `/api/coupons/mine` | 🔒 auth | routes/coupons.ts:38 |
| `POST` | `/api/coupons/validate` | 🌐 public | routes/coupons.ts:45 |
| `POST` | `/api/coupons/use` | 🔒 auth | routes/coupons.ts:75 |
| `PATCH` | `/api/coupons/:id/toggle` | 🔒 auth | routes/coupons.ts:81 |
| `DELETE` | `/api/coupons/:id` | 🔒 auth | routes/coupons.ts:91 |

## delivery — delivery

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/delivery/order/:orderId` | 🔒 auth | routes/delivery.ts:12 |
| `POST` | `/api/delivery/` | 🔒 auth | routes/delivery.ts:43 |

## devops — devops

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/devops/` | 👑 admin | routes/devops.ts:14 |
| `POST` | `/api/devops/` | 👑 admin | routes/devops.ts:21 |
| `PUT` | `/api/devops/:id` | 👑 admin | routes/devops.ts:38 |
| `DELETE` | `/api/devops/:id` | 👑 admin | routes/devops.ts:57 |
| `GET` | `/api/devops/errors` | 👑 admin | routes/devops.ts:74 |
| `GET` | `/api/devops/errors/stats` | 👑 admin | routes/devops.ts:102 |
| `PATCH` | `/api/devops/errors/:id/resolve` | 👑 admin | routes/devops.ts:135 |
| `PUT` | `/api/devops/errors/:id/resolve` | 👑 admin | routes/devops.ts:136 |
| `PATCH` | `/api/devops/errors/resolve-all` | 👑 admin | routes/devops.ts:138 |
| `POST` | `/api/devops/errors/:id/to-ticket` | 👑 admin | routes/devops.ts:154 |
| `POST` | `/api/devops/errors/report` | ⚪ optional | routes/devops.ts:193 |
| `GET` | `/api/devops/versions` | 👑 admin | routes/devops.ts:209 |
| `PUT` | `/api/devops/versions` | 👑 admin | routes/devops.ts:216 |
| `PUT` | `/api/devops/versions/:version` | 👑 admin | routes/devops.ts:229 |
| `GET` | `/api/devops/health-summary` | 👑 admin | routes/devops.ts:252 |
| `GET` | `/api/devops/telemetry` | 👑 admin | routes/devops.ts:287 |
| `POST` | `/api/devops/copilot` | 👑 admin | routes/devops.ts:426 |
| `GET` | `/api/devops/scorecard` | 👑 admin | routes/devops.ts:449 |

## directOrders — Buy by paying the seller directly (guest or signed in).

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/direct-orders/checkout-info` | ⚪ optional | routes/directOrders.ts:169 |
| `POST` | `/api/direct-orders/requests` | ⚪ optional | routes/directOrders.ts:301 |
| `POST` | `/api/direct-orders/bookings` | ⚪ optional | routes/directOrders.ts:404 |
| `POST` | `/api/direct-orders/tour-bookings` | ⚪ optional | routes/directOrders.ts:537 |
| `POST` | `/api/direct-orders/` | ⚪ optional | routes/directOrders.ts:738 |
| `POST` | `/api/direct-orders/cart` | ⚪ optional | routes/directOrders.ts:751 |
| `POST` | `/api/direct-orders/quote` | ⚪ optional | routes/directOrders.ts:774 |
| `GET` | `/api/direct-orders/:id/items` | 🔒 auth | routes/directOrders.ts:808 |
| `GET` | `/api/direct-orders/link/:token` | 🌐 public | routes/directOrders.ts:833 |
| `POST` | `/api/direct-orders/link/:token/report-payment` | 🌐 public | routes/directOrders.ts:874 |
| `POST` | `/api/direct-orders/:id/report-payment` | 🔒 auth | routes/directOrders.ts:882 |
| `POST` | `/api/direct-orders/:id/confirm-payment` | 🔒 auth | routes/directOrders.ts:892 |
| `POST` | `/api/direct-orders/:id/reject-payment` | 🔒 auth | routes/directOrders.ts:919 |
| `GET` | `/api/direct-orders/menu/times` | 🌐 public | routes/directOrders.ts:956 |
| `POST` | `/api/direct-orders/menu/quote` | ⚪ optional | routes/directOrders.ts:970 |
| `POST` | `/api/direct-orders/menu` | ⚪ optional | routes/directOrders.ts:988 |
| `POST` | `/api/direct-orders/catering` | ⚪ optional | routes/directOrders.ts:1141 |
| `POST` | `/api/direct-orders/event-request` | ⚪ optional | routes/directOrders.ts:1142 |
| `POST` | `/api/direct-orders/quote-request` | ⚪ optional | routes/directOrders.ts:1181 |
| `POST` | `/api/direct-orders/job-application` | ⚪ optional | routes/directOrders.ts:1269 |
| `POST` | `/api/direct-orders/vehicle-enquiry` | ⚪ optional | routes/directOrders.ts:1333 |
| `POST` | `/api/direct-orders/unit-enquiry` | ⚪ optional | routes/directOrders.ts:1407 |
| `POST` | `/api/direct-orders/animal-enquiry` | ⚪ optional | routes/directOrders.ts:1548 |
| `POST` | `/api/direct-orders/item-enquiry` | ⚪ optional | routes/directOrders.ts:1556 |
| `POST` | `/api/direct-orders/lot-request` | ⚪ optional | routes/directOrders.ts:1570 |
| `POST` | `/api/direct-orders/enrolments` | ⚪ optional | routes/directOrders.ts:1664 |
| `POST` | `/api/direct-orders/:id/offer-place` | 🔒 auth | routes/directOrders.ts:1783 |
| `POST` | `/api/direct-orders/school-application` | ⚪ optional | routes/directOrders.ts:1831 |
| `POST` | `/api/direct-orders/gifts` | ⚪ optional | routes/directOrders.ts:1911 |
| `POST` | `/api/direct-orders/:id/resend-gift-code` | 🔒 auth | routes/directOrders.ts:1958 |
| `POST` | `/api/direct-orders/appointments` | ⚪ optional | routes/directOrders.ts:2006 |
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
| `GET` | `/api/showrooms/:showroomId/external-sources/health` | 🔒 auth | routes/externalSources.ts:103 |
| `GET` | `/api/showrooms/:showroomId/external-sources/` | 🔒 auth | routes/externalSources.ts:127 |
| `POST` | `/api/showrooms/:showroomId/external-sources/` | 🔒 auth | routes/externalSources.ts:139 |
| `PUT` | `/api/showrooms/:showroomId/external-sources/:sourceId` | 🔒 auth | routes/externalSources.ts:162 |
| `DELETE` | `/api/showrooms/:showroomId/external-sources/:sourceId` | 🔒 auth | routes/externalSources.ts:187 |
| `GET` | `/api/showrooms/:showroomId/external-sources/:sourceId/mappings` | 🔒 auth | routes/externalSources.ts:202 |
| `POST` | `/api/showrooms/:showroomId/external-sources/:sourceId/mappings` | 🔒 auth | routes/externalSources.ts:212 |
| `DELETE` | `/api/showrooms/:showroomId/external-sources/:sourceId/mappings/:mappingId` | 🔒 auth | routes/externalSources.ts:228 |
| `POST` | `/api/showrooms/:showroomId/external-sources/:sourceId/refresh` | 🔒 auth | routes/externalSources.ts:240 |

## feed — The Business feed, built on the server.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/feed/businesses` | ⚪ optional | routes/feed.ts:49 |

## flags — flags

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/flags/page-guided-tours` | ⚪ optional | routes/flags.ts:10 |
| `GET` | `/api/flags/stories` | ⚪ optional | routes/flags.ts:17 |
| `GET` | `/api/flags/business-type-picker` | ⚪ optional | routes/flags.ts:24 |
| `GET` | `/api/flags/` | 🔒 auth | routes/flags.ts:91 |
| `GET` | `/api/flags/:name` | 🔒 auth | routes/flags.ts:105 |
| `PUT` | `/api/flags/:name` | 👑 admin | routes/flags.ts:112 |

## friends — friends

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/friends/mutual` | 🔒 auth | routes/friends.ts:9 |

## giftCards — gift cards and packages a business sells (Beauty &

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/gift-offers` | ⚪ optional | routes/giftCards.ts:122 |
| `POST` | `/api/businesses/:businessId/gift-offers` | 🔒 auth | routes/giftCards.ts:140 |
| `PUT` | `/api/businesses/:businessId/gift-offers/:offerId` | 🔒 auth | routes/giftCards.ts:162 |
| `DELETE` | `/api/businesses/:businessId/gift-offers/:offerId` | 🔒 auth | routes/giftCards.ts:185 |
| `GET` | `/api/businesses/:businessId/gift-codes` | 🔒 auth | routes/giftCards.ts:200 |
| `POST` | `/api/businesses/:businessId/gift-codes/lookup` | 🔒 auth | routes/giftCards.ts:216 |
| `POST` | `/api/businesses/:businessId/gift-codes/redeem` | 🔒 auth | routes/giftCards.ts:230 |

## hashtags — hashtags

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/hashtags/trending` | 🌐 public | routes/hashtags.ts:48 |
| `GET` | `/api/hashtags/:name` | ⚪ optional | routes/hashtags.ts:68 |
| `GET` | `/api/hashtags/:name/posts` | ⚪ optional | routes/hashtags.ts:92 |

## internalJobs — run scheduled jobs on request.

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/internal/jobs/:name` | 🌐 public | routes/internalJobs.ts:56 |

## locations — Live GPS location for Enterprise businesses

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/locations/update` | 🔒 auth | routes/locations.ts:34 |
| `GET` | `/api/locations/:businessId` | ⚪ optional | routes/locations.ts:108 |

## maps — maps

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/maps/nearby/product-search` | ⚪ optional | routes/maps.ts:39 |
| `GET` | `/api/maps/nearby` | ⚪ optional | routes/maps.ts:119 |

## messages — Conversations and real-time messaging

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/messages/conversations` | 🔒 auth | routes/messages.ts:209 |
| `GET` | `/api/messages/unread-count` | 🔒 auth | routes/messages.ts:220 |
| `GET` | `/api/messages/conversations/:id` | 🔒 auth | routes/messages.ts:242 |
| `POST` | `/api/messages/conversations/:id/read` | 🔒 auth | routes/messages.ts:263 |
| `POST` | `/api/messages/delivered` | 🔒 auth | routes/messages.ts:297 |
| `PUT` | `/api/messages/conversations/:id/mute` | 🔒 auth | routes/messages.ts:319 |
| `PUT` | `/api/messages/conversations/:id/archive` | 🔒 auth | routes/messages.ts:336 |
| `POST` | `/api/messages/conversations/:id/accept` | 🔒 auth | routes/messages.ts:349 |
| `DELETE` | `/api/messages/conversations/:id/for-me` | 🔒 auth | routes/messages.ts:373 |
| `POST` | `/api/messages/conversations/find-or-create` | 🔒 auth | routes/messages.ts:376 |
| `POST` | `/api/messages/conversations/business` | 🔒 auth | routes/messages.ts:480 |
| `GET` | `/api/messages/quick-replies` | 🔒 auth | routes/messages.ts:498 |
| `PUT` | `/api/messages/quick-replies` | 🔒 auth | routes/messages.ts:507 |
| `POST` | `/api/messages/conversations` | 🔒 auth | routes/messages.ts:535 |
| `PUT` | `/api/messages/conversations/:id` | 🔒 auth | routes/messages.ts:561 |
| `GET` | `/api/messages/conversations/:convId/messages` | 🔒 auth | routes/messages.ts:586 |
| `POST` | `/api/messages/conversations/:convId/messages` | 🔒 auth | routes/messages.ts:607 |
| `PUT` | `/api/messages/messages/:id` | 🔒 auth | routes/messages.ts:698 |
| `DELETE` | `/api/messages/messages/:id` | 🔒 auth | routes/messages.ts:699 |
| `DELETE` | `/api/messages/messages/:id/for-me` | 🔒 auth | routes/messages.ts:700 |
| `DELETE` | `/api/messages/conversations/:id/history` | 🔒 auth | routes/messages.ts:703 |
| `POST` | `/api/messages/conversations/:id/leave` | 🔒 auth | routes/messages.ts:705 |
| `POST` | `/api/messages/conversations/:id/members` | 🔒 auth | routes/messages.ts:734 |
| `DELETE` | `/api/messages/conversations/:id/members/:userId` | 🔒 auth | routes/messages.ts:752 |
| `PUT` | `/api/messages/conversations/:id/members/:userId` | 🔒 auth | routes/messages.ts:766 |
| `DELETE` | `/api/messages/conversations/:id` | 🔒 auth | routes/messages.ts:792 |
| `PUT` | `/api/messages/presence` | 🔒 auth | routes/messages.ts:806 |
| `GET` | `/api/messages/presence/:userId` | 🔒 auth | routes/messages.ts:823 |
| `PUT` | `/api/messages/presence/settings` | 🔒 auth | routes/messages.ts:849 |
| `POST` | `/api/messages/block/:targetId` | 🔒 auth | routes/messages.ts:885 |
| `DELETE` | `/api/messages/block/:targetId` | 🔒 auth | routes/messages.ts:886 |
| `GET` | `/api/messages/block/:targetId` | 🔒 auth | routes/messages.ts:891 |
| `POST` | `/api/messages/messages/:id/forward` | 🔒 auth | routes/messages.ts:924 |
| `POST` | `/api/messages/inquiry` | 🔒 auth | routes/messages.ts:928 |
| `POST` | `/api/messages/messages/:id/reactions` | 🔒 auth | routes/messages.ts:998 |
| `DELETE` | `/api/messages/messages/:id/reactions` | 🔒 auth | routes/messages.ts:1023 |
| `GET` | `/api/messages/messages/:id/reactions` | 🔒 auth | routes/messages.ts:1050 |
| `GET` | `/api/messages/search` | 🔒 auth | routes/messages.ts:1080 |
| `POST` | `/api/messages/messages/:id/pin` | 🔒 auth | routes/messages.ts:1230 |
| `DELETE` | `/api/messages/messages/:id/pin` | 🔒 auth | routes/messages.ts:1256 |
| `GET` | `/api/messages/conversations/:convId/pins` | 🔒 auth | routes/messages.ts:1278 |
| `POST` | `/api/messages/saved/:id` | 🔒 auth | routes/messages.ts:1299 |
| `DELETE` | `/api/messages/saved/:id` | 🔒 auth | routes/messages.ts:1316 |
| `GET` | `/api/messages/saved` | 🔒 auth | routes/messages.ts:1328 |
| `POST` | `/api/messages/share-product` | 🔒 auth | routes/messages.ts:1349 |
| `PUT` | `/api/messages/:id` | 🔒 auth | routes/messages.ts:1402 |
| `DELETE` | `/api/messages/:id` | 🔒 auth | routes/messages.ts:1403 |
| `DELETE` | `/api/messages/:id/for-me` | 🔒 auth | routes/messages.ts:1404 |
| `POST` | `/api/messages/:id/forward` | 🔒 auth | routes/messages.ts:1405 |

## mfa — managing two-factor sign-in (audit F-017). Mounted at

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/auth/mfa/status` | 🔒 auth | routes/mfa.ts:47 |
| `POST` | `/api/auth/mfa/setup` | 🔒 auth | routes/mfa.ts:65 |
| `POST` | `/api/auth/mfa/enable` | 🔒 auth | routes/mfa.ts:86 |
| `POST` | `/api/auth/mfa/disable` | 🔒 auth | routes/mfa.ts:106 |
| `POST` | `/api/auth/mfa/recovery-codes` | 🔒 auth | routes/mfa.ts:132 |

## moderation — moderation

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/moderation/report` | 🔒 auth | routes/moderation.ts:8 |
| `GET` | `/api/moderation/reports` | 👑 admin | routes/moderation.ts:26 |
| `PUT` | `/api/moderation/reports/:id` | 👑 admin | routes/moderation.ts:42 |

## notifications — notifications

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/notifications/` | 🔒 auth | routes/notifications.ts:12 |
| `GET` | `/api/notifications/unread-count` | 🔒 auth | routes/notifications.ts:87 |
| `POST` | `/api/notifications/` | 🔒 auth | routes/notifications.ts:99 |
| `PUT` | `/api/notifications/read-all` | 🔒 auth | routes/notifications.ts:118 |
| `POST` | `/api/notifications/mark-read` | 🔒 auth | routes/notifications.ts:125 |
| `PUT` | `/api/notifications/:id/read` | 🔒 auth | routes/notifications.ts:140 |
| `DELETE` | `/api/notifications/:id` | 🔒 auth | routes/notifications.ts:151 |

## orders — Orders, Stripe + Chapa payments, webhooks

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/orders/` | 🔒 auth | routes/orders.ts:94 |
| `GET` | `/api/orders/session/:sessionId` | 🔒 auth | routes/orders.ts:125 |
| `GET` | `/api/orders/:id` | 🔒 auth | routes/orders.ts:133 |
| `POST` | `/api/orders/` | 🔒 auth | routes/orders.ts:188 |
| `PUT` | `/api/orders/:id` | 🔒 auth | routes/orders.ts:266 |
| `POST` | `/api/orders/checkout/session` | 🔒 auth | routes/orders.ts:336 |
| `POST` | `/api/orders/webhook` | 🌐 public | routes/orders.ts:650 |
| `POST` | `/api/orders/checkout/chapa` | 🔒 auth | routes/orders.ts:684 |
| `GET` | `/api/orders/chapa/sandbox` | 🌐 public | routes/orders.ts:752 |
| `GET` | `/api/orders/chapa/status/:tx_ref` | 🔒 auth | routes/orders.ts:766 |
| `GET` | `/api/orders/chapa/verify/:tx_ref` | 🌐 public | routes/orders.ts:779 |

## polls — polls

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/polls/:postId/vote` | 🔒 auth | routes/polls.ts:9 |
| `GET` | `/api/polls/:postId/results` | ⚪ optional | routes/polls.ts:44 |

## posts — Social feed posts

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/posts/` | ⚪ optional | routes/posts.ts:63 |
| `GET` | `/api/posts/:id` | ⚪ optional | routes/posts.ts:148 |
| `POST` | `/api/posts/` | 🔒 auth | routes/posts.ts:159 |
| `PUT` | `/api/posts/:id` | 🔒 auth | routes/posts.ts:226 |
| `DELETE` | `/api/posts/:id` | 🔒 auth | routes/posts.ts:260 |
| `GET` | `/api/posts/:id/like` | ⚪ optional | routes/posts.ts:281 |
| `POST` | `/api/posts/:id/like` | 🔒 auth | routes/posts.ts:289 |
| `PUT` | `/api/posts/:id/reaction` | 🔒 auth | routes/posts.ts:336 |
| `DELETE` | `/api/posts/:id/reaction` | 🔒 auth | routes/posts.ts:366 |
| `GET` | `/api/posts/:id/reactions` | 🔒 auth | routes/posts.ts:376 |
| `POST` | `/api/posts/:id/hide` | 🔒 auth | routes/posts.ts:396 |
| `DELETE` | `/api/posts/:id/hide` | 🔒 auth | routes/posts.ts:403 |
| `PUT` | `/api/posts/:id/settings` | 🔒 auth | routes/posts.ts:412 |
| `GET` | `/api/posts/:id/comments` | ⚪ optional | routes/posts.ts:451 |
| `POST` | `/api/posts/:id/comments` | 🔒 auth | routes/posts.ts:476 |
| `DELETE` | `/api/posts/:postId/comments/:commentId` | 🔒 auth | routes/posts.ts:531 |
| `PUT` | `/api/posts/:postId/comments/:commentId` | 🔒 auth | routes/posts.ts:546 |
| `PUT` | `/api/posts/:postId/comments/:commentId/reaction` | 🔒 auth | routes/posts.ts:559 |
| `DELETE` | `/api/posts/:postId/comments/:commentId/reaction` | 🔒 auth | routes/posts.ts:577 |

## privateFiles — GET /api/private-files/<key>?expires=…&signature=… — local development only.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/private-files/*key` | 🌐 public | routes/privateFiles.ts:20 |

## products — Marketplace products

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/products/` | ⚪ optional | routes/products.ts:78 |
| `GET` | `/api/products/mine` | 🔒 auth | routes/products.ts:195 |
| `GET` | `/api/products/lookup/:code` | 🔒 auth | routes/products.ts:215 |
| `POST` | `/api/products/import-image` | 🔒 auth | routes/products.ts:229 |
| `POST` | `/api/products/scan-batch` | 🔒 auth | routes/products.ts:267 |
| `GET` | `/api/products/:id` | ⚪ optional | routes/products.ts:335 |
| `POST` | `/api/products/` | 🔒 auth | routes/products.ts:363 |
| `PUT` | `/api/products/:id` | 🔒 auth | routes/products.ts:418 |
| `DELETE` | `/api/products/:id` | 🔒 auth | routes/products.ts:501 |
| `POST` | `/api/products/bulk-import` | 🔒 auth | routes/products.ts:513 |

## profilePartnerships — profilePartnerships

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/profile-partnerships/mine` | 🔒 auth | routes/profilePartnerships.ts:64 |
| `GET` | `/api/profile-partnerships/business/:businessId/products` | 🔒 auth | routes/profilePartnerships.ts:77 |
| `GET` | `/api/profile-partnerships/profile/:userId` | ⚪ optional | routes/profilePartnerships.ts:94 |
| `POST` | `/api/profile-partnerships/` | 🔒 auth | routes/profilePartnerships.ts:122 |
| `PUT` | `/api/profile-partnerships/:id/accept` | 🔒 auth | routes/profilePartnerships.ts:168 |
| `PUT` | `/api/profile-partnerships/:id/decline` | 🔒 auth | routes/profilePartnerships.ts:178 |
| `PUT` | `/api/profile-partnerships/:id/terminate` | 🔒 auth | routes/profilePartnerships.ts:188 |
| `GET` | `/api/profile-partnerships/my-commissions` | 🔒 auth | routes/profilePartnerships.ts:198 |
| `GET` | `/api/profile-partnerships/payouts` | 🔒 auth | routes/profilePartnerships.ts:228 |
| `POST` | `/api/profile-partnerships/:id/payouts` | 🔒 auth | routes/profilePartnerships.ts:250 |

## profiles — profiles

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/profiles/me` | 🔒 auth | routes/profiles.ts:157 |
| `GET` | `/api/profiles/by-user/:userId` | ⚪ optional | routes/profiles.ts:165 |
| `GET` | `/api/profiles/me/follows` | 🔒 auth | routes/profiles.ts:179 |
| `GET` | `/api/profiles/follows` | 🔒 auth | routes/profiles.ts:186 |
| `GET` | `/api/profiles/:id` | ⚪ optional | routes/profiles.ts:193 |
| `GET` | `/api/profiles/` | ⚪ optional | routes/profiles.ts:212 |
| `POST` | `/api/profiles/` | 🔒 auth | routes/profiles.ts:264 |
| `PUT` | `/api/profiles/me/upsert` | 🔒 auth | routes/profiles.ts:281 |
| `PUT` | `/api/profiles/:id` | 🔒 auth | routes/profiles.ts:301 |
| `PATCH` | `/api/profiles/me/ticker` | 🔒 auth | routes/profiles.ts:319 |
| `POST` | `/api/profiles/follow/:targetUserId` | 🔒 auth | routes/profiles.ts:345 |

## proxy — Public Proxy Route

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/proxy/:showroomId/:sectionKey` | ⚪ optional | routes/proxy.ts:17 |

## publishAcknowledgements — "Before you publish" (owner decision

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/businesses/:businessId/publish-check` | 🔒 auth | routes/publishAcknowledgements.ts:26 |
| `POST` | `/api/businesses/:businessId/acknowledgements` | 🔒 auth | routes/publishAcknowledgements.ts:33 |

## push — push

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/push/vapid-public-key` | 🌐 public | routes/push.ts:54 |
| `POST` | `/api/push/subscribe` | 🔒 auth | routes/push.ts:59 |
| `DELETE` | `/api/push/unsubscribe` | 🔒 auth | routes/push.ts:74 |

## referral — referral

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/referral/my-code` | 🔒 auth | routes/referral.ts:13 |

## returns — returns

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/returns/` | 🔒 auth | routes/returns.ts:13 |
| `GET` | `/api/returns/seller` | 🔒 auth | routes/returns.ts:31 |
| `POST` | `/api/returns/` | 🔒 auth | routes/returns.ts:47 |
| `PUT` | `/api/returns/:id/approve` | 🔒 auth | routes/returns.ts:188 |
| `PUT` | `/api/returns/:id/reject` | 🔒 auth | routes/returns.ts:189 |
| `PUT` | `/api/returns/:id` | 🔒 auth | routes/returns.ts:190 |

## reviews — reviews

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/reviews/` | ⚪ optional | routes/reviews.ts:17 |
| `GET` | `/api/reviews/product/:productId` | ⚪ optional | routes/reviews.ts:43 |
| `POST` | `/api/reviews/` | 🔒 auth | routes/reviews.ts:60 |
| `DELETE` | `/api/reviews/:id` | 🔒 auth | routes/reviews.ts:104 |

## rooms — availability per night and closed nights for a room type.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/rooms/:roomId/availability` | ⚪ optional | routes/rooms.ts:31 |
| `PUT` | `/api/rooms/:roomId/blocks/:night` | 🔒 auth | routes/rooms.ts:57 |

## saves — saves

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/saves/` | 🔒 auth | routes/saves.ts:9 |
| `POST` | `/api/saves/toggle` | 🔒 auth | routes/saves.ts:65 |
| `GET` | `/api/saves/my-products` | 🔒 auth | routes/saves.ts:87 |
| `GET` | `/api/saves/check/:targetId` | 🔒 auth | routes/saves.ts:107 |

## search — Cross-entity full-text search

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/search/` | ⚪ optional | routes/search.ts:51 |

## sharePreview — Link-preview data for shared business and product links.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/share-preview/showroom/:slug` | 🌐 public | routes/sharePreview.ts:123 |
| `GET` | `/api/share-preview/product/:id` | 🌐 public | routes/sharePreview.ts:152 |
| `GET` | `/api/share-preview/business/:ownerId` | 🌐 public | routes/sharePreview.ts:188 |
| `GET` | `/api/share-preview/sitemap/businesses` | 🌐 public | routes/sharePreview.ts:223 |

## showrooms — showrooms

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/showrooms/` | ⚪ optional | routes/showrooms.ts:24 |
| `GET` | `/api/showrooms/slug/:slug` | ⚪ optional | routes/showrooms.ts:52 |
| `POST` | `/api/showrooms/:id/recheck/:sectionKey` | 🔒 auth | routes/showrooms.ts:78 |
| `GET` | `/api/showrooms/:id/doctor` | 🔒 auth | routes/showrooms.ts:103 |
| `GET` | `/api/showrooms/sitemap-data` | 🌐 public | routes/showrooms.ts:160 |
| `POST` | `/api/showrooms/:id/newsletter` | ⚪ optional | routes/showrooms.ts:189 |
| `GET` | `/api/showrooms/:id/newsletter` | 🔒 auth | routes/showrooms.ts:207 |
| `PATCH` | `/api/showrooms/:id/spotlight` | 🔒 auth | routes/showrooms.ts:220 |
| `GET` | `/api/showrooms/:id` | ⚪ optional | routes/showrooms.ts:253 |
| `POST` | `/api/showrooms/` | 🔒 auth | routes/showrooms.ts:266 |
| `PUT` | `/api/showrooms/:id` | 🔒 auth | routes/showrooms.ts:353 |
| `DELETE` | `/api/showrooms/:id` | 🔒 auth | routes/showrooms.ts:449 |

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
| `GET` | `/api/stories/` | ⚪ optional | routes/stories.ts:51 |
| `GET` | `/api/stories/user/:userId` | ⚪ optional | routes/stories.ts:66 |
| `POST` | `/api/stories/` | 🔒 auth | routes/stories.ts:81 |
| `POST` | `/api/stories/:id/view` | 🔒 auth | routes/stories.ts:93 |
| `POST` | `/api/stories/:id/reactions` | 🔒 auth | routes/stories.ts:102 |
| `GET` | `/api/stories/:id/comments` | 🔒 auth | routes/stories.ts:116 |
| `POST` | `/api/stories/:id/comments` | 🔒 auth | routes/stories.ts:124 |
| `DELETE` | `/api/stories/:id` | 🔒 auth | routes/stories.ts:141 |

## subscriptions — Business subscription lifecycle

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/subscriptions/plans` | 🌐 public | routes/subscriptions.ts:87 |
| `GET` | `/api/subscriptions/my` | 🔒 auth | routes/subscriptions.ts:123 |
| `POST` | `/api/subscriptions/create` | 🔒 auth | routes/subscriptions.ts:158 |
| `POST` | `/api/subscriptions/cancel` | 🔒 auth | routes/subscriptions.ts:258 |
| `POST` | `/api/subscriptions/webhook` | 🌐 public | routes/subscriptions.ts:302 |

## subscriptionsEtb — Prepaid ETB subscriptions through Chapa (Phase 1).

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/subscriptions/quote` | 🌐 public | routes/subscriptionsEtb.ts:56 |
| `POST` | `/api/subscriptions/checkout` | 🌐 public | routes/subscriptionsEtb.ts:65 |
| `POST` | `/api/subscriptions/webhook/chapa` | 🌐 public | routes/subscriptionsEtb.ts:82 |
| `GET` | `/api/subscriptions/chapa/callback` | 🌐 public | routes/subscriptionsEtb.ts:105 |
| `GET` | `/api/subscriptions/payments` | 🌐 public | routes/subscriptionsEtb.ts:127 |
| `GET` | `/api/subscriptions/payments/:ref/status` | 🌐 public | routes/subscriptionsEtb.ts:137 |
| `GET` | `/api/subscriptions/payments/:id/receipt` | 🌐 public | routes/subscriptionsEtb.ts:154 |
| `GET` | `/api/subscriptions/chapa/sandbox` | 🌐 public | routes/subscriptionsEtb.ts:172 |
| `POST` | `/api/subscriptions/chapa/sandbox/pay` | 🌐 public | routes/subscriptionsEtb.ts:189 |

## suggestions — suggestions

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/suggestions/people` | 🔒 auth | routes/suggestions.ts:10 |
| `POST` | `/api/suggestions/dismiss/:targetUserId` | 🔒 auth | routes/suggestions.ts:75 |

## telegram — telegram

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/telegram/connect` | 🔒 auth | routes/telegram.ts:39 |
| `POST` | `/api/telegram/disconnect` | 🔒 auth | routes/telegram.ts:62 |
| `DELETE` | `/api/telegram/disconnect` | 🔒 auth | routes/telegram.ts:63 |
| `GET` | `/api/telegram/status` | 🔒 auth | routes/telegram.ts:65 |
| `PUT` | `/api/telegram/notifications` | 🔒 auth | routes/telegram.ts:79 |
| `POST` | `/api/telegram/test` | 🔒 auth | routes/telegram.ts:95 |

## tracking — public parcel tracking (Transport & Logistics audit F-003;

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/track/:ref` | 🌐 public | routes/tracking.ts:30 |

## trending — trending

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/trending/` | ⚪ optional | routes/trending.ts:54 |
| `GET` | `/api/trending/warm` | ⚪ optional | routes/trending.ts:76 |

## upload — upload

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/upload/` | 🔒 auth | routes/upload.ts:74 |
| `POST` | `/api/upload/multiple` | 🔒 auth | routes/upload.ts:121 |

## variants — variants

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/variants/product/:productId` | ⚪ optional | routes/variants.ts:25 |
| `POST` | `/api/variants/product/:productId` | 🔒 auth | routes/variants.ts:80 |
| `PUT` | `/api/variants/:id` | 🔒 auth | routes/variants.ts:99 |
| `DELETE` | `/api/variants/:id` | 🔒 auth | routes/variants.ts:121 |

## verification — verification

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/verification/documents` | 🔒 auth | routes/verification.ts:62 |
| `POST` | `/api/verification/request` | 🔒 auth | routes/verification.ts:79 |
| `GET` | `/api/verification/status` | 🔒 auth | routes/verification.ts:127 |
| `GET` | `/api/verification/my-request` | 🔒 auth | routes/verification.ts:147 |
| `GET` | `/api/verification/` | 👑 admin | routes/verification.ts:157 |
| `GET` | `/api/verification/:id/documents` | 🔒 auth | routes/verification.ts:174 |
| `PUT` | `/api/verification/:id/approve` | 👑 admin | routes/verification.ts:197 |
| `PUT` | `/api/verification/:id/reject` | 👑 admin | routes/verification.ts:212 |

## wallet — Wallet management

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/wallet/me` | 🔒 auth | routes/wallet.ts:106 |
| `POST` | `/api/wallet/topup` | 🔒 auth | routes/wallet.ts:117 |
| `POST` | `/api/wallet/withdraw` | 🔒 auth | routes/wallet.ts:130 |
| `POST` | `/api/wallet/debit` | 🔒 auth | routes/wallet.ts:144 |
| `POST` | `/api/wallet/refund` | 🔒 auth | routes/wallet.ts:157 |
| `POST` | `/api/wallet/topup/chapa` | 🔒 auth | routes/wallet.ts:172 |
| `GET` | `/api/wallet/topup/chapa/sandbox` | 🌐 public | routes/wallet.ts:209 |
| `GET` | `/api/wallet/topup/chapa/verify/:tx_ref` | 🌐 public | routes/wallet.ts:224 |
| `POST` | `/api/wallet/topup/stripe` | 🔒 auth | routes/wallet.ts:296 |

## wishlists — wishlists

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/wishlists/` | 🔒 auth | routes/wishlists.ts:8 |
| `GET` | `/api/price-alerts/` | 🔒 auth | routes/wishlists.ts:8 |
| `GET` | `/api/wishlists/check/:productId` | 🔒 auth | routes/wishlists.ts:19 |
| `GET` | `/api/price-alerts/check/:productId` | 🔒 auth | routes/wishlists.ts:19 |
| `POST` | `/api/wishlists/` | 🔒 auth | routes/wishlists.ts:26 |
| `POST` | `/api/price-alerts/` | 🔒 auth | routes/wishlists.ts:26 |
| `DELETE` | `/api/wishlists/:productId` | 🔒 auth | routes/wishlists.ts:35 |
| `DELETE` | `/api/price-alerts/:productId` | 🔒 auth | routes/wishlists.ts:35 |
| `GET` | `/api/wishlists/price-alerts` | 🔒 auth | routes/wishlists.ts:44 |
| `GET` | `/api/price-alerts/price-alerts` | 🔒 auth | routes/wishlists.ts:44 |
| `POST` | `/api/wishlists/price-alerts` | 🔒 auth | routes/wishlists.ts:54 |
| `POST` | `/api/price-alerts/price-alerts` | 🔒 auth | routes/wishlists.ts:54 |
| `DELETE` | `/api/wishlists/price-alerts/:productId` | 🔒 auth | routes/wishlists.ts:67 |
| `DELETE` | `/api/price-alerts/price-alerts/:productId` | 🔒 auth | routes/wishlists.ts:67 |

---

*Endpoint-level request/response schemas live in the module source under
`backend/routes/`. Machine-readable versions: [`openapi.json`](openapi.json) (OpenAPI 3.1,
committed) and `backend/api-catalog.json` (generated locally).*