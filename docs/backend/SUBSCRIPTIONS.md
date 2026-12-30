# Backend — Subscription Tiers API Reference

> Last reviewed: 2026-12-24
> Owner: backend lead (the founder until one is hired)

> Covers the subscription lifecycle, tier enforcement, and all related endpoints.
> See also: `docs/decisions/subscription-tiers-decisions.md`

---

## Tiers and prices

| Tier | Monthly price | Products and services | Published websites |
|------|---------------|----------|-----------|
| `freemium` | Free | 50 | 1 |
| `premium` | ETB 700 or USD $9 | 10,000 | 1 |
| `pro` | ETB 1,500 or USD $19 | 20,000 | 1 |
| `enterprise` (stored as `pro` + `enterprise_until`) | Custom in ETB or USD | No limit | 1 |
| `normal` (closed) | ETB 100 or USD $1 | 50 | 1 |

**Free publishes one website (owner, 2026-12-22 and 23; `backend/lib/freeSite.ts`).** Basic sections only, one
published website, 50 products and services (drafts count), and one Free business per account. Publishing sets
`business_subscriptions.free_site_since` (migrate132) with `tier = 'freemium'`; it counts only while the tier is
`freemium`. The public visibility rule is in one place: `liveSubscriptionSql()` for SQL and
`getBusinessSubscriptionAccess().hiddenFromPublic` for routes. When the level is not enough, publishing answers
`402 subscription_required` with `requiredTier` and a `reason`: `sections`, `products`, `account` or
`card_subscription`. A second published website of the same business answers `409 website_limit` on every level. Adding an
item over the limit answers `403 product_limit` (the code covers services too).

### Section types decide the level

Not how many there are (owner, 2026-12-23; a page holds 40 at most, a technical limit). The list is
`backend/lib/builderSectionRequirements.js`; Studio's copy is `tier` in `frontend-next/lib/builderSections.ts`, and
`businessSubscriptionPolicy.test.ts` compares them.

| Level | Section types it adds |
|-------|-----------------------|
| Free (23) | hero, contact, about, services, items, menu, hours, payment_info, gallery, pricing, faq, team, social, delivery, certifications, quote_request, event_schedule, features, stats, brands, free_text, good_to_know, latest_news |
| Premium (31) | booking, gift_cards, inventory_catalog, catering, event_request, school_application, vehicles_for_sale, properties, animals, job_openings, newsletter, offer, feed_ticker, branches, map, video, portfolio, before_after, process, cta, caseStudies, partners, awards, industries, save_showroom, info_table, downloads, countdown, compare, journey, payment_plan |
| Pro (9) | rooms, tours, rentals, classes, parcel_tracking, live_location_tracking, waiting_list, loyalty_card, memberships |

**Backgrounds (2026-12-25).** A section can have `bg`: `white`, `grey`, `blue`, `violet`, `green`, `sand` or `rose` on every
level, or `photo` with `bgPhoto` from Premium. A website with a photo behind a section therefore needs at least Premium to
publish (402). When the plan ends the website moves to Free and stays online; visitors see the section without the photo and
the choice stays saved (`sectionsForTier`, `sectionsFitFree` in `backend/lib/builderSectionRequirements.js`).

**Several pages (2026-12-30).** With Pro a section can have `page` (`SITE_PAGES`: shop, menu, services, work, about, contact);
without it, it is on Home. Publishing pages below Pro is refused (402, `cause: 'pages'`; a repeat, photo or slides on Free: `cause: 'style'`). When Pro ends, `sectionsForTier` leaves `page` out
for visitors, so everything is on one page again; the owner's choice stays saved.

**Using a section more than once (2026-12-30).** From Premium, 23 types (`REPEATABLE_SECTIONS`) can be on a website up to five
times; other types stay once. Publishing a repeat on Free is refused (402). When the plan ends, `sectionsForTier` gives
visitors the first of each type and the owner keeps the rest.

**Layouts (2026-12-25).** A section with cards can have `look`: `grid` or `list` on every level, `slides` from Premium. The
same rules apply as for a photo: 402 on Free, and when the plan ends visitors see the cards as designed.

**Websites from before 2026-12-23 keep what they had.** `showrooms.kept_sections` (migrate133) lists the types on that
website that moved up; it keeps them at the earlier level (`EARLIER_SECTION_TIERS`). Clients cannot write it, and another
website of the same owner follows the new levels.

