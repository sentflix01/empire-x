# Developer platform plan: apps and landing pages from skilled developers

Last updated: 2026-12-22 (webhooks: how to build them, NB-003; the rest 2026-12-14)

> **Status: planned, not built.** This is a plan for owner review. Nothing here
> is decided until the open questions in §7 have answers recorded in
> `project-brain/DECISIONS.md`.
> Written 2026-11-28 alongside the Business & Commerce audit
> (`note/2026-11-27-business-commerce-audit/REPORT.md`).

## 1. Who this is for

Nodbusiness serves two kinds of business owner:

| | A. No-code owner | B. Skilled developer or enterprise |
|---|---|---|
| Builds with | Templates and builder sections in Showroom Studio | Their own code |
| Wants | A store site that sells, quickly | Their own landing page or app inside Nodbusiness: on their business page and in the business feed, using our sign-in, orders, payments directory and messaging. The model is Telegram Mini Apps, where developers build an app that runs inside Telegram. |
| Status | Being built (Business & Commerce first) | **This plan** |

The goal for B: a developer or company team ships a web app or landing page
that opens inside Nodbusiness. It can know who the visitor is (only with
consent), read the business's products, and create orders through our
checkout, without ever seeing our session cookie or the visitor's private data.

**Companies that already have a website or system** and only want their
products or services in the feed do not need an app: see
[CONNECTED_BUSINESS_PLAN.md](CONNECTED_BUSINESS_PLAN.md), where we call their
API instead.

## 2. What exists today (checked in code, 2026-11-28)

| Piece | State | Evidence |
|---|---|---|
| API keys | **Created but unused.** Owners on Pro can create keys (hashed, with a prefix and a scope of `read` or `read_write`), but no middleware reads them. No request can authenticate with one. | `backend/routes/businessApiKeys.ts`; table in `backend/db/migrate37.js:101-118`; no other reader |
| Outgoing webhooks | **Never sent.** Owners can register URLs and events such as `order.created`, but `queueWebhookDelivery` is imported and never called. The secret is stored as plain text. | `backend/routes/businessWebhooks.ts:28`; `backend/db/migrate37.js:78-92` |
| External data sources | **Studio preview only** (corrected 2026-12-22). Enterprise only and coming soon (owner, 2026-12-22): owners cannot add new sources, and published sites and feed cards never load it. | `backend/routes/externalSources.ts`; only `FieldMapperPanel.tsx` calls `/api/proxy` |
| Embeds | Only YouTube and map embeds; no custom code or iframe section. | `frontend-next/components/showroom/SectionRenderer.tsx:646,666` |
| Feed placement | Every business card has a spotlight strip that shows selling sections. Apps have no slot in it. | `frontend-next/components/feed/BusinessSpotlight.tsx` |
| Custom domains | None found. | Searched backend and frontend for `custom_domain` |
| Public API docs | An internal catalogue exists (`docs/backend/openapi.json`, `docs/backend/API.md`), but there is no versioned public API or developer portal. | — |

**Still true on 2026-12-22 (audit NB-003).** Webhooks and API keys stay hidden (`business_integrations` is off) and the
Pro plan lists them as "coming soon". When they are built (step B0): write the event in the same transaction as the
order change (an outbox table, like `email_outbox`), send it from a job with retries, sign it, encrypt the stored
secret, and send only ids and states, so a seller's server fetches details with its own key and rights.

## 3. How others do it (sources, read 2026-11-28)

