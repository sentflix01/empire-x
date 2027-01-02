# Nodbusiness — API Reference

> **AUTO-GENERATED** from the route sources by `backend/scripts/generate-api-docs.js`.
> Do not hand-edit. After any route change run `npm run docs:api` (in `backend/`)
> and commit the regenerated file in the same PR.
> Endpoints: **628** across **76** mounted modules · Generated: 2027-01-02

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
- [`admin`](#admin--admin) (27)
- [`ai`](#ai--ai) (4)
- [`appeals`](#appeals--appeals-against-moderation-decisions-audit-nb-012) (6)
- [`auth`](#auth--authentication-endpoints) (27)
- [`bannerSlides`](#bannerslides--get--apibanner-slides-----------------public-the-active-slides-in-order-at-most-max_active) (6)
- [`businessApiKeys`](#businessapikeys--business-api-key-management) (3)
- [`businessAppointments`](#businessappointments--bookable-services-weekly-hours-and-the) (14)
- [`businessClasses`](#businessclasses--a-schools-course-intakes-and-classes-with-a) (4)
- [`businessDeliveries`](#businessdeliveries--parcel-tracking-by-reference-number) (4)
- [`businessDelivery`](#businessdelivery--a-businesss-pickup-and-delivery-choices) (2)
- [`businessDetails`](#businessdetails--contact-links-legal-details-and-the-return) (2)
- [`businesses`](#businesses--businesses) (16)
- [`businessReviews`](#businessreviews--reviews-of-a-business-by-verified-customers) (5)
- [`businessRewards`](#businessrewards--the-numbers-behind-a-businesss-rewards-decisions-2027-01-02) (2)
- [`businessRooms`](#businessrooms--a-businesss-room-types-and-its-bookings-calendar) (5)
- [`businessTours`](#businesstours--a-businesss-tours-and-their-departure-dates) (7)
- [`businessWebhooks`](#businesswebhooks--business-webhook-management) (4)
- [`cart`](#cart--cart) (5)
- [`commission`](#commission--platform-commission-tracking) (2)
- [`coupons`](#coupons--coupons) (6)
- [`credentials`](#credentials--certificates-and-awards-on-a-persons-profile) (4)
- [`delivery`](#delivery--delivery) (2)
- [`devops`](#devops--devops) (19)
- [`directOrders`](#directorders--buy-by-paying-the-seller-directly-guest-or-signed-in) (41)
- [`docs`](#docs--docs) (1)
- [`externalSources`](#externalsources--external-data-sources) (9)
- [`feed`](#feed--the-business-feed-built-on-the-server) (1)
- [`flags`](#flags--flags) (82)
- [`friends`](#friends--friends) (1)
- [`giftCards`](#giftcards--gift-cards-and-packages-a-business-sells-beauty-) (7)
- [`hashtags`](#hashtags--hashtags) (3)
- [`index`](#index--server-endpoints-indexts) (6)
- [`internalJobs`](#internaljobs--run-scheduled-jobs-on-request) (1)
- [`locations`](#locations--live-gps-location-for-enterprise-businesses) (2)
- [`locationSharing`](#locationsharing--locationsharing) (4)
- [`loyalty`](#loyalty--the-loyalty-card-website-section-pro-decisions) (6)
- [`maps`](#maps--maps) (3)
- [`memberships`](#memberships--the-memberships-website-section-pro-decisions) (3)
- [`messages`](#messages--conversations-and-real-time-messaging) (51)
- [`mfa`](#mfa--managing-two-factor-sign-in-audit-f-017-mounted-at) (6)
- [`moderation`](#moderation--reports-and-the-moderation-queue) (4)
- [`notifications`](#notifications--notifications) (7)
- [`orders`](#orders--orders-stripe--chapa-payments-webhooks) (11)
- [`phoneAuth`](#phoneauth--sign-up-and-sign-in-with-a-phone-number-free-of-message-costs) (8)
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
- [`reviews`](#reviews--reviews) (4)
- [`rooms`](#rooms--availability-per-night-and-closed-nights-for-a-room-type) (2)
- [`saves`](#saves--saves) (4)
- [`search`](#search--cross-entity-full-text-search) (1)
- [`sharePreview`](#sharepreview--link-preview-data-for-shared-business-and-product-links) (4)
- [`showrooms`](#showrooms--showrooms) (16)
- [`social`](#social--how-you-relate-to-another-person-and-your-privacy) (15)
- [`stories`](#stories--stories) (8)
- [`subscriptions`](#subscriptions--business-subscription-lifecycle) (6)
- [`subscriptionsEtb`](#subscriptionsetb--prepaid-etb-subscriptions-through-chapa-phase-1) (10)
- [`suggestions`](#suggestions--suggestions) (2)
- [`telegram`](#telegram--telegram) (6)
- [`tracking`](#tracking--public-parcel-tracking-transport--logistics-audit-f-003) (1)
- [`trending`](#trending--trending) (2)
- [`upload`](#upload--upload) (2)
- [`variants`](#variants--variants) (4)
- [`verification`](#verification--verification) (8)
- [`waitingList`](#waitinglist--the-waiting-list-website-section-pro-decisions) (6)
- [`wallet`](#wallet--wallet-management) (9)
- [`whatsappWebhook`](#whatsappwebhook--messages-from-whatsapp-meta-cloud-api-for-phone-sign-in-libwhatsapplogints) (2)
- [`wishlists`](#wishlists--wishlists) (14)


## admin — admin

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/admin/stats` | 👑 admin | routes/admin.ts:42 |
| `GET` | `/api/admin/users` | 👑 admin | routes/admin.ts:70 |
| `PUT` | `/api/admin/users/:id/role` | 👑 admin | routes/admin.ts:103 |
| `DELETE` | `/api/admin/users/:id` | 👑 admin | routes/admin.ts:142 |
| `POST` | `/api/admin/users/:id/ban` | 👑 admin | routes/admin.ts:215 |
| `POST` | `/api/admin/users/:id/unban` | 👑 admin | routes/admin.ts:230 |
| `GET` | `/api/admin/verifications` | 👑 admin | routes/admin.ts:245 |
| `POST` | `/api/admin/verifications/:userId` | 👑 admin | routes/admin.ts:260 |
| `DELETE` | `/api/admin/verifications/:userId` | 👑 admin | routes/admin.ts:280 |
| `GET` | `/api/admin/deleted-accounts` | 👑 admin | routes/admin.ts:293 |
| `GET` | `/api/admin/business-deletions` | 👑 admin | routes/admin.ts:306 |
| `POST` | `/api/admin/business-deletions/:id/approve` | 👑 admin | routes/admin.ts:338 |
| `POST` | `/api/admin/business-deletions/:id/reject` | 👑 admin | routes/admin.ts:346 |
| `GET` | `/api/admin/posts` | 👑 admin | routes/admin.ts:357 |
| `DELETE` | `/api/admin/posts/:id` | 👑 admin | routes/admin.ts:392 |
| `GET` | `/api/admin/products` | 👑 admin | routes/admin.ts:402 |
| `DELETE` | `/api/admin/products/:id` | 👑 admin | routes/admin.ts:416 |
| `GET` | `/api/admin/showrooms` | 👑 admin | routes/admin.ts:425 |
| `POST` | `/api/admin/showrooms/:id/takedown` | 👑 admin | routes/admin.ts:456 |
| `POST` | `/api/admin/showrooms/:id/restore` | 👑 admin | routes/admin.ts:473 |
| `GET` | `/api/admin/enterprise` | 👑 admin | routes/admin.ts:495 |
| `PUT` | `/api/admin/enterprise/:id` | 👑 admin | routes/admin.ts:501 |
| `DELETE` | `/api/admin/enterprise/:id` | 👑 admin | routes/admin.ts:513 |
| `GET` | `/api/admin/orders` | 👑 admin | routes/admin.ts:522 |
| `PUT` | `/api/admin/users/:id/verify` | 👑 admin | routes/admin.ts:540 |
| `GET` | `/api/admin/stats/revenue` | 👑 admin | routes/admin.ts:549 |
| `GET` | `/api/admin/audit-logs` | 👑 admin | routes/admin.ts:569 |

## ai — ai

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/ai/status` | 🌐 public | routes/ai.ts:36 |
| `POST` | `/api/ai/generate-description` | 🔒 auth | routes/ai.ts:62 |
| `POST` | `/api/ai/chat` | 🔒 auth | routes/ai.ts:184 |
| `POST` | `/api/ai/chat/stream` | 🔒 auth | routes/ai.ts:210 |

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
| `POST` | `/api/auth/register` | 🌐 public | routes/auth.ts:308 |
| `POST` | `/api/auth/verify-otp` | 🌐 public | routes/auth.ts:412 |
| `POST` | `/api/auth/resend-otp` | 🌐 public | routes/auth.ts:502 |
| `POST` | `/api/auth/demo` | 🌐 public | routes/auth.ts:546 |
| `POST` | `/api/auth/demo/exit` | 🌐 public | routes/auth.ts:615 |
| `POST` | `/api/auth/demo/reset` | 🌐 public | routes/auth.ts:635 |
| `POST` | `/api/auth/workspace` | 🔒 auth | routes/auth.ts:653 |
| `POST` | `/api/auth/onboarding-mode` | 🌐 public | routes/auth.ts:659 |
| `POST` | `/api/auth/login-code` | 🌐 public | routes/auth.ts:709 |
| `POST` | `/api/auth/login-code/verify` | 🌐 public | routes/auth.ts:743 |
| `POST` | `/api/auth/login` | 🌐 public | routes/auth.ts:801 |
| `POST` | `/api/auth/mfa/verify` | 🌐 public | routes/auth.ts:920 |
| `POST` | `/api/auth/google` | 🌐 public | routes/auth.ts:985 |
| `POST` | `/api/auth/google/complete` | 🌐 public | routes/auth.ts:1161 |
| `POST` | `/api/auth/confirm-age` | 🔒 auth | routes/auth.ts:1224 |
| `GET` | `/api/auth/me` | 🔒 auth | routes/auth.ts:1290 |
| `GET` | `/api/auth/me/export` | 🔒 auth | routes/auth.ts:1343 |
| `GET` | `/api/auth/me/deletion-summary` | 🔒 auth | routes/auth.ts:1356 |
| `DELETE` | `/api/auth/me` | 🔒 auth | routes/auth.ts:1368 |
| `POST` | `/api/auth/forgot-password` | 🌐 public | routes/auth.ts:1422 |
| `POST` | `/api/auth/reset-password` | 🌐 public | routes/auth.ts:1458 |
| `PUT` | `/api/auth/update-name` | 🔒 auth | routes/auth.ts:1509 |
| `PUT` | `/api/auth/language` | 🔒 auth | routes/auth.ts:1532 |
| `PUT` | `/api/auth/change-password` | 🔒 auth | routes/auth.ts:1546 |
| `POST` | `/api/auth/refresh` | 🌐 public | routes/auth.ts:1585 |
| `POST` | `/api/auth/logout` | 🌐 public | routes/auth.ts:1674 |
| `POST` | `/api/auth/logout-all` | 🔒 auth | routes/auth.ts:1714 |

## bannerSlides — GET  /api/banner-slides                — public: the active slides in order, at most MAX_ACTIVE.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/banner-slides/` | 👑 admin | routes/bannerSlides.ts:150 |
| `GET` | `/api/banner-slides/admin` | 👑 admin | routes/bannerSlides.ts:165 |
| `POST` | `/api/banner-slides/admin` | 👑 admin | routes/bannerSlides.ts:175 |
| `PUT` | `/api/banner-slides/admin/order` | 👑 admin | routes/bannerSlides.ts:199 |
| `PATCH` | `/api/banner-slides/admin/:id` | 👑 admin | routes/bannerSlides.ts:225 |
| `DELETE` | `/api/banner-slides/admin/:id` | 👑 admin | routes/bannerSlides.ts:257 |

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
| `POST` | `/api/businesses/:businessId/availability/blocks` | 🔒 auth | routes/businessAppointments.ts:361 |
| `DELETE` | `/api/businesses/:businessId/availability/blocks/:blockId` | 🔒 auth | routes/businessAppointments.ts:379 |
| `GET` | `/api/businesses/:businessId/appointments` | 🔒 auth | routes/businessAppointments.ts:391 |
| `GET` | `/api/businesses/:businessId/staff` | 🔒 auth | routes/businessAppointments.ts:479 |
| `POST` | `/api/businesses/:businessId/staff` | 🔒 auth | routes/businessAppointments.ts:487 |
| `PUT` | `/api/businesses/:businessId/staff/:staffId` | 🔒 auth | routes/businessAppointments.ts:517 |
| `DELETE` | `/api/businesses/:businessId/staff/:staffId` | 🔒 auth | routes/businessAppointments.ts:543 |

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

## businessDetails — contact links, legal details and the return

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/details/` | ⚪ optional | routes/businessDetails.ts:29 |
| `PUT` | `/api/businesses/:businessId/details/` | 🔒 auth | routes/businessDetails.ts:46 |

## businesses — businesses

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/` | ⚪ optional | routes/businesses.ts:112 |
| `GET` | `/api/businesses/mine/overview` | 🔒 auth | routes/businesses.ts:136 |
| `GET` | `/api/businesses/mine/waiting-count` | 🔒 auth | routes/businesses.ts:147 |
| `GET` | `/api/businesses/:id` | ⚪ optional | routes/businesses.ts:157 |
| `POST` | `/api/businesses/` | 🔒 auth | routes/businesses.ts:169 |
| `PUT` | `/api/businesses/:id` | 🔒 auth | routes/businesses.ts:206 |
| `DELETE` | `/api/businesses/:id` | 🔒 auth | routes/businesses.ts:232 |
| `GET` | `/api/businesses/:id/deletion` | 🔒 auth | routes/businesses.ts:286 |
| `POST` | `/api/businesses/:id/deletion-requests` | 🔒 auth | routes/businesses.ts:308 |
| `POST` | `/api/businesses/:id/deletion-requests/cancel` | 🔒 auth | routes/businesses.ts:348 |
| `GET` | `/api/businesses/:id/closing-notice` | 🌐 public | routes/businesses.ts:363 |
| `GET` | `/api/businesses/:id/payment-accounts` | 🔒 auth | routes/businesses.ts:420 |
| `POST` | `/api/businesses/:id/payment-accounts` | 🔒 auth | routes/businesses.ts:428 |
| `PUT` | `/api/businesses/:id/payment-accounts/:accountId` | 🔒 auth | routes/businesses.ts:446 |
| `DELETE` | `/api/businesses/:id/payment-accounts/:accountId` | 🔒 auth | routes/businesses.ts:470 |
| `GET` | `/api/businesses/:id/checkout-info` | ⚪ optional | routes/businesses.ts:484 |

## businessReviews — Reviews of a business by verified customers.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/reviews/` | ⚪ optional | routes/businessReviews.ts:68 |
| `GET` | `/api/businesses/:businessId/reviews/mine` | 🔒 auth | routes/businessReviews.ts:96 |
| `POST` | `/api/businesses/:businessId/reviews/` | 🔒 auth | routes/businessReviews.ts:113 |
| `DELETE` | `/api/businesses/:businessId/reviews/:reviewId` | 🔒 auth | routes/businessReviews.ts:166 |
| `PUT` | `/api/businesses/:businessId/reviews/:reviewId/status` | 👑 admin | routes/businessReviews.ts:184 |

## businessRewards — the numbers behind a business's rewards (DECISIONS 2027-01-02).

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/rewards/` | 🔒 auth | routes/businessRewards.ts:28 |
| `PUT` | `/api/businesses/:businessId/rewards/:kind` | 👑 admin | routes/businessRewards.ts:42 |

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
| `GET` | `/api/business-webhooks/` | 🔒 auth | routes/businessWebhooks.ts:74 |
| `POST` | `/api/business-webhooks/` | 🔒 auth | routes/businessWebhooks.ts:98 |
| `PUT` | `/api/business-webhooks/:id` | 🔒 auth | routes/businessWebhooks.ts:153 |
| `DELETE` | `/api/business-webhooks/:id` | 🔒 auth | routes/businessWebhooks.ts:248 |

## cart — cart

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/cart/` | 🔒 auth | routes/cart.ts:11 |
| `POST` | `/api/cart/add` | 🔒 auth | routes/cart.ts:29 |
| `PUT` | `/api/cart/:itemId` | 🔒 auth | routes/cart.ts:61 |
| `DELETE` | `/api/cart/:itemId` | 🔒 auth | routes/cart.ts:83 |
| `DELETE` | `/api/cart/` | 🔒 auth | routes/cart.ts:90 |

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

## credentials — certificates and awards on a person's profile

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/credentials/` | 🔒 auth | routes/credentials.ts:33 |
| `POST` | `/api/credentials/` | 🔒 auth | routes/credentials.ts:48 |
| `PUT` | `/api/credentials/:id` | 🔒 auth | routes/credentials.ts:58 |
| `DELETE` | `/api/credentials/:id` | 🔒 auth | routes/credentials.ts:68 |

## delivery — delivery

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/delivery/order/:orderId` | 🔒 auth | routes/delivery.ts:16 |
| `POST` | `/api/delivery/` | 🔒 auth | routes/delivery.ts:48 |

## devops — devops

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/devops/` | 👑 admin | routes/devops.ts:14 |
| `GET` | `/api/devops/stats` | 👑 admin | routes/devops.ts:22 |
| `POST` | `/api/devops/` | 👑 admin | routes/devops.ts:37 |
| `PUT` | `/api/devops/:id` | 👑 admin | routes/devops.ts:54 |
| `DELETE` | `/api/devops/:id` | 👑 admin | routes/devops.ts:73 |
| `GET` | `/api/devops/errors` | 👑 admin | routes/devops.ts:90 |
| `GET` | `/api/devops/errors/stats` | 👑 admin | routes/devops.ts:118 |
| `PATCH` | `/api/devops/errors/:id/resolve` | 👑 admin | routes/devops.ts:151 |
| `PUT` | `/api/devops/errors/:id/resolve` | 👑 admin | routes/devops.ts:152 |
| `PATCH` | `/api/devops/errors/resolve-all` | 👑 admin | routes/devops.ts:154 |
| `POST` | `/api/devops/errors/:id/to-ticket` | 👑 admin | routes/devops.ts:170 |
| `POST` | `/api/devops/errors/report` | ⚪ optional | routes/devops.ts:215 |
| `GET` | `/api/devops/versions` | 👑 admin | routes/devops.ts:247 |
| `PUT` | `/api/devops/versions` | 👑 admin | routes/devops.ts:254 |
| `PUT` | `/api/devops/versions/:version` | 👑 admin | routes/devops.ts:267 |
| `GET` | `/api/devops/health-summary` | 👑 admin | routes/devops.ts:290 |
| `GET` | `/api/devops/telemetry` | 👑 admin | routes/devops.ts:309 |
| `POST` | `/api/devops/copilot` | 👑 admin | routes/devops.ts:448 |
| `GET` | `/api/devops/scorecard` | 👑 admin | routes/devops.ts:471 |

## directOrders — Buy by paying the seller directly (guest or signed in).

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/direct-orders/checkout-info` | ⚪ optional | routes/directOrders.ts:207 |
| `POST` | `/api/direct-orders/requests` | ⚪ optional | routes/directOrders.ts:341 |
| `POST` | `/api/direct-orders/bookings` | ⚪ optional | routes/directOrders.ts:449 |
| `POST` | `/api/direct-orders/tour-bookings` | ⚪ optional | routes/directOrders.ts:585 |
| `POST` | `/api/direct-orders/` | ⚪ optional | routes/directOrders.ts:844 |
| `POST` | `/api/direct-orders/cart` | ⚪ optional | routes/directOrders.ts:857 |
| `POST` | `/api/direct-orders/quote` | ⚪ optional | routes/directOrders.ts:880 |
| `GET` | `/api/direct-orders/:id/items` | 🔒 auth | routes/directOrders.ts:914 |
| `POST` | `/api/direct-orders/link/:token/confirm-contact` | 🌐 public | routes/directOrders.ts:981 |
| `GET` | `/api/direct-orders/link/:token` | 🌐 public | routes/directOrders.ts:1013 |
| `POST` | `/api/direct-orders/link/:token/report-payment` | 🌐 public | routes/directOrders.ts:1061 |
| `POST` | `/api/direct-orders/:id/report-payment` | 🔒 auth | routes/directOrders.ts:1069 |
| `POST` | `/api/direct-orders/:id/confirm-payment` | 🔒 auth | routes/directOrders.ts:1079 |
| `POST` | `/api/direct-orders/:id/reject-payment` | 🔒 auth | routes/directOrders.ts:1116 |
| `GET` | `/api/direct-orders/menu/times` | 🌐 public | routes/directOrders.ts:1153 |
| `POST` | `/api/direct-orders/menu/quote` | ⚪ optional | routes/directOrders.ts:1167 |
| `POST` | `/api/direct-orders/menu` | ⚪ optional | routes/directOrders.ts:1185 |
| `POST` | `/api/direct-orders/catering` | ⚪ optional | routes/directOrders.ts:1331 |
| `POST` | `/api/direct-orders/event-request` | ⚪ optional | routes/directOrders.ts:1332 |
| `POST` | `/api/direct-orders/quote-request` | ⚪ optional | routes/directOrders.ts:1371 |
| `POST` | `/api/direct-orders/job-application` | ⚪ optional | routes/directOrders.ts:1456 |
| `POST` | `/api/direct-orders/vehicle-enquiry` | ⚪ optional | routes/directOrders.ts:1518 |
| `POST` | `/api/direct-orders/unit-enquiry` | ⚪ optional | routes/directOrders.ts:1589 |
| `POST` | `/api/direct-orders/animal-enquiry` | ⚪ optional | routes/directOrders.ts:1724 |
| `POST` | `/api/direct-orders/item-enquiry` | ⚪ optional | routes/directOrders.ts:1732 |
| `POST` | `/api/direct-orders/lot-request` | ⚪ optional | routes/directOrders.ts:1746 |
| `POST` | `/api/direct-orders/enrolments` | ⚪ optional | routes/directOrders.ts:1837 |
| `POST` | `/api/direct-orders/:id/offer-place` | 🔒 auth | routes/directOrders.ts:1964 |
| `POST` | `/api/direct-orders/school-application` | ⚪ optional | routes/directOrders.ts:2012 |
| `POST` | `/api/direct-orders/gifts` | ⚪ optional | routes/directOrders.ts:2080 |
| `POST` | `/api/direct-orders/memberships` | 🔒 auth | routes/directOrders.ts:2136 |
| `POST` | `/api/direct-orders/:id/resend-gift-code` | 🔒 auth | routes/directOrders.ts:2197 |
| `POST` | `/api/direct-orders/appointments` | ⚪ optional | routes/directOrders.ts:2247 |
| `POST` | `/api/direct-orders/link/:token/cancel` | 🌐 public | routes/directOrders.ts:2461 |
| `POST` | `/api/direct-orders/:id/cancel-booking` | 🔒 auth | routes/directOrders.ts:2469 |
| `POST` | `/api/direct-orders/:id/attended` | 🔒 auth | routes/directOrders.ts:2483 |
| `POST` | `/api/direct-orders/:id/no-show` | 🔒 auth | routes/directOrders.ts:2499 |
| `POST` | `/api/direct-orders/:id/set-price` | 🔒 auth | routes/directOrders.ts:2517 |
| `POST` | `/api/direct-orders/:id/decline-request` | 🔒 auth | routes/directOrders.ts:2574 |
| `GET` | `/api/direct-orders/link/:token/receipt` | 🌐 public | routes/directOrders.ts:2616 |
| `GET` | `/api/direct-orders/:id/receipt` | 🔒 auth | routes/directOrders.ts:2624 |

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
| `GET` | `/api/feed/businesses` | ⚪ optional | routes/feed.ts:46 |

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
| `GET` | `/api/flags/latest-news` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/learner-details` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/loyalty-card` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/meeting-modes` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/memberships` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/menu-ordering` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/multi-item-checkout` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/my-business` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/order-times` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/parcel-tracking` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/product-variants` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/professional-starter-content` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/publish-acknowledgements` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/quick-actions` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/quote-requests` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/rental-options` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/rentals-by-day` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/repeat-orders` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/school-applications` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/section-backgrounds` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/section-copies` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/section-layouts` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/site-pages` | ⚪ optional | routes/flags.ts:35 |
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
| `GET` | `/api/flags/waiting-list` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/website-history` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/weekly-lessons` | ⚪ optional | routes/flags.ts:35 |
| `GET` | `/api/flags/navigation-v2` | ⚪ optional | routes/flags.ts:117 |
| `GET` | `/api/flags/language-picker` | ⚪ optional | routes/flags.ts:124 |
| `GET` | `/api/flags/` | 🔒 auth | routes/flags.ts:130 |
| `GET` | `/api/flags/:name` | 🔒 auth | routes/flags.ts:144 |
| `PUT` | `/api/flags/:name` | 👑 admin | routes/flags.ts:151 |

## friends — friends

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/friends/mutual` | 🔒 auth | routes/friends.ts:20 |

## giftCards — gift cards and packages a business sells (Beauty &

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/businesses/:businessId/gift-offers` | ⚪ optional | routes/giftCards.ts:123 |
| `POST` | `/api/businesses/:businessId/gift-offers` | 🔒 auth | routes/giftCards.ts:141 |
| `PUT` | `/api/businesses/:businessId/gift-offers/:offerId` | 🔒 auth | routes/giftCards.ts:163 |
| `DELETE` | `/api/businesses/:businessId/gift-offers/:offerId` | 🔒 auth | routes/giftCards.ts:186 |
| `GET` | `/api/businesses/:businessId/gift-codes` | 🔒 auth | routes/giftCards.ts:201 |
| `POST` | `/api/businesses/:businessId/gift-codes/lookup` | 🔒 auth | routes/giftCards.ts:217 |
| `POST` | `/api/businesses/:businessId/gift-codes/redeem` | 🔒 auth | routes/giftCards.ts:231 |

## hashtags — hashtags

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/hashtags/trending` | 🌐 public | routes/hashtags.ts:49 |
| `GET` | `/api/hashtags/:name` | ⚪ optional | routes/hashtags.ts:78 |
| `GET` | `/api/hashtags/:name/posts` | ⚪ optional | routes/hashtags.ts:102 |

## index — Server endpoints (index.ts)

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/livez` | 🌐 public | index.ts:132 |
| `GET` | `/readyz` | 🌐 public | index.ts:133 |
| `GET` | `/api/health` | ⚪ optional | index.ts:351 |
| `GET` | `/health` | ⚪ optional | index.ts:351 |
| `GET` | `/api/metrics` | 👑 admin | index.ts:438 |
| `GET` | `/metrics` | 👑 admin | index.ts:438 |

## internalJobs — run scheduled jobs on request.

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/internal/jobs/:name` | 🌐 public | routes/internalJobs.ts:133 |

## locations — Live GPS location for Enterprise businesses

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/locations/update` | 🔒 auth | routes/locations.ts:36 |
| `GET` | `/api/locations/:businessId` | ⚪ optional | routes/locations.ts:110 |

## locationSharing — locationSharing

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/location-sharing/` | 🔒 auth | routes/locationSharing.ts:15 |
| `GET` | `/api/location-sharing/friends` | 🔒 auth | routes/locationSharing.ts:20 |
| `PUT` | `/api/location-sharing/` | 🔒 auth | routes/locationSharing.ts:25 |
| `PUT` | `/api/location-sharing/position` | 🔒 auth | routes/locationSharing.ts:39 |

## loyalty — the Loyalty card website section (Pro, DECISIONS

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/showrooms/:id/loyalty` | 🔒 auth | routes/loyalty.ts:47 |
| `POST` | `/api/showrooms/:id/loyalty` | 🔒 auth | routes/loyalty.ts:51 |
| `DELETE` | `/api/showrooms/:id/loyalty` | 🔒 auth | routes/loyalty.ts:60 |
| `GET` | `/api/showrooms/:id/loyalty/cards` | 🔒 auth | routes/loyalty.ts:65 |
| `POST` | `/api/showrooms/:id/loyalty/cards/:cardId/reward` | 🔒 auth | routes/loyalty.ts:70 |
| `DELETE` | `/api/showrooms/:id/loyalty/cards/:cardId/reward` | 🔒 auth | routes/loyalty.ts:77 |

## maps — maps

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/maps/nearby/product-search` | ⚪ optional | routes/maps.ts:65 |
| `GET` | `/api/maps/nearby/offers` | ⚪ optional | routes/maps.ts:151 |
| `GET` | `/api/maps/nearby` | ⚪ optional | routes/maps.ts:166 |

## memberships — the Memberships website section (Pro, DECISIONS

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/showrooms/:id/memberships` | 🔒 auth | routes/memberships.ts:30 |
| `GET` | `/api/showrooms/:id/memberships/members` | 🔒 auth | routes/memberships.ts:32 |
| `POST` | `/api/showrooms/:id/memberships/members/:orderId/end` | 🔒 auth | routes/memberships.ts:35 |

## messages — Conversations and real-time messaging

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/messages/conversations` | 🔒 auth | routes/messages.ts:236 |
| `GET` | `/api/messages/unread-count` | 🔒 auth | routes/messages.ts:247 |
| `GET` | `/api/messages/conversations/:id` | 🔒 auth | routes/messages.ts:269 |
| `POST` | `/api/messages/conversations/:id/read` | 🔒 auth | routes/messages.ts:290 |
| `POST` | `/api/messages/delivered` | 🔒 auth | routes/messages.ts:324 |
| `PUT` | `/api/messages/conversations/:id/mute` | 🔒 auth | routes/messages.ts:346 |
| `PUT` | `/api/messages/conversations/:id/archive` | 🔒 auth | routes/messages.ts:363 |
| `POST` | `/api/messages/conversations/:id/accept` | 🔒 auth | routes/messages.ts:376 |
| `DELETE` | `/api/messages/conversations/:id/for-me` | 🔒 auth | routes/messages.ts:400 |
| `POST` | `/api/messages/conversations/find-or-create` | 🔒 auth | routes/messages.ts:403 |
| `POST` | `/api/messages/conversations/business` | 🔒 auth | routes/messages.ts:508 |
| `GET` | `/api/messages/quick-replies` | 🔒 auth | routes/messages.ts:526 |
| `PUT` | `/api/messages/quick-replies` | 🔒 auth | routes/messages.ts:535 |
| `POST` | `/api/messages/conversations` | 🔒 auth | routes/messages.ts:563 |
| `PUT` | `/api/messages/conversations/:id` | 🔒 auth | routes/messages.ts:589 |
| `GET` | `/api/messages/conversations/:convId/messages` | 🔒 auth | routes/messages.ts:615 |
| `POST` | `/api/messages/conversations/:convId/messages` | 🔒 auth | routes/messages.ts:641 |
| `POST` | `/api/messages/conversations/:convId/attachments` | 🔒 auth | routes/messages.ts:685 |
| `GET` | `/api/messages/messages/:id/media` | 🔒 auth | routes/messages.ts:715 |
| `PUT` | `/api/messages/messages/:id` | 🔒 auth | routes/messages.ts:808 |
| `DELETE` | `/api/messages/messages/:id` | 🔒 auth | routes/messages.ts:809 |
| `DELETE` | `/api/messages/messages/:id/for-me` | 🔒 auth | routes/messages.ts:810 |
| `DELETE` | `/api/messages/conversations/:id/history` | 🔒 auth | routes/messages.ts:813 |
| `POST` | `/api/messages/conversations/:id/leave` | 🔒 auth | routes/messages.ts:815 |
| `POST` | `/api/messages/conversations/:id/members` | 🔒 auth | routes/messages.ts:844 |
| `DELETE` | `/api/messages/conversations/:id/members/:userId` | 🔒 auth | routes/messages.ts:863 |
| `PUT` | `/api/messages/conversations/:id/members/:userId` | 🔒 auth | routes/messages.ts:878 |
| `DELETE` | `/api/messages/conversations/:id` | 🔒 auth | routes/messages.ts:905 |
| `PUT` | `/api/messages/presence` | 🔒 auth | routes/messages.ts:924 |
| `GET` | `/api/messages/presence/:userId` | 🔒 auth | routes/messages.ts:941 |
| `PUT` | `/api/messages/presence/settings` | 🔒 auth | routes/messages.ts:967 |
| `POST` | `/api/messages/block/:targetId` | 🔒 auth | routes/messages.ts:988 |
| `DELETE` | `/api/messages/block/:targetId` | 🔒 auth | routes/messages.ts:989 |
| `GET` | `/api/messages/block/:targetId` | 🔒 auth | routes/messages.ts:994 |
| `POST` | `/api/messages/messages/:id/forward` | 🔒 auth | routes/messages.ts:1027 |
| `POST` | `/api/messages/inquiry` | 🔒 auth | routes/messages.ts:1031 |
| `POST` | `/api/messages/messages/:id/reactions` | 🔒 auth | routes/messages.ts:1103 |
| `DELETE` | `/api/messages/messages/:id/reactions` | 🔒 auth | routes/messages.ts:1129 |
| `GET` | `/api/messages/messages/:id/reactions` | 🔒 auth | routes/messages.ts:1154 |
| `GET` | `/api/messages/search` | 🔒 auth | routes/messages.ts:1182 |
| `POST` | `/api/messages/messages/:id/pin` | 🔒 auth | routes/messages.ts:1342 |
| `DELETE` | `/api/messages/messages/:id/pin` | 🔒 auth | routes/messages.ts:1385 |
| `GET` | `/api/messages/conversations/:convId/pins` | 🔒 auth | routes/messages.ts:1410 |
| `POST` | `/api/messages/saved/:id` | 🔒 auth | routes/messages.ts:1432 |
| `DELETE` | `/api/messages/saved/:id` | 🔒 auth | routes/messages.ts:1453 |
| `GET` | `/api/messages/saved` | 🔒 auth | routes/messages.ts:1465 |
| `POST` | `/api/messages/share-product` | 🔒 auth | routes/messages.ts:1487 |
| `PUT` | `/api/messages/:id` | 🔒 auth | routes/messages.ts:1540 |
| `DELETE` | `/api/messages/:id` | 🔒 auth | routes/messages.ts:1541 |
| `DELETE` | `/api/messages/:id/for-me` | 🔒 auth | routes/messages.ts:1542 |
| `POST` | `/api/messages/:id/forward` | 🔒 auth | routes/messages.ts:1543 |

## mfa — managing two-factor sign-in (audit F-017). Mounted at

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/auth/mfa/status` | 🔒 auth | routes/mfa.ts:97 |
| `POST` | `/api/auth/mfa/setup` | 🔒 auth | routes/mfa.ts:115 |
| `POST` | `/api/auth/mfa/enable` | 🔒 auth | routes/mfa.ts:136 |
| `POST` | `/api/auth/mfa/disable` | 🔒 auth | routes/mfa.ts:156 |
| `POST` | `/api/auth/mfa/email-code` | 🔒 auth | routes/mfa.ts:191 |
| `POST` | `/api/auth/mfa/recovery-codes` | 🔒 auth | routes/mfa.ts:221 |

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
| `GET` | `/api/notifications/` | 🔒 auth | routes/notifications.ts:15 |
| `GET` | `/api/notifications/unread-count` | 🔒 auth | routes/notifications.ts:89 |
| `POST` | `/api/notifications/` | 🔒 auth | routes/notifications.ts:101 |
| `PUT` | `/api/notifications/read-all` | 🔒 auth | routes/notifications.ts:121 |
| `POST` | `/api/notifications/mark-read` | 🔒 auth | routes/notifications.ts:128 |
| `PUT` | `/api/notifications/:id/read` | 🔒 auth | routes/notifications.ts:143 |
| `DELETE` | `/api/notifications/:id` | 🔒 auth | routes/notifications.ts:154 |

## orders — Orders, Stripe + Chapa payments, webhooks

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/orders/` | 🔒 auth | routes/orders.ts:86 |
| `GET` | `/api/orders/sales-summary` | 🔒 auth | routes/orders.ts:130 |
| `GET` | `/api/orders/session/:sessionId` | 🔒 auth | routes/orders.ts:146 |
| `GET` | `/api/orders/:id` | 🔒 auth | routes/orders.ts:154 |
| `POST` | `/api/orders/` | 🔒 auth | routes/orders.ts:226 |
| `PUT` | `/api/orders/:id` | 🔒 auth | routes/orders.ts:343 |
| `POST` | `/api/orders/checkout/session` | 🔒 auth | routes/orders.ts:432 |
| `POST` | `/api/orders/webhook` | 🌐 public | routes/orders.ts:746 |
| `POST` | `/api/orders/checkout/chapa` | 🌐 public | routes/orders.ts:786 |
| `GET` | `/api/orders/chapa/status/:tx_ref` | 🔒 auth | routes/orders.ts:793 |
| `GET` | `/api/orders/chapa/verify/:tx_ref` | 🌐 public | routes/orders.ts:806 |

## phoneAuth — sign up and sign in with a phone number, free of message costs

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/auth/phone/options` | 🌐 public | routes/phoneAuth.ts:111 |
| `POST` | `/api/auth/phone/telegram/start` | 🌐 public | routes/phoneAuth.ts:124 |
| `POST` | `/api/auth/phone/telegram/callback` | 🌐 public | routes/phoneAuth.ts:133 |
| `POST` | `/api/auth/phone/whatsapp/start` | 🌐 public | routes/phoneAuth.ts:166 |
| `POST` | `/api/auth/phone/whatsapp/status` | 🌐 public | routes/phoneAuth.ts:179 |
| `POST` | `/api/auth/phone/complete` | 🌐 public | routes/phoneAuth.ts:199 |
| `POST` | `/api/auth/phone/add-email` | 🔒 auth | routes/phoneAuth.ts:252 |
| `POST` | `/api/auth/phone/add-email/verify` | 🔒 auth | routes/phoneAuth.ts:285 |

## polls — polls

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/polls/:postId/vote` | 🔒 auth | routes/polls.ts:33 |
| `GET` | `/api/polls/:postId/results` | ⚪ optional | routes/polls.ts:71 |

## posts — Social feed posts

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/posts/` | ⚪ optional | routes/posts.ts:70 |
| `GET` | `/api/posts/:id` | ⚪ optional | routes/posts.ts:155 |
| `POST` | `/api/posts/` | 🔒 auth | routes/posts.ts:166 |
| `PUT` | `/api/posts/:id` | 🔒 auth | routes/posts.ts:227 |
| `DELETE` | `/api/posts/:id` | 🔒 auth | routes/posts.ts:266 |
| `GET` | `/api/posts/:id/like` | ⚪ optional | routes/posts.ts:299 |
| `POST` | `/api/posts/:id/like` | 🔒 auth | routes/posts.ts:307 |
| `PUT` | `/api/posts/:id/reaction` | 🔒 auth | routes/posts.ts:353 |
| `DELETE` | `/api/posts/:id/reaction` | 🔒 auth | routes/posts.ts:382 |
| `GET` | `/api/posts/:id/reactions` | 🔒 auth | routes/posts.ts:392 |
| `POST` | `/api/posts/:id/hide` | 🔒 auth | routes/posts.ts:412 |
| `DELETE` | `/api/posts/:id/hide` | 🔒 auth | routes/posts.ts:419 |
| `PUT` | `/api/posts/:id/settings` | 🔒 auth | routes/posts.ts:428 |
| `GET` | `/api/posts/:id/comments` | ⚪ optional | routes/posts.ts:475 |
| `POST` | `/api/posts/:id/comments` | 🔒 auth | routes/posts.ts:527 |
| `DELETE` | `/api/posts/:postId/comments/:commentId` | 🔒 auth | routes/posts.ts:580 |
| `PUT` | `/api/posts/:postId/comments/:commentId` | 🔒 auth | routes/posts.ts:606 |
| `PUT` | `/api/posts/:postId/comments/:commentId/reaction` | 🔒 auth | routes/posts.ts:620 |
| `DELETE` | `/api/posts/:postId/comments/:commentId/reaction` | 🔒 auth | routes/posts.ts:638 |

## privateFiles — GET /api/private-files/<key>?expires=…&signature=… — local development only.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/private-files/*key` | 🌐 public | routes/privateFiles.ts:20 |

## products — Marketplace products

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/products/` | ⚪ optional | routes/products.ts:87 |
| `GET` | `/api/products/mine` | 🔒 auth | routes/products.ts:203 |
| `GET` | `/api/products/lookup/:code` | 🔒 auth | routes/products.ts:227 |
| `POST` | `/api/products/import-image` | 🔒 auth | routes/products.ts:241 |
| `POST` | `/api/products/scan-batch` | 🔒 auth | routes/products.ts:279 |
| `GET` | `/api/products/:id` | ⚪ optional | routes/products.ts:349 |
| `POST` | `/api/products/` | 🔒 auth | routes/products.ts:377 |
| `PUT` | `/api/products/:id` | 🔒 auth | routes/products.ts:435 |
| `DELETE` | `/api/products/:id` | 🔒 auth | routes/products.ts:522 |
| `POST` | `/api/products/bulk-import` | 🔒 auth | routes/products.ts:536 |

## profilePartnerships — profilePartnerships

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/profile-partnerships/mine` | 🔒 auth | routes/profilePartnerships.ts:66 |
| `GET` | `/api/profile-partnerships/business/:businessId/products` | 🔒 auth | routes/profilePartnerships.ts:79 |
| `GET` | `/api/profile-partnerships/profile/:userId` | ⚪ optional | routes/profilePartnerships.ts:96 |
| `POST` | `/api/profile-partnerships/` | 🔒 auth | routes/profilePartnerships.ts:124 |
| `PUT` | `/api/profile-partnerships/:id/accept` | 🔒 auth | routes/profilePartnerships.ts:174 |
| `PUT` | `/api/profile-partnerships/:id/decline` | 🔒 auth | routes/profilePartnerships.ts:184 |
| `PUT` | `/api/profile-partnerships/:id/terminate` | 🔒 auth | routes/profilePartnerships.ts:194 |
| `GET` | `/api/profile-partnerships/my-commissions` | 🔒 auth | routes/profilePartnerships.ts:204 |
| `GET` | `/api/profile-partnerships/payouts` | 🔒 auth | routes/profilePartnerships.ts:234 |
| `POST` | `/api/profile-partnerships/:id/payouts` | 🔒 auth | routes/profilePartnerships.ts:256 |

## profiles — profiles

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/profiles/me` | 🔒 auth | routes/profiles.ts:154 |
| `GET` | `/api/profiles/by-user/:userId` | ⚪ optional | routes/profiles.ts:170 |
| `GET` | `/api/profiles/me/follows` | 🔒 auth | routes/profiles.ts:184 |
| `GET` | `/api/profiles/follows` | 🔒 auth | routes/profiles.ts:191 |
| `GET` | `/api/profiles/:id` | ⚪ optional | routes/profiles.ts:198 |
| `GET` | `/api/profiles/` | ⚪ optional | routes/profiles.ts:217 |
| `POST` | `/api/profiles/` | 🔒 auth | routes/profiles.ts:279 |
| `PUT` | `/api/profiles/me/upsert` | 🔒 auth | routes/profiles.ts:296 |
| `PUT` | `/api/profiles/:id` | 🔒 auth | routes/profiles.ts:316 |
| `PATCH` | `/api/profiles/me/ticker` | 🔒 auth | routes/profiles.ts:335 |
| `POST` | `/api/profiles/follow/:targetUserId` | 🔒 auth | routes/profiles.ts:365 |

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
| `GET` | `/api/push/vapid-public-key` | 🌐 public | routes/push.ts:63 |
| `POST` | `/api/push/subscribe` | 🔒 auth | routes/push.ts:68 |
| `DELETE` | `/api/push/unsubscribe` | 🔒 auth | routes/push.ts:111 |
| `DELETE` | `/api/push/subscribe` | 🔒 auth | routes/push.ts:114 |

## referral — referral

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/referral/my-code` | 🔒 auth | routes/referral.ts:13 |
| `POST` | `/api/referral/apply` | 🔒 auth | routes/referral.ts:49 |
| `POST` | `/api/referral/use` | 🔒 auth | routes/referral.ts:49 |

## returns — returns

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/returns/` | 🔒 auth | routes/returns.ts:17 |
| `GET` | `/api/returns/seller` | 🔒 auth | routes/returns.ts:35 |
| `POST` | `/api/returns/` | 🔒 auth | routes/returns.ts:51 |
| `PUT` | `/api/returns/:id/approve` | 🔒 auth | routes/returns.ts:182 |
| `PUT` | `/api/returns/:id/reject` | 🔒 auth | routes/returns.ts:183 |
| `PUT` | `/api/returns/:id` | 🔒 auth | routes/returns.ts:184 |

## reviews — reviews

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/reviews/` | ⚪ optional | routes/reviews.ts:23 |
| `GET` | `/api/reviews/product/:productId` | ⚪ optional | routes/reviews.ts:49 |
| `POST` | `/api/reviews/` | 🔒 auth | routes/reviews.ts:66 |
| `DELETE` | `/api/reviews/:id` | 🔒 auth | routes/reviews.ts:110 |

## rooms — availability per night and closed nights for a room type.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/rooms/:roomId/availability` | ⚪ optional | routes/rooms.ts:31 |
| `PUT` | `/api/rooms/:roomId/blocks/:night` | 🔒 auth | routes/rooms.ts:57 |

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
| `GET` | `/api/search/` | ⚪ optional | routes/search.ts:74 |

## sharePreview — Link-preview data for shared business and product links.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/share-preview/showroom/:slug` | 🌐 public | routes/sharePreview.ts:132 |
| `GET` | `/api/share-preview/product/:id` | 🌐 public | routes/sharePreview.ts:162 |
| `GET` | `/api/share-preview/business/:ownerId` | 🌐 public | routes/sharePreview.ts:198 |
| `GET` | `/api/share-preview/sitemap/businesses` | 🌐 public | routes/sharePreview.ts:233 |

## showrooms — showrooms

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/showrooms/` | ⚪ optional | routes/showrooms.ts:50 |
| `GET` | `/api/showrooms/slug/:slug` | ⚪ optional | routes/showrooms.ts:100 |
| `POST` | `/api/showrooms/:id/recheck/:sectionKey` | 🔒 auth | routes/showrooms.ts:133 |
| `GET` | `/api/showrooms/:id/doctor` | 🔒 auth | routes/showrooms.ts:159 |
| `GET` | `/api/showrooms/sitemap-data` | 🌐 public | routes/showrooms.ts:217 |
| `POST` | `/api/showrooms/:id/newsletter` | ⚪ optional | routes/showrooms.ts:245 |
| `GET` | `/api/showrooms/:id/newsletter` | 🔒 auth | routes/showrooms.ts:263 |
| `GET` | `/api/showrooms/:id/news` | ⚪ optional | routes/showrooms.ts:276 |
| `PATCH` | `/api/showrooms/:id/spotlight` | 🔒 auth | routes/showrooms.ts:294 |
| `GET` | `/api/showrooms/:id` | ⚪ optional | routes/showrooms.ts:332 |
| `GET` | `/api/showrooms/:id/versions` | 🔒 auth | routes/showrooms.ts:360 |
| `GET` | `/api/showrooms/:id/versions/:versionId` | 🔒 auth | routes/showrooms.ts:369 |
| `DELETE` | `/api/showrooms/:id/versions/:versionId` | 🔒 auth | routes/showrooms.ts:382 |
| `POST` | `/api/showrooms/` | 🔒 auth | routes/showrooms.ts:395 |
| `PUT` | `/api/showrooms/:id` | 🔒 auth | routes/showrooms.ts:491 |
| `DELETE` | `/api/showrooms/:id` | 🔒 auth | routes/showrooms.ts:607 |

## social — how you relate to another person, and your privacy.

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/social/relationship/:userId` | 🔒 auth | routes/social.ts:42 |
| `PUT` | `/api/social/mute/:userId` | 🔒 auth | routes/social.ts:83 |
| `DELETE` | `/api/social/mute/:userId` | 🔒 auth | routes/social.ts:84 |
| `PUT` | `/api/social/restrict/:userId` | 🔒 auth | routes/social.ts:87 |
| `DELETE` | `/api/social/restrict/:userId` | 🔒 auth | routes/social.ts:88 |
| `PUT` | `/api/social/block/:userId` | 🔒 auth | routes/social.ts:91 |
| `DELETE` | `/api/social/block/:userId` | 🔒 auth | routes/social.ts:102 |
| `GET` | `/api/social/people` | 🔒 auth | routes/social.ts:112 |
| `DELETE` | `/api/social/followers/:userId` | 🔒 auth | routes/social.ts:140 |
| `GET` | `/api/social/follow-requests` | 🔒 auth | routes/social.ts:155 |
| `GET` | `/api/social/follow-requests/sent` | 🔒 auth | routes/social.ts:177 |
| `POST` | `/api/social/follow-requests/:userId/accept` | 🔒 auth | routes/social.ts:198 |
| `DELETE` | `/api/social/follow-requests/:userId` | 🔒 auth | routes/social.ts:199 |
| `GET` | `/api/social/privacy` | 🔒 auth | routes/social.ts:209 |
| `PUT` | `/api/social/privacy` | 🔒 auth | routes/social.ts:217 |

## stories — stories

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/stories/` | ⚪ optional | routes/stories.ts:99 |
| `GET` | `/api/stories/user/:userId` | ⚪ optional | routes/stories.ts:116 |
| `POST` | `/api/stories/` | 🔒 auth | routes/stories.ts:132 |
| `POST` | `/api/stories/:id/view` | 🔒 auth | routes/stories.ts:163 |
| `POST` | `/api/stories/:id/reactions` | 🔒 auth | routes/stories.ts:176 |
| `GET` | `/api/stories/:id/comments` | 🔒 auth | routes/stories.ts:193 |
| `POST` | `/api/stories/:id/comments` | 🔒 auth | routes/stories.ts:211 |
| `DELETE` | `/api/stories/:id` | 🔒 auth | routes/stories.ts:228 |

## subscriptions — Business subscription lifecycle

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/subscriptions/plans` | 🌐 public | routes/subscriptions.ts:97 |
| `GET` | `/api/subscriptions/my` | 🔒 auth | routes/subscriptions.ts:133 |
| `GET` | `/api/subscriptions/features` | 🔒 auth | routes/subscriptions.ts:180 |
| `POST` | `/api/subscriptions/create` | 🔒 auth | routes/subscriptions.ts:202 |
| `POST` | `/api/subscriptions/cancel` | 🔒 auth | routes/subscriptions.ts:315 |
| `POST` | `/api/subscriptions/webhook` | 🌐 public | routes/subscriptions.ts:359 |

## subscriptionsEtb — Prepaid ETB subscriptions through Chapa (Phase 1).

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/subscriptions/quote` | 🔒 auth | routes/subscriptionsEtb.ts:58 |
| `POST` | `/api/subscriptions/checkout` | 🔒 auth | routes/subscriptionsEtb.ts:67 |
| `POST` | `/api/subscriptions/webhook/chapa` | 🌐 public | routes/subscriptionsEtb.ts:84 |
| `GET` | `/api/subscriptions/chapa/callback` | 🌐 public | routes/subscriptionsEtb.ts:107 |
| `GET` | `/api/subscriptions/payments` | 🔒 auth | routes/subscriptionsEtb.ts:132 |
| `GET` | `/api/subscriptions/payments/deleted-businesses` | 🔒 auth | routes/subscriptionsEtb.ts:142 |
| `GET` | `/api/subscriptions/payments/:ref/status` | 🔒 auth | routes/subscriptionsEtb.ts:150 |
| `GET` | `/api/subscriptions/payments/:id/receipt` | 🔒 auth | routes/subscriptionsEtb.ts:173 |
| `GET` | `/api/subscriptions/chapa/sandbox` | 🌐 public | routes/subscriptionsEtb.ts:191 |
| `POST` | `/api/subscriptions/chapa/sandbox/pay` | 🌐 public | routes/subscriptionsEtb.ts:210 |

## suggestions — suggestions

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/suggestions/people` | 🔒 auth | routes/suggestions.ts:19 |
| `POST` | `/api/suggestions/dismiss/:targetUserId` | 🔒 auth | routes/suggestions.ts:88 |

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
| `GET` | `/api/trending/` | ⚪ optional | routes/trending.ts:60 |
| `GET` | `/api/trending/warm` | ⚪ optional | routes/trending.ts:82 |

## upload — upload

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/upload/` | 🔒 auth | routes/upload.ts:109 |
| `POST` | `/api/upload/multiple` | 🔒 auth | routes/upload.ts:133 |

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
| `POST` | `/api/verification/documents` | 🔒 auth | routes/verification.ts:65 |
| `POST` | `/api/verification/request` | 🔒 auth | routes/verification.ts:82 |
| `GET` | `/api/verification/status` | 🔒 auth | routes/verification.ts:130 |
| `GET` | `/api/verification/my-request` | 🔒 auth | routes/verification.ts:150 |
| `GET` | `/api/verification/` | 👑 admin | routes/verification.ts:160 |
| `GET` | `/api/verification/:id/documents` | 🔒 auth | routes/verification.ts:177 |
| `PUT` | `/api/verification/:id/approve` | 👑 admin | routes/verification.ts:201 |
| `PUT` | `/api/verification/:id/reject` | 👑 admin | routes/verification.ts:224 |

## waitingList — the Waiting list website section (Pro, DECISIONS

| Method | Path | Auth | Source |
|---|---|---|---|
| `POST` | `/api/showrooms/:id/waiting-list` | ⚪ optional | routes/waitingList.ts:49 |
| `POST` | `/api/showrooms/:id/waiting-list/check` | 🌐 public | routes/waitingList.ts:76 |
| `DELETE` | `/api/showrooms/:id/waiting-list/:entryId` | 🌐 public | routes/waitingList.ts:86 |
| `GET` | `/api/showrooms/:id/waiting-list` | 🔒 auth | routes/waitingList.ts:93 |
| `POST` | `/api/showrooms/:id/waiting-list/tell` | 🔒 auth | routes/waitingList.ts:102 |
| `POST` | `/api/showrooms/:id/waiting-list/:entryId/told` | 🔒 auth | routes/waitingList.ts:116 |

## wallet — Wallet management

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/wallet/me` | 🔒 auth | routes/wallet.ts:108 |
| `POST` | `/api/wallet/topup` | 🔒 auth | routes/wallet.ts:119 |
| `POST` | `/api/wallet/withdraw` | 🔒 auth | routes/wallet.ts:132 |
| `POST` | `/api/wallet/debit` | 🔒 auth | routes/wallet.ts:147 |
| `POST` | `/api/wallet/refund` | 🔒 auth | routes/wallet.ts:160 |
| `POST` | `/api/wallet/topup/chapa` | 🔒 auth | routes/wallet.ts:175 |
| `GET` | `/api/wallet/topup/chapa/sandbox` | 🌐 public | routes/wallet.ts:212 |
| `GET` | `/api/wallet/topup/chapa/verify/:tx_ref` | 🌐 public | routes/wallet.ts:229 |
| `POST` | `/api/wallet/topup/stripe` | 🔒 auth | routes/wallet.ts:301 |

## whatsappWebhook — messages from WhatsApp (Meta Cloud API), for phone sign-in (lib/whatsappLogin.ts).

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/webhooks/whatsapp/` | 🌐 public | routes/whatsappWebhook.ts:13 |
| `POST` | `/api/webhooks/whatsapp/` | 🌐 public | routes/whatsappWebhook.ts:19 |

## wishlists — wishlists

| Method | Path | Auth | Source |
|---|---|---|---|
| `GET` | `/api/wishlists/` | 🔒 auth | routes/wishlists.ts:17 |
| `GET` | `/api/price-alerts/` | 🔒 auth | routes/wishlists.ts:17 |
| `GET` | `/api/wishlists/check/:productId` | 🔒 auth | routes/wishlists.ts:28 |
| `GET` | `/api/price-alerts/check/:productId` | 🔒 auth | routes/wishlists.ts:28 |
| `POST` | `/api/wishlists/` | 🔒 auth | routes/wishlists.ts:35 |
| `POST` | `/api/price-alerts/` | 🔒 auth | routes/wishlists.ts:35 |
| `DELETE` | `/api/wishlists/:productId` | 🔒 auth | routes/wishlists.ts:45 |
| `DELETE` | `/api/price-alerts/:productId` | 🔒 auth | routes/wishlists.ts:45 |
| `GET` | `/api/wishlists/price-alerts` | 🔒 auth | routes/wishlists.ts:54 |
| `GET` | `/api/price-alerts/price-alerts` | 🔒 auth | routes/wishlists.ts:54 |
| `POST` | `/api/wishlists/price-alerts` | 🔒 auth | routes/wishlists.ts:64 |
| `POST` | `/api/price-alerts/price-alerts` | 🔒 auth | routes/wishlists.ts:64 |
| `DELETE` | `/api/wishlists/price-alerts/:productId` | 🔒 auth | routes/wishlists.ts:78 |
| `DELETE` | `/api/price-alerts/price-alerts/:productId` | 🔒 auth | routes/wishlists.ts:78 |

---

*Endpoint-level request/response schemas live in the module source under
`backend/routes/`. Machine-readable versions: [`openapi.json`](openapi.json) (OpenAPI 3.1,
committed) and `backend/api-catalog.json` (generated locally).*