### What each level gets, and where the server checks it

Checked with one real account per level in `backend/test/db/planLevels.db.test.js`, and against ways around the limits in
`backend/test/db/planLimitsAudit.db.test.js` (2026-12-23).

| Service | Free | Premium | Pro | Checked in |
|---------|------|---------|-----|------------|
| Section types | Basic | + Premium types | All | `getRequiredBusinessTier()` at publish |
| Published websites per business | 1 | 1 | 1 | `publishRefusal()` |
| Products and services together, drafts included | 50 | 10,000 | 20,000 (Enterprise: no limit) | `itemAllowance()` |
| Online booking: appointments and gift cards | Prepare only | Yes | Yes | `takesOnlineBookings()` |
| Online booking: rooms, tours, rentals, classes | Prepare only | Prepare only | Yes | `takesBookingsFor()` |
| Bulk import | No | Yes | Yes | `checkTierLimit('bulk_import')` |
| New coupon codes | No | Yes | Yes | `coupons` |
| Choosing the sections on the feed card | Automatic | Yes | Yes | `spotlight_choice` |
| People clients can book (staff) | No | No | Yes | `staff_booking` |
| Booking deposits | No | No | Yes | `booking_deposits` |
| Inviting partners who sell for a commission | No | No | Yes | `partner_sales` |
| Analytics | Main numbers, latest orders | + charts and saves | + download | `GET /api/orders/sales-summary` (`full`, `report`), `GET /api/saves/my-products` |
| Live GPS location | No | No | Yes | `checkTierLimit('live_location_tracking')` |

- **A limit stops new additions only.** Websites, items, coupons, staff, deposits and partners a business already has stay
  and keep working. A live website over the limit can still be edited.
- **What counts as a service:** appointment services, rooms and rentals, tours, and classes that have not started. Gift
  cards and services typed on a website section do not count.
- **Notice period:** tools that were free of a plan before 2026-12-23 stay open for businesses that existed then, for 30
  days or until their paid time ends if that is later (`businesses.earlier_features_until`, `EARLIER_FEATURE_TIERS`).
- **AI is part of the app on every level (owner, 2026-12-23).** No plan counts it. Everyone has the same hourly limits, 30
  texts and 50 chat messages (`lib/aiHourlyLimit.ts`), which protect the AI provider's quota: `429 AI_RATE_LIMITED`.
- **Screens ask the server** (`GET /api/subscriptions/features`, `lib/usePlanFeatures.ts`), so they keep no copy of the
  levels. When the answer cannot be loaded nothing is locked on screen; the server still checks.
- **Moving from Pro to Premium:** visitors no longer see the Pro sections; the owner does, and they return on upgrade
  (`withoutSectionsAbovePlan()`).
- **Analytics below Premium:** the server sends only totals and the latest 10 orders (`full: false`); the daily figures,
  order statuses and product list are empty. "All businesses" is full when at least one business has Premium.
- **Limits hold when requests arrive together:** publishing and adding products take one lock per account
  (`lib/planLock.ts`). A request that waits over 10 seconds gets `503 busy`.
- **Every product counts:** a product is always stored with its business; older ones without one count toward their
  website's business, or the seller's only business (`itemCount()`).
- **A Free business is public only while it has a published website**, so unpublishing one never leaves two live.
- **A closed Normal plan** keeps appointment booking until its paid time ends.
- **Enterprise** is Pro without the limit on products and services. The price is agreed with the customer and paid outside the
  app; then an admin sets the last day in Admin → Enterprise (`PUT /api/admin/enterprise/:id`, `lib/enterprise.ts`), with a
  note for the audit log. It is stored as `tier = 'pro'` with `business_subscriptions.enterprise_until` (migrate133), so all
  Pro rules apply. After the last day the plan ends as Pro does. Ending it early keeps Pro until that day. It is refused for
  a running card subscription (the owner cancels it first) and for a day before the time already paid.

**Normal is no longer sold (owner, 2026-12-22):** Free includes the same. `/quote`, `/checkout` and `/create` answer
`400 plan_closed`. Paid time runs to its end and the website then moves to Free. A Normal payment started before the
change is still applied when it is confirmed. In `getRequiredBusinessTier()`, `'normal'` means "fits Free".