| Platform | What we learn | Source |
|---|---|---|
| **Telegram Mini Apps** | A web app opens inside the messenger, from a button, menu, attachment menu or direct link. It gets signed launch data (`initData`), which the app's server checks: an HMAC-SHA256 with a key derived from the bot token, plus a freshness check on `auth_date`. Payments are built in. | [Telegram: Mini Apps](https://core.telegram.org/bots/webapps); validation summarised by [telegram-mini-apps init-data](https://docs.telegram-mini-apps.com/platform/init-data) |
| **WeChat Mini Programs** | Logic and view run in separate threads and talk only through a bridge, so app code never touches the page directly. Apps are reviewed before release. | [WeChat framework](https://developers.weixin.qq.com/miniprogram/en/dev/framework/MINA.html); the review timing comes from a developer blog *(unverified)* |
| **Shopify apps** | Embedded apps get a short-lived ID token from App Bridge and swap it on their server for an access token with the scopes the merchant approved. Storefront features ship as theme app extensions / app blocks that the merchant places, and they leave no code behind on uninstall. | [Shopify session/ID tokens](https://shopify.dev/docs/apps/auth/session-tokens), [token exchange](https://shopify.dev/docs/apps/build/authentication-authorization/implement-token-exchange), [App blocks](https://shopify.dev/docs/storefronts/themes/architecture/blocks/app-blocks) |
| **Wix Blocks** | Apps add site widgets and dashboard pages. Their code runs on Wix's cloud, which handles authentication. | [Wix Blocks](https://dev.wix.com/docs/build-apps/develop-your-app/frameworks/wix-blocks/supported-extensions/about-extensions-in-blocks) |
| **OAuth security (RFC 9700)** | Use PKCE with S256 for all clients, match redirect URIs exactly, and reject a verifier sent without a challenge. | [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700) |
| **Webhooks** | Each message carries an id, a timestamp and an HMAC-SHA256 signature over the raw body. Receivers reject messages more than 5 minutes old and use the id to drop duplicates. | [Standard Webhooks spec](https://raw.githubusercontent.com/standard-webhooks/standard-webhooks/main/spec/standard-webhooks.md), [OWASP Webhook Security](https://cheatsheetseries.owasp.org/cheatsheets/Webhook_Security_Cheat_Sheet.html) |
| **Embedded third-party code** | Use a sandboxed iframe with only the permissions it needs. Check `postMessage` origins against an exact list, never a substring, and never put message data into `innerHTML`. | [OWASP HTML5 Security](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html), [OWASP WSTG web messaging](https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/11-Client-side_Testing/11-Testing_Web_Messaging) |

**The shared pattern.** The app runs isolated from the host page. It gets a
signed and short-lived launch token, never the host's session. It calls a
scoped API with a token the owner approved. It receives signed webhooks. An
app is reviewed before it is listed, and an uninstall removes it cleanly.

## 4. Proposed architecture

```
 Visitor's browser (nodbusiness app)                       Developer's server
 ┌─────────────────────────────────────────┐               ┌──────────────────────┐
 │ Business page / feed card               │               │ App backend          │
 │  └─ <iframe sandbox src=app origin>     │  launch token │  verifies launch     │
 │       App UI (developer's code)  ◀──────┼───────────────┼─ token (our public   │
 │        ▲  postMessage bridge (SDK)      │               │  key, 5 min, aud)    │
 │        │  exact-origin checks           │               │  calls Business API  │
 │  Host  ▼  (consent prompts, checkout)   │               │  with OAuth token ──▶│
 └─────────────────────────────────────────┘               └──────────┬───────────┘
                                                                      │ HTTPS
 Nodbusiness API  ◀───────────────────────────────────────────────────┘
  /api/v1/... scoped, rate limited ──▶ signed webhooks ──▶ developer's endpoint
```

1. **Isolation.**
   - The app always runs on the developer's own origin, in an iframe with
     `sandbox="allow-scripts allow-forms allow-popups"`. It does not get
     `allow-same-origin` together with our origin.
   - The host's Content-Security-Policy `frame-src` is limited to approved
     app origins.
   - The app never runs inside our page, and our cookies never reach it.
2. **Bridge SDK** (`@nodbusiness/app-sdk`, a small `postMessage` wrapper).
   - It checks message origins exactly against the approved app origin and
     never uses `innerHTML` with message data.
   - Calls the app can make:
     - `ready()`
     - `getLaunchToken()`
     - `requestUser({ scopes })`, which opens a host consent dialog
     - `openCheckout({ items })`, which uses our checkout, so payment details
       and the private order link stay on Nodbusiness
     - `share()`
     - `close()`
     - `setHeight()`
3. **Launch token.**
   - A short-lived JWT (5 minutes) signed with our asymmetric key (Ed25519),
     so app servers verify it with our published key and no shared secret.
   - Claims: app id, business id, the visitor's anonymous app-scoped id,
     `aud` set to the app's client id, and `iat`/`exp`.
   - Real profile data (name, phone) only after the visitor consents, per
     scope. The same pattern as Telegram's `initData`, but asymmetric.
4. **Business API v1** (`/api/v1`). Versioned and documented from OpenAPI. It
   uses:
   - OAuth 2.0 authorization code with PKCE (S256) for apps installed by
     several businesses (RFC 9700)
   - the existing business API keys, finally wired in, for an owner's own
     integration
   - scopes: `products:read`, `products:write`, `orders:read`, `orders:write`,
     `customers:read` (consented visitors only), `site:read`
   - limits per token, an audit log entry per write, and errors in the same
     format as `lib/apiError`
5. **Webhooks.**
   - Deliver the events owners already pick (`order.created`, `order.paid`,
     `product.updated`, and so on).
   - Each delivery carries Standard Webhooks headers (`webhook-id`,
     `webhook-timestamp`, `webhook-signature`).
   - Retries with backoff; endpoint URLs pass the existing SSRF check
     (`services/ssrfValidator.ts`).
   - Secrets encrypted at rest with `services/credentialEncryption.ts`.
6. **Where apps appear.**
   - An **"App" section** in Studio, placed and ordered like any section,
     the same idea as Shopify app blocks. Removing it removes the app.
   - An optional **feed spotlight tile** that opens the app.
   - A **direct link** `/a/<app>/<business>` for sharing on Telegram or
     WhatsApp.
7. **App review and directory.**
   - Each app has a manifest: name, origins, scopes, privacy-policy URL and
     support contact.
   - An admin reviews it before it is listed. Unlisted, private installs are
     allowed for an owner's own app.
   - An admin can disable an app at once (flag plus revoked tokens).
   - Install counts and reports go to admins.

## 5. Phases

| Phase | What | Main files and migrations | Tests | Size | Depends on |
|---|---|---|---|---|---|
| **B0. Make what exists work** | API-key middleware: hash lookup, expiry, `last_used_at`, scope check. Webhook delivery queue that actually sends, signed per Standard Webhooks, with retries and failure counts. Encrypt webhook secrets. | `backend/middleware/apiKeyAuth.ts` (new), `backend/lib/queue.ts`, `backend/routes/businessWebhooks.ts`, `migrate9x` (encrypted secret column, `webhook_deliveries` log) | Unit tests for signing and the key check; DB tests for delivery, retry and a revoked key | M | none |
| **B1. Public read API** | `/api/v1` read endpoints: business, products, site sections. OpenAPI document, developer docs page, sandbox keys on the local stack. | `backend/routes/v1/*.ts`, `docs/backend/openapi.json` generator, `docs/developers/` | Contract tests from OpenAPI; rate-limit tests | M | B0 |
| **B2. Landing-page / app section** | Studio "App" section: an approved origin and a path, rendered in a sandboxed iframe with a height bridge. CSP `frame-src` allow-list from approved apps. No user data shared yet. | `frontend-next/lib/builderSections.ts`, `components/showroom/SectionRenderer.tsx`, `next.config` CSP, `backend` app registry table | Playwright: the iframe is sandboxed, a wrong-origin message is ignored, the CSP blocks unlisted origins | M | B1 |
| **B3. Mini-app runtime** | Launch tokens (Ed25519, published JWKS), bridge SDK, consent dialog, `openCheckout`, OAuth with PKCE for multi-business apps, write scopes, app manifest and review queue, directory, feed tile and direct link. | `backend/routes/apps.ts`, `backend/lib/launchTokens.ts`, `packages/app-sdk/`, admin review screens, `migrate9x` (apps, installs, grants, consents) | Security tests for token replay and expiry, origin spoofing, scope escalation, consent revocation; e2e with a sample app | L | B2 |
| **B4. Ecosystem** | Paid apps, revenue share, app analytics, a custom domain per business | — | — | L | owner decisions |

## 6. Security requirements (OWASP ASVS 5.0)

| Area | Requirement |
|---|---|
| V8 Authorization | Every `/api/v1` call is checked against the token's business and scopes. Never trust an id in the body. |
| V9 Self-contained tokens | Launch tokens are signed (Ed25519), short-lived, audience-bound, and their keys can be rotated (JWKS). |
| V10 OAuth | Authorization code with PKCE S256, exact redirect URIs, refresh-token rotation, revocation (RFC 9700). |
| V3 Web frontend | Sandboxed iframes, CSP `frame-src` allow-list, exact `postMessage` origin checks, no `innerHTML` with app data. |
| V4 API | Versioned API, rate limits per token, the same error format, no internal ids or stack traces. |
| V14 Data protection | Visitor data only with consent, per scope; consents listed and revocable. The pickup address and private contact fields keep their existing rules (DECISIONS 2026-10-16). |
| V12 Secure communication | Webhooks over HTTPS only, SSRF-checked targets, signed with a timestamp, replay window 5 minutes. |
| V16 Logging | Audit log entry for each app install, grant, token issue and API write. |

## 7. Open questions for the owner (not decided here)

1. **Who may build apps:** only Pro or Enterprise businesses for their own
   use, or any registered developer for the directory?
2. **Money:** may apps charge businesses? If so, does Nodbusiness take a
   share? (Today revenue is subscriptions only, DECISIONS 2026-10-16.)
3. **Payments inside apps:** apps must use our checkout (`openCheckout`), so
   the platform still never holds funds. Is that the rule?
4. **Visitor data:** which scopes may an app ask for (name, phone, email,
   location)? What review is needed for each? Does Ethiopian personal data
   law need a data-processing agreement per app?
5. **Review:** what must an app show before it is listed, and how fast must
   a report or takedown happen?
6. **Feed placement:** may apps put tiles in the business feed, and what
   rules prevent spam?
7. **Custom domains:** wanted for enterprise landing pages? This changes
   cookies, TLS and SEO.
8. **Plan limits:** are API calls, webhooks and apps per plan, given the
   existing `checkTierLimit('api_keys' | 'webhooks')`?

## 7a. Category needs (builder B, plan only)

Each category review (`project-brain/DECISIONS.md`, "Category template reviews: two kinds of builder") builds what the
no-code owner (A) needs and records here what a skilled developer or enterprise (B) would need. Nothing in this section
is built yet. It reuses the data A already has, through `/api/v1` scopes, so B never gets a second set of rules.

**Price per size (2026-12-11, all categories).** An app that writes website items through the API may set
`optionPrices` on the first choice list, with the same limits as A. The order request records the price from the saved
item, so an app cannot set the listed price of an order; a later checkout API would read the same field.

**Sample photos (2026-12-11, all categories).** Template photos are examples only. A site an app creates or updates
through the API is refused with `409 sample_photos` while any address carries `nb-sample=1`, the same as for A; there
is no bypass, and paying for a plan does not publish a draft that still has one (ninth review). An app that offers its own photo library must use photos the business has the right to publish.

### Health & Medical (review 2026-11-28, `note/2026-11-28-health-medical-audit/`)

- **What B would build:** a clinic chain's booking app across branches; a lab's test catalogue with home-collection
  booking; a gym's class app.
- **Scopes (read):** `services:read` (bookable services, durations, prices), `slots:read` (free times only, never
  how full a business is). **Write:** `bookings:write`, through the same server-side lock and recount as
  `POST /api/direct-orders/appointments`, so an app can never double-book.
- **Webhooks:** `booking.created`, `booking.cancelled`, `booking.attended`, `booking.no_show`, `booking.reminder_sent`.
- **Limits:** no health details in any scope, same as A (owner decision 2026-11-28). Reviews stay service-only, so an
  app cannot publish outcome testimonials. Online lab results are health data and would need a separate owner and legal
  decision before any scope exists.
- **Open questions:** who is responsible for a third-party health app's content; does an app that books for a clinic
  need its own data-processing agreement (§7.4)?

### Beauty & Personal Care (review 2026-11-28, `note/2026-11-28-beauty-personal-care-audit/`)

- **What B would build:** a salon chain's booking app where clients pick a stylist across branches; a spa's
  membership app; a cosmetics brand's shop landing page in the feed.
- **Scopes (read):** `staff:read` (display names and the services each person does, never more),
  `slots:read?staff_id=`, `gift_offers:read`. **Write:** `bookings:write` with `staff_id` or `any` (the same
  "fewest bookings that day" rule inside the lock), `gift_orders:write` (an order paid to the business; the code is
  still issued only when the owner confirms payment).
- **Gift codes:** no scope ever returns a code; apps may read a code's balance only when the client types it in the
  app and the business has granted `gift_codes:check`. Redeeming stays an owner action.
- **Deposits:** apps show the deposit the server computes; they never set or change it. Money still goes to the
  business directly (`openCheckout`, §7.3).
- **Webhooks:** `booking.created` (with `staff_id`), `deposit.confirmed`, `deposit.released`, `gift.issued`,
  `gift.redeemed`.
- **Limits:** the same claims rules as A (no skin lightening, weight or result claims); service-only reviews for
  Weight Loss, Body Sculpting and Cosmetic Dentistry; no client photos without the client's consent.
- **Open questions:** revenue share on gift cards sold inside apps (§7.2); whether a membership (a monthly plan)
  becomes a platform feature for A first or stays app-only.

### Food & Beverage (review 2026-11-29, `note/2026-11-29-food-beverage-audit/`)

- **What B would build:** a restaurant chain's ordering app across branches; a kitchen display that shows new orders by
  ready time; a link to the restaurant's own POS; a delivery partner (rider) integration; a cloud kitchen's brand sites.
- **Scopes (read):** `menu:read` (the published menu, dish labels and fixed prices), `order_times:read`.
  **Write:** `menu_orders:write`, priced only by the server from the published menu, exactly as for A (an app can never
  set a price); `orders:status` for kitchen states (preparing, ready, out for delivery).
- **Webhooks:** `menu_order.created` (lines, ready time, pickup or delivery area), `menu_order.paid`,
  `menu_order.cancelled`, `catering_request.created`, `table_booking.created`.
- **POS and delivery partners:** POS sync reads orders and writes back states; a rider integration reads the delivery
  area and address only for orders the business hands to it, with the customer told who delivers.
- **Limits:**
  - no shisha anywhere (Proclamation 1112/2019)
  - alcohol listed plainly with the 18+ note, and no alcohol promotion or discounts in apps either
  - fasting and allergen labels are the business's own statement, which apps show as written
  - money still goes to the business directly (§7.3)
- **Open questions:**
  - may apps offer alcohol for delivery at all (an age check at the door)?
  - revenue share on orders placed in apps (§7.2)
  - who answers for a third-party kitchen app's mistakes

### Hospitality & Tourism (review 2026-12-04, `note/2026-12-04-hospitality-tourism-audit/`)

- **What B would build:** a channel manager that keeps rooms in step with Booking.com, Expedia or Airbnb; a hotel
  chain's own booking engine across properties; a tour operator's reservation system pushing tours and departures;
  a car-rental fleet system.
- **Scopes (read):** `rooms:read` and `availability:read` (free nights or days, never who booked), `tours:read`
  (tours, departures, seats left). **Write:** `rooms:write`, `availability:write` (close nights, as owners do),
  `tours:write` (departures and seats, never below those booked), `bookings:write` (requests priced only by the
  server: nights or days × price, or seats × price per person).
- **iCal:** a read-only iCal feed per room or vehicle (busy dates only) and import of an outside calendar as closed
  nights; the simplest bridge before a full channel manager.
- **Webhooks:** `room_booking.created|confirmed|cancelled`, `rental_booking.*`, `tour_booking.*`,
  `departure.seats_low`, `event_request.created`.
- **Limits:** the same holds as A (48 hours, released on decline or expiry); a departure is never oversold, whatever
  the source; prices in ETB (NBE rule); star grades only as granted; the tourism publish topic applies to sites an app
  publishes.
- **Open questions:** OTA commission and who answers for double bookings across channels; deposits or online payment
  for tours; whether an app may confirm bookings on the owner's behalf.

### Professional Services (review 2026-12-05, `note/2026-12-05-professional-services-audit/`)

- **What B would build:** a client portal (case or engagement status, messages, invoices); secure document exchange
  and e-signature; sync with practice-management, accounting-practice or CRM systems (matters, clients, time and
  billing); an applicant-tracking system pulling job applications.
- **Scopes (read):** `requests:read` (quote requests and applications: the fields the owner already sees, never
  more), `appointments:read` (with `meeting_mode`). **Write:** `requests:write` (set a price or decline, through the
  same server rules), `services:write` (including meeting modes), `jobs:write` (open and close jobs on the site).
- **Webhooks:** `quote_request.created|priced|declined|expired`, `job_application.created|declined|expired`,
  `appointment.created` with the meeting mode.
- **Limits:** documents and case files go only to a B system with its own secure storage and consent, never into the
  website forms of A; no CVs stored on the platform unless the owner decides otherwise; the `professions` publish
  topic and outcome-promise warnings apply to sites an app publishes; personal data in requests follows PDPP 1321/2024.
- **Open questions:** who holds client confidentiality duties for documents in a B system; retention periods for
  applications and quote details; e-signature validity under Ethiopian law.

### Agriculture & Farming (review 2026-12-10, `note/2026-12-10-agriculture-farming-audit/`)

- **What B would build:** EUDR traceability for coffee and other export crops (plot geolocation and polygons,
  due-diligence statements, lot-to-plot links) and links to the Ethiopian Coffee and Tea Authority's traceability
  system and the commodity exchange (ECX); export-licence and contract tools (offers, sample tracking, shipping
  documents); farm management (fields, crop plans, inputs used, harvest records); herd and flock records (animal IDs,
  vaccinations, milk and egg yields, breeding); input marketplaces with village agents and stock across shops; market
  price feeds; e-voucher and mobile-money links for subsidised inputs; sensors and irrigation control; cold chain and
  collection routes for milk and produce.
- **Scopes (read):** `requests:read` (orders with amount, unit, day, method and deliveries; lot sample and offer
  requests; animal and item enquiries), `appointments:read` (vet and field visits with their details). **Write:**
  `requests:write` (price one unit or one delivery, confirm or decline; enquiries keep no price), `sections:write`
  (items with unit, minimum, availability, lots, registration numbers and animals through the same validation).
- **Webhooks:** `request.created` with amount, unit and repeat, `lot.requested` (sample or offer), `enquiry.created`
  (animal question or viewing, "Ask before buying"), `appointment.created` with vet or field details.
- **Limits:** the server's rules stay in force for apps (minimum order, sold out, "Ask before buying", export lots and
  animals never paid through Buy); plot coordinates and farmers' locations are personal data (PDPP 1321/2024) and go
  to a B system only for that purpose; a registration number shown by an app is the owner's statement, not a platform
  check; the `agriculture` publish topic and warnings apply to sites an app publishes.
- **Open questions:** who answers for EUDR due-diligence data passed through an app; whether a price feed may be shown
  next to the owner's price; whether subsidised-input vouchers need a licence; how long herd and plot records are
  kept.

### Construction & Trade (review 2026-12-10, `note/2026-12-10-construction-trade-audit/`)

- **What B would build:** project management with a client portal (stages, photos of progress, variations, payment
  milestones); estimating and take-off (bills of quantities from drawings, material prices); crew and job dispatch
  for trades (assign a plumber, a route for the day, job sheets and sign-off); drawings and BIM viewers and model
  hand-over; links to building-permit systems and the Construction Authority's CRIS to check a contractor's grade;
  solar design tools (roof layout, load study, yield); payment protection for projects and off-plan units (escrow
  with a bank under Proclamation 1357/2024); an equipment fleet with telematics and service hours; a property
  developer's unit inventory and sales pipeline.
- **Scopes (read):** `appointments:read` (with job details), `requests:read` (project, solar and guard quotes with
  their fields; unit enquiries), `rooms:read` (machines with operator, shortest hire and delivery). **Write:**
  `requests:write` (price a quote, confirm or decline; enquiries keep no price), `rooms:write` (machines through the
  same rules), `sections:write` (Properties units and Our work through the same validation).
- **Webhooks:** `appointment.created` with job details, `quote.requested` with project fields, `enquiry.created`
  (unit question or site visit), `rental.requested|confirmed` for machines.
- **Limits:** client addresses and home photos are personal data (PDPP 1321/2024) and go to a B system only for that
  job; no money for a project or a unit is held by the platform (escrow stays with a licensed bank); a grade or
  licence shown by an app follows the same "Expired" rule; the `construction` and `real_estate` publish topics and
  warnings apply to sites an app publishes.
- **Open questions:** who answers for a contractor's grade shown through a CRIS link; whether progress-payment
  milestones need a licence; how long site photos and drawings are kept.

### Transport & Logistics (review 2026-12-09, `note/2026-12-09-transport-logistics-audit/`)

- **What B would build:** a dispatch system and a driver app (assign rides and deliveries to drivers, accept and
  finish a job, fares by distance); live GPS tracking of vehicles and a live map on the tracking page; fleet
  management (vehicles, documents, insurance and service dates, fuel); route planning for many stops; proof of delivery
  (photo, signature, a code from the receiver); links to carriers, freight forwarders and customs (ESL, the Customs
  Commission) for cargo and imported cars; a dealer stock feed.
- **Scopes (read):** `appointments:read` (with trip or vehicle details), `requests:read` (quotes with from, to and the
  load; vehicle enquiries), `deliveries:read` (reference number, status and times), `rooms:read` (vehicles with rental
  options). **Write:** `deliveries:write` (create and move a delivery through the same statuses; the public page stays
  status-only), `requests:write` (price a quote, confirm or decline), `rooms:write` (rental options through the same
  rules).
- **Webhooks:** `appointment.created` with trip details, `quote.requested`, `enquiry.created`,
  `delivery.created|status_changed|delivered`, `rental.requested|confirmed`.
- **Limits:** a live location is shared only while a job is running and only with that job's customer, and is not
  kept afterwards; drivers' own locations and hours are personal data (PDPP 1321/2024) and need the driver's
  agreement; no licence numbers or ID scans enter A's forms (a B system that checks licences keeps them under its own
  access control); the `transport` publish topic and wording warnings apply to sites an app publishes; fares follow
  the price display rules (Proclamation 813/2013).
- **Open questions:** who answers for a lost parcel when a B carrier link is used; whether ride fares by distance
  need a taxi meter rule; how long proof-of-delivery photos are kept.

### Education (review 2026-12-09, `note/2026-12-09-education-audit/`)

- **What B would build:** a learning platform (LMS: hosted video lessons, quizzes, progress and certificates); school
  management (grades, attendance, report cards, timetables); a parent portal; fee invoices with instalments and
  reminders; sync with an existing school system.
- **Scopes (read):** `classes:read` (classes with size, seats held and the waiting list), `requests:read`
  (enrolments and school applications: the fields the owner already sees, never more), `appointments:read` (with the
  learner and the weekly series). **Write:** `classes:write` (through the same server rules: dates, size, price),
  `requests:write` (confirm, decline, offer a place; `CLASS_FULL` still applies), `services:write` (including weekly
  weeks).
- **Webhooks:** `enrolment.created|confirmed|declined|waitlisted|place_offered`, `admission.created|declined|expired`,
  `appointment.created` with the learner and `series_id`.
- **Limits:** a child's data goes to a B system only with the parent's consent already recorded and only the fields
  collected by A (first name, age or date of birth); no medical, allergy or grade data enters A's forms; grades and
  attendance live only in a B system with its own access control; the `education` publish topic and wording warnings
  apply to sites an app publishes; personal data follows PDPP 1321/2024.
- **Open questions:** who answers for children's records held in a B system; instalment plans and late fees under NBE
  rules; whether certificates issued by an LMS need the school's accreditation shown.

### Business & Commerce, from the reference websites (review 2026-12-10, `note/2026-12-10-reference-sites-review/`)

The two reference sites per type (`note/template-reference-sites/`) do some things a no-code owner cannot do and that
need an app (builder B). Builder A now has photos on items, sizes and colours, branches, sale by the metre and
per-type starters; these stay for B:
- **Stock per branch** ("in stock at this shop", click and collect): `inventory:read/write` per branch, webhook
  `stock.low`. Seen at Zara, Uniqlo, Halfords, Pets at Home.
- **Rewards and loyalty** (Ulta, Savers, Method): points kept by an app; the platform stores no balance.
- **Wishlists and back-in-stock alerts**: buyer lists and alerts sent by an app, with the buyer's consent.
- **Subscriptions billed every period** ("subscribe and save", Method, Grove): builder A has repeat orders the owner
  prices; recurring card billing is B and depends on a payment provider that supports it.
- **Business accounts** with credit terms and quick order by item number (Staples, Viking): `orders:write` for
  a buyer's ERP, net-30 terms recorded by the app.
- **Live chat with an agent** (Away, Christianbook): the platform chat stays; outside chat tools are B.
- **Open questions:** who answers for stock shown by an app that is wrong; whether recurring billing is allowed
  for each payment provider used in Ethiopia.

### Health & Medical, from the reference websites (review 2026-12-10)

Builder A now has insurance lists, branches, products for opticians, dermatology, sleep and herbal shops, and
own starters for lab suppliers, medical waste, spas and nutrition coaching. Seen on the reference sites and left for B:
- **Patient portals, results and medical records requests** (Quest, Labcorp, CHOP, Upperline): health data under
  PDPP 1321/2024; an app holds it, the platform never shows results in a no-code form.
- **Insurance eligibility checks and cost estimates** (Talkspace, Expressable, Quest): need insurer connections.
- **Symptom checkers, quizzes and calculators** (CHOP, Noom, Precision Nutrition).
- **Clinical trial search** (MD Anderson, MSK) and **publication libraries** (EPHI, Africa CDC).
- **Donations** (hospitals, blood services): the platform holds no money.
- **Lab supplier business accounts** with quick order by catalogue number (Fisher, Thomas).

### Food & Beverage, from the reference websites (review 2026-12-10)

Builder A now has gift cards, branches, private dining and catering requests, sizes and cuts on products, a food
truck's weekly places and market dates. Left for B:
- **Loyalty and rewards apps** (Franco Manca, Wagamama, Jamba, Smoothie King, Salt & Straw): points held by an app.
- **Recurring subscriptions** (Jeni's Pint Club, Factor, Trifecta, Fiji): billing every period through a provider.
- **Delivery marketplaces** of many restaurants (Deliveroo, DoorDash) and **trade ordering portals** (Reyes).
- **Members' clubs** (The Wolseley) and calculators (Arctic Glacier, Reddy Ice).

### Construction & Trade, from the reference websites (review 2026-12-10)

Builder A now has branches, offers, design visits, model prices, inspection packages, paint colours and tile samples.
Left for B: instant prices from uploaded drawings (SendCutSend), room and colour visualisers (Topps, Sherwin-Williams,
Empire), paint and ice calculators, customer portals with schedules and bills (WM, KONE, BrightView), pay-as-you-go
solar (Sun King) and project search across developments (Emaar, Berkeley).

### Transport & Logistics, from the reference websites (review 2026-12-10)

Builder A now has branches, plans, gift cards, fuel prices and container conditions. Left for B: live school-bus
location for parents (First Student), manage-booking and sailing search (Flight Centre, Red Funnel, DFDS), fleet
portals (Samsara, Cartrack), business accounts (Addison Lee) and rewards (Love's, Pilot, RevZilla).

### Education & Training, from the reference websites (review 2026-12-10)

Builder A now has centres, free trial classes and visits, lesson packages, gift cards and "Request information".
Left for B: donations (Kennedy Krieger, ProLiteracy, Moody), course stores with a video library and player
(Coursera, QA, CreativeLive, The TEFL Org), student and parent portals (Moody, Top Driver, CIEE), a searchable
scholarship directory (Fastweb), training finance (ATP) and franchise sales (Huntington, Code Ninjas).

### Professional Services, from the reference websites (review 2026-12-10)

Builder A now has offices and published price lists. Left for B: client portals and case tracking (MyMewburn,
Companies Made Simple, Boundless), online notarisation by video (Proof, NotaryCam), cost calculators (Rider Levett
Bucknall), instant quotes by word count (Gengo), print ordering with file upload (PrintingForLess), an online
mailbox (Anytime Mailbox) and exhibitor ordering (Freeman).

### Agriculture & Farming, from the reference websites (review 2026-12-10)

Builder A now has "Where to buy", stores, practices and dealers, farm visits, gift cards, software plans, sample
instructions and field days. Left for B: coffee auctions (Gesha Village, Hacienda La Esmeralda), crop variety
comparison (East-West Seed), farm data apps (Climate FieldView, Agrivi), dealer, customer and certification portals
(Purina, ADM, CCOF) and donations (Brooke, One Acre Fund).

### Hospitality & Tourism, from the reference websites (review 2026-12-10)

Builder A now has offers, deals and packages, gift vouchers, lists of properties, meetings and group requests,
tailor-made trip requests, venue tours, cruise timetables and travel-service quotes. Left for B: manage-my-booking
and accounts (The Hoxton, Intrepid, Discover Cars), loyalty programmes, trip comparison and wish lists (G Adventures,
Naturetrek), live flight status (Serengeti Balloon Safaris), service status and webcams (Windermere), instant
insurance quotes and online visa applications (SafetyWing, iVisa), and chat assistants (Visit Ethiopia, KOA).

### Beauty & Personal Care, from the reference websites (review 2026-12-10)

Builder A now has salon lists, memberships, products next to services (with choices) and subscription and package
prices. Left for B: online check-in and queues (Sport Clips), quizzes (Silver Mirror, Invisalign, Stitch Fix),
provider directories (CoolSculpting, Association of Reflexologists), loyalty and accounts (Neal's Yard, Heyday),
live shopping (Wigs.com) and equipment financing (Minerva, Buy-Rite).

### Publishing rules (all categories, owner decision 29 Nov 2026)

Builder A confirms the legal and sensitive topics a site touches before it goes live ("Before you publish",
`project-brain/DECISIONS.md` 2026-11-30). For builder B:
- **No bypass.** An app or API client that publishes or changes a live site gets the same
  `409 acknowledgement_required`. Only the **business owner** can confirm topics, in Nodbusiness itself or through a
  consent screen that shows the same guide pages; an app can never confirm on the owner's behalf.
- **Scopes:** `publish_check:read` (topics and risky wording for draft content, so an app can show them early);
  no write scope for acknowledgements.
- **Webhook:** `guide.topic_updated` when a guide version changes, so an app can tell the owner to confirm again.
- **Enterprise:** one owner account may confirm for each of its businesses separately; there is no account-wide
  confirmation, because the topics depend on each business's type and content.
- **Open questions:** whether agencies building for clients may hold a delegated "confirm" right with the client's
  written consent; how long confirmations are kept.

### Studio-only publish checks to move to the server (300-type build run, 2026-12-11)

The 300-type build run (`note/2026-12-11-300-type-build-run/`) added two Studio checks before builder A publishes:
- template **example text** ("Add the price") must be written over or deleted (`lib/sampleText.ts`);
- an **Opening hours** section needs days and times (`unsetHoursSection`).

Sample contact placeholders are a Studio check too. The server already refuses sample photos and missing topic
acknowledgements. Before the developer API opens (B3 write scopes), all three Studio checks move to the server with
a typed error per check (for example `409 sample_text_left` with the section and text), so an app gets the same
answer as Studio. Until then an API client could publish example text. The public site hides an empty Opening hours
section, so that case only loses information.

### Feed card preview and cover picture (owner, 2026-12-14)

Builder A now picks a template from cards that look exactly like the business feed card the site will get
(`components/showroom/TemplateFeedTile.tsx`), and a site's cover picture is its top photo first, then About, then
Gallery (`frontend-next/lib/showroomCover.ts`, DECISIONS 2026-12-14, Proposed). For builder B (plan only): an app or
landing page should get the same feed card preview before it goes live, from a read-only endpoint that builds the
card from the app's draft. The server should also work out `cover_image` by the same rule instead of trusting the
client, so an API client cannot set a cover the page does not show.

### Phase placement

These scopes and webhooks land in **B1** (read) and **B3** (write, consent) of §5. They need nothing new in the
database: they reuse migrate105 and migrate106.

## 8. Next step

Answer the questions in §7, then start B0. It fixes two features owners can
already see but that do nothing today: API keys and webhooks.