**External API data sources are Enterprise only and coming soon (owner, 2026-12-22).** They are not built for
visitors yet, so `FEATURE_MIN_TIER.external_data_sources` is empty also with an agreement: only an admin can add or change a source.
Owners can still list, refresh, turn off and delete sources they saved before.

**Coming soon, not included yet.** Outbound webhooks, business API keys,
custom domains and a white-label option are planned but not built. They are
not in any plan's `features` list; the Pro plan returns them in a separate
`comingSoon` list, and the plan page shows them under "Coming soon, not
included yet" (`COMING_SOON_FEATURES` in `backend/lib/subscriptionPlans.ts`;
DECISIONS 2026-12-09 App batch, decision 6; audit NB-003, NB-034, NB-112).

**Prices of 2026-12-23 (owner).** Twelve months cost 10 (`priceForMonths`): in ETB for a 12-month prepayment, in USD with
`"interval": "year"` on `POST /create`. `GET /plans` returns `yearlyPrices`. A business with a paid ETB receipt at the
earlier price (Normal, Premium 500, Pro 1,000) keeps 500 / 1,000 until the end of 2027-12-23: `lib/firstSellerPrice.ts`
reads its receipts, so there is no stored flag. `GET /my` returns those prices in `first_seller_prices` (or `null`).
USD subscriptions already running keep their price in Stripe.

Prices are fixed by currency, not converted at checkout. Stripe configuration
must provide a monthly recurring Price for each enabled tier/currency pair.
The public plans endpoint indicates which currencies are configured without
returning Stripe Price IDs.

---

## Environment Variables Required

USD plans run on Stripe Checkout (subscriptions); ETB plans are prepaid through Chapa (below).

```bash
FF_STRIPE_PAYMENTS=true
STRIPE_SECRET_KEY=sk_test_...                 # test period: sk_test_; later sk_live_
STRIPE_SUBSCRIPTION_WEBHOOK_SECRET=whsec_...  # Stripe Dashboard → Webhooks, endpoint /api/subscriptions/webhook

# Optional. Without them, USD checkout sends the published price (9 / 19 USD a month)
# as inline price_data. When set, the price must match the plan exactly or monthly checkout is refused:
# after a price change, clear these or create new Stripe prices. A year always uses the published price.
STRIPE_PRICE_NORMAL_MONTHLY_USD=price_...
STRIPE_PRICE_PREMIUM_MONTHLY_USD=price_...
STRIPE_PRICE_PRO_MONTHLY_USD=price_...
```

Webhook events to send:
- `checkout.session.completed`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid` (renewals extend the period)
- `invoice.payment_failed`

Older and current Stripe API versions both work: period dates are read from
the subscription or its first item, and from invoice lines
(`lib/stripeSubscriptionPeriod.ts`). Each event is processed once
(`webhook_events.id`).

**Test period (2026-10 → 2027-04):** both providers run on test keys in
production (`sk_test_…`, `CHASECK_TEST-…`), and no real money moves. The plan
page shows the providers' test cards and phone numbers. Going live is a key
swap only.

---

## API Endpoints

### Subscription Management

#### `GET /api/subscriptions/plans`
Public. Returns all available plan definitions.

```json
{
  "freemium": {
    "tier": "freemium",
    "label": "Free",
    "prices": { "ETB": 0, "USD": 0 },
    "currencyAvailability": { "ETB": true, "USD": true },
    "features": [...]
  },
  "normal_monthly": {
    "tier": "normal",
    "label": "Normal",
    "prices": { "ETB": 100, "USD": 1 },
    "currencyAvailability": { "ETB": false, "USD": false },
    "closed": true,
    "features": [...]
  },
  "enterprise": {
    "label": "Enterprise",
    "prices": { "ETB": null, "USD": null },
    "pricingCurrencies": ["ETB", "USD"],
    "contactRequired": true,
    "features": ["Everything in Pro", "No limit on products and services", "..."]
  }
}
```

`currencyAvailability` is deployment-specific and becomes `true` only when the
matching Stripe Price ID is configured.

#### `GET /api/subscriptions/my`
Auth required. Returns caller's current subscription or `{ tier: "freemium" }` default.

```json
{
  "tier": "premium",
  "currency": "USD",
  "status": "active",
  "current_period_end": "2026-09-15T00:00:00Z",
  "cancel_at_period_end": false,
  "item_count": 142,
  "enterprise_until": null,
  "businessId": "uuid"
}
```

#### `GET /api/subscriptions/features?business_id=<uuid>`
Auth required. Which paid tools the business has now; without `business_id`, whether any of the caller's businesses has
them. `403` for someone else's business.

```json
{
  "tier": "premium",
  "features": { "coupons": true, "staff_booking": false },
  "bookings": { "appointments": true, "rooms": false, "tours": false, "rentals": false, "classes": false }
}
```

#### `POST /api/subscriptions/create`
Auth required. Creates a Stripe Checkout Session for subscription upgrade.

Request: `{ "plan": "normal_monthly" | "premium_monthly" | "pro_monthly", "currency": "ETB" | "USD" }`
Response: `{ "checkout_url": "https://checkout.stripe.com/...", "session_id": "cs_..." }`

Business owner is redirected to `checkout_url`. On completion, Stripe fires a webhook that activates the tier.

**Which endpoint handles which currency:** `/create` is the **Stripe (USD)**
path. ETB plans are paid through Chapa with `POST /api/subscriptions/checkout`
(see "Prepaid ETB through Chapa" below). `/create` with ETB only works if a
Stripe ETB price is configured (`STRIPE_PRICE_<TIER>_MONTHLY_ETB`); without it
the call answers 503 and the app uses the Chapa path instead.
For backward compatibility, an omitted currency is treated as `ETB`; any
provided currency other than `ETB` or `USD` is rejected. Stripe Price currency,
amount, and monthly interval are validated against the selected plan before
creating a Checkout Session. The webhook stores the selected currency with the
subscription; existing subscriptions are migrated as `ETB`.

#### `POST /api/subscriptions/cancel`
Auth required. Schedules cancellation at end of current billing period.

Response: `{ "success": true, "message": "..." }`

#### `POST /api/subscriptions/webhook`
Raw body required — registered BEFORE `express.json()` in `index.ts`.
Verifies `stripe-signature` header using `STRIPE_SUBSCRIPTION_WEBHOOK_SECRET`.

Handles: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`. Subscribe the Stripe webhook endpoint to all five; **without `invoice.paid` a card renewal does not extend the plan.**

- **Idempotency:** each event id is claimed with `INSERT INTO webhook_events (id, type, processed_at, endpoint) … 'subscriptions' … ON CONFLICT (id, endpoint) DO NOTHING RETURNING id` (same ledger and pattern as the order webhook). Each endpoint keeps its own record (`endpoint` `orders` or `subscriptions`, migrate141), so an event Stripe sends to both endpoints is handled by both; a row from before that (`legacy`) counts as handled for either (QA pass 2 D-6). Duplicates get `{ received: true, duplicate: true }`; if handling fails the claim is deleted and a 500 is returned so Stripe redelivers.
- **Billing period:** newer Stripe API versions (2025-03-31 on; `stripe@23` pins `2026-09-30`) report `current_period_start/end` on subscription items, not on the subscription. `lib/stripeSubscriptionPeriod.ts` reads either shape, and invoice periods from the invoice's subscription line; a missing period is stored as "unchanged", never as an invalid date.
- **Renewals:** `invoice.paid` sets `status = 'active'` and moves `current_period_end` to the paid line's period end. Only `invoice.paid` extends the plan, and only forward (`GREATEST`): Stripe opens the next period before it has the money, so `customer.subscription.updated` changes the status but not the end date, and a failed renewal gives no free time. This matters because the subscription lifecycle job hides, blocks and finally deletes businesses whose `current_period_end` has lapsed.

### Prepaid ETB through Chapa (Phase 1)

ETB plans are paid through Chapa (telebirr, CBE Birr, banks and cards in one
checkout). Chapa has no recurring charges, so owners **prepay** periods. When
Chapa is configured, `GET /plans` reports `currencyAvailability.ETB: true`,
`providers.ETB: "chapa"` and `prepayMonths: [1, 3, 6, 12]`. Stripe remains for
USD. Code: `routes/subscriptionsEtb.ts`, `lib/subscriptionPayments.ts`,
`lib/subscriptionBilling.ts`, `lib/chapaClient.ts`; table `subscription_payments` (migrate63).

**Pricing rules** (owner decisions 2026-10-17):

| Situation | Kind | Amount | New period |
|---|---|---|---|
| No paid period (or it ended) | `new` | monthly price × months (12 months: × 10, here and below) | now → now + months |
| During the free legacy trial | `new` | monthly price × months | trial end → trial end + months (the plan's tier applies from payment) |
| Same plan, still paid | `renewal` | monthly price × months | current end → current end + months |
| Higher plan, still paid | `upgrade` | price difference × days left ÷ 30 (rounded up) + new price × added months | end unchanged, plus any added months |
| Lower plan, still paid | refused (`downgrade_not_allowed`) | — | change at the end of the period |

Months are 1, 3, 6 or 12 (an upgrade may add 0). While a Stripe subscription is
renewing itself, ETB checkout is refused (`stripe_subscription_active`).

**Confirmation.** A payment counts only after the backend verifies it with
Chapa's API. The webhook, the checkout `callback_url` and the owner's return
page (which polls `/payments/:ref/status`) all call the same idempotent
`confirmPayment`: under row locks it marks the payment paid once, recomputes
what the payment buys (`settlePayment()`), assigns a receipt number (`NB-YYYY-000001`), notifies the owner and
publishes the website draft the owner was publishing, if any. A payment Chapa
reports for less than the quote is marked `failed` and changes nothing.

**When the plan changed after a checkout was opened**, the amount is compared with today's quote. If it no longer covers
what was ordered, the money becomes days at the monthly price: on the running plan, or on the ordered plan when none
runs. Example: an upgrade for ETB 27 with one day left, paid after the plan ended, buys one day of Pro, not a month.
Whole months of the same plan are always given as ordered. No money is lost and a running plan is never lowered.

**From card to ETB:** an ETB payment sets `billing_provider = 'chapa'`, unless the card subscription still runs. The old
`stripe_subscription_id` stays so that a late card invoice is recognised, but it no longer blocks renewals, reminders or Free.

| Endpoint | Auth | Purpose |
|---|---|---|
| `GET /api/subscriptions/quote?businessId=&plan=&months=` | owner | `{ kind, tier, months, amount, periodStart, periodEnd, currency: "ETB" }` |
| `POST /api/subscriptions/checkout` `{ business_id, plan, months, draft_id? }` | owner | `{ checkout_url, tx_ref, amount, kind, period_end }`; `503 etb_checkout_unavailable` when Chapa is not configured |
| `POST /api/subscriptions/webhook/chapa` | Chapa signature | `x-chapa-signature` = HMAC-SHA256 of the raw body with `CHAPA_WEBHOOK_SECRET`; `401` otherwise |
| `GET /api/subscriptions/chapa/callback?tx_ref=` | none | Chapa's callback; only triggers re-verification |
| `GET /api/subscriptions/payments?businessId=` | owner | billing history (abandoned checkouts older than a day are hidden); pending rows under a day old carry `checkout_url` |
| `GET /api/subscriptions/payments/:tx_ref/status` | owner | re-verifies and returns `status` (`pending`/`paid`/`failed`/`expired`), `receipt_number`, `period_end`, `business_id`, and `checkout_url` while the payment is pending and under a day old |
| `GET /api/subscriptions/payments/:id/receipt` | owner | receipt data for a paid payment |

Demo sessions get `403 DEMO_PAYMENTS_UNAVAILABLE` on all owner endpoints.

**Environment:**

```bash
CHAPA_SECRET_KEY=CHASECK_TEST-...    # live: CHASECK-...; "SANDBOX" = fake checkout outside production
CHAPA_WEBHOOK_SECRET=...             # Chapa dashboard → Settings → Webhooks → secret hash
API_URL=https://<your-backend-host>   # callback and sandbox URLs
```

**Owner screens** (frontend): the plan page (`/business/subscription`) opens a prepay panel with the server's quote (`components/business/ChapaCheckoutPanel.tsx`), lists **Billing history** with receipts, shows "Paid until" and **Renew** for prepaid plans (no Cancel: nothing renews automatically). Chapa returns the owner to `/business/subscription/return?tx_ref=…` (only `tx_ref`: Chapa HTML-escapes `&` in the return URL, so the page takes the business from the status response). The page polls the status endpoint ("Checking your payment…") and links the receipt (`/business/subscription/receipt/:id`, with PDF download) and the newly published website.

Set the Chapa dashboard webhook URL to
`https://<backend>/api/subscriptions/webhook/chapa`. With
`CHAPA_SECRET_KEY=SANDBOX` (never in production) the checkout URL opens a local
sandbox page whose "Pay with test telebirr" button marks the payment paid.

**Unfinished payments.** The Chapa checkout page is stored on the payment
(`subscription_payments.checkout_url`, migrate65). While a payment is pending
and under a day old, the return page and the Billing history row show
**Continue payment** (back to the same Chapa page; Chapa never charges one
`tx_ref` twice) and the return page also shows **Check again**.

**Test mode.** `GET /api/subscriptions/plans` gives each paid plan
`testMode: { ETB, USD }`, true only with test keys (`CHAPA_SECRET_KEY` of
`SANDBOX` or `CHASECK_TEST-…`; Stripe `sk_test_…`, with USD configured). The
checkout panel and return page then show Chapa's published test phone numbers
and cards (and, on the USD path, Stripe's test cards) with one-tap Copy
(`components/business/TestModeHelper.tsx`, `lib/paymentTestData.ts`). They are
never shown with live keys; no key is exposed.

### Expiry and unpaid-draft lifecycle

Runs every 15 minutes (`subscription-lifecycle` job, `scripts/business-subscription-lifecycle.js`).

- **3 days before** a prepaid plan or a free (trialing) period ends, the owner gets
  "Your plan ends soon" / "Your free period ends soon" in the app and by email,
  once per period, with a Renew link. Stripe subscriptions renew themselves and
  are skipped.
- Subscription notices are sent on days 0, 3, 7, 9, and 10 after the paid period
  ends, **in the app and by email**. The in-app notice is claimed separately
  (`<notice>:app` in `business_subscription_notices`), so it is delivered once even
  when email fails, while the email is retried on the next run.
- **A website that fits Free moves there when its plan ends** ("Your website is now on Free") and is not hidden or
  removed. The 3-day reminder says so. A card subscription Stripe may still collect moves only from day 9; if it is paid later, `invoice.paid` gives the plan back. The rest of
  this list is for bigger websites.
- **A business without a published website** goes to Free, offline and with everything saved, 24 hours after its plan
  ends. It is not removed (DECISIONS 2026-12-23).
- The website is hidden after the 24-hour grace period. If it remains unpaid after
  the final day-10 notice, the business and its products are permanently deleted,
  and the owner is blocked from creating a new business for one month. Removal
  still requires the day-10 email to have been sent.
- **A payment in flight protects the business.** From day 9, before any removal,
  the job re-checks the business's unconfirmed payments from the last 3 days with
  Chapa: a confirmed one extends the period (nothing is removed); one still
  pending postpones removal to a later run. A failed check also postpones.
- Each run first gives checkouts left pending for over a day one last check with
  Chapa (a late payment still counts), then marks the rest `expired`.
- An unpublished website draft is reminded at 24, 48, and 72 hours; it is deleted
  only after the final reminder succeeds.
- Draft reminders show the plan price in both ETB and USD, or say that the website can publish on Free.

---

### Live Location (Pro)

#### `POST /api/locations/update`
Auth + Pro plan required (`checkTierLimit('live_location_tracking')`; `FEATURE_MIN_TIER.live_location_tracking = ['pro']` in `backend/lib/subscriptionPlans.ts`).

Request: `{ "lat": 9.019, "lng": 38.752, "label": "Driver A", "accuracy_m": 10, "heading": 45, "speed_kmh": 30 }`

- UPSERTs into `live_locations` (one row per business)
- Broadcasts to Socket.IO room `business:{business_id}:tracking`

#### `GET /api/locations/:businessId`
Optional auth. Returns last known location if updated within 10 minutes, to
whoever may see the business: anyone for a public business, signed-in users
for a private one, and only the owner or an admin once the business is hidden
after a lapsed subscription (`canSeeLiveLocation` in
`backend/lib/locationPrivacy.ts`, NB-207). Otherwise `{ "available": false }`.
The socket's `join_business_tracking` applies the same rule, plus the Pro tier.

```json
{ "available": true, "lat": 9.019, "lng": 38.752, "label": "Driver A", "updated_at": "..." }
```

---

### Business Webhooks (planned, not available yet)

> **Status:** not built. Nothing sends a webhook yet (`queueWebhookDelivery`
> has no caller, audit NB-003). `POST` and `PUT` answer
> `503 { code: "FEATURE_DISABLED" }` while the `business_integrations` flag is
> off (the default; see `docs/product/FEATURE_FLAGS.md`). `GET` and `DELETE`
> stay open so existing rows can be listed and removed. When built, the tier
> gate below applies.

#### `GET /api/business-webhooks`
Auth + Premium tier required. Lists registered webhook endpoints (secret NOT returned).

#### `POST /api/business-webhooks`
Auth + Premium tier required.

Request: `{ "url": "https://yourdomain.com/webhook", "events": ["order.created", "product.low_stock"] }`
Response includes the `secret` — **only returned at creation time**.

Available event types: `order.created`, `order.status_changed`, `product.low_stock`, `product.created`, `product.updated`, `booking.created`, `review.created`

Outgoing requests include: `X-Nodbusiness-Signature: <HMAC-SHA256>`, `X-Nodbusiness-Event: <event_type>`

#### `PUT /api/business-webhooks/:id` — update URL / events / enabled state
#### `DELETE /api/business-webhooks/:id` — delete endpoint

---

### Business API Keys (planned, not available yet)

> **Status:** not built. No middleware accepts an API key yet (audit NB-034).
> `POST` answers `503 { code: "FEATURE_DISABLED" }` while the
> `business_integrations` flag is off (the default). `GET` and `DELETE` stay
> open so existing keys can be listed and revoked. Rotate or expire existing
> keys when key authentication is built, so they do not become live
> credentials unexpectedly.

#### `GET /api/business-api-keys`
Auth + Premium tier required. Lists keys with `key_prefix` shown, `key_hash` hidden.

#### `POST /api/business-api-keys`
Auth + Premium tier required.

Request: `{ "name": "My Integration" }` (only `name` is read today). Planned,
not built: scopes, expiry and a cap on active keys. A key grants nothing yet
(see `docs/architecture/THREAT_MODEL.md`, business API key row).

Response includes `key` field — **plaintext shown ONCE, never again**.

#### `DELETE /api/business-api-keys/:id` — revoke key (sets is_active = false)

---

### Product Bulk Import (Premium+)

#### `POST /api/products/bulk-import`
Auth + Premium tier required. Max 1,000 rows per request.

Request: JSON array of product objects. Required: `title`, `price`. Optional: `description`, `category`, `currency`, `stock`, `images`, `barcode`, and 20+ more fields.

Response: `{ "created": 95, "errors": [{ "index": 2, "reason": "price must be >= 0" }] }`

Partial success is allowed — valid rows are created even if some rows fail.

---

## Tier Enforcement Middleware

```typescript
import { checkTierLimit } from '../middleware/tierLimit';

// Gate a route behind Premium tier
router.post('/my-route', requireAuth, checkTierLimit('bulk_import'), handler);
```

On 403, returns:
```json
{
  "error": "upgrade_required",
  "currentTier": "freemium",
  "requiredTier": "premium",
  "feature": "bulk_import",
  "message": "..."
}
```

Each business has its own plan. Name the business with `?business_id=` or a `business_id` body field; it must be the
caller's (`403 forbidden` otherwise). Without one, the caller's oldest business that has the feature is used.

Feature → Minimum tier mapping:

| Feature | Minimum Tier |
|---------|-------------|
| `bulk_import` | premium |
| `webhooks` | premium (once built; flag `business_integrations` is off) |
| `api_keys` | premium (once built; flag `business_integrations` is off) |
| `analytics` | premium |
| `builder_premium` | premium |
| `external_data_sources` | Enterprise, coming soon (create, edit, map; disable and delete stay open) |
| `coupons`, `spotlight_choice` | premium |
| `report_download`, `staff_booking`, `booking_deposits`, `partner_sales` | pro |
| `live_location_tracking` | pro |
| `builder_pro` | pro |

---

## Emitting Business Webhooks from Other Routes (planned)

Not built: no route emits business webhooks yet, and there is no
`emitBusinessWebhook` helper. When webhooks are built, routes call
`queueWebhookDelivery` (`backend/lib/queue.ts`), which already signs and
retries, and webhook URLs need SSRF checks at send time.
