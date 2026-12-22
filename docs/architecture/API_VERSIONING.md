# Nodbusiness — API Versioning Strategy

> How we evolve the API without breaking clients.
> Last updated: 2026-12-22 (compatibility rule, retiring routes, contract checks and a complete changelog: audit NB-087, NB-185)

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| API | Application Programming Interface |
| URL | Uniform Resource Locator |
| HTTP | HyperText Transfer Protocol |
| REST | Representational State Transfer |
| SLA | Service Level Agreement |
| SDK | Software Development Kit |
| CI/CD | Continuous Integration / Continuous Delivery |
| CDN | Content Delivery Network |
| UI | User Interface |

---

## Current State

All API endpoints are under `/api/` with no explicit version prefix.
Every response includes an `API-Version: 1` header.

There are no release numbers such as "v1.3.0": a release is a deployed commit, and the changelog below is by date.

---

## The compatibility rule

> **Status:** Proposed (owner to confirm), 2026-12-22. See `project-brain/DECISIONS.md`.

The web app and the backend are deployed separately, and an open browser tab keeps running the older web app. So **the
API only grows**:

1. **Add, do not change.** New endpoints, new optional request fields and new answer fields are always allowed.
2. **Do not remove, rename or retype** an endpoint or field, make a request field required, make a field that was always
   there optional or `null`, or ask for sign-in where none was needed. Add a new one beside it and retire the old one.
3. **Clients ignore what they do not know:** unknown answer fields, error codes and live events.
4. **Security fixes may break the rule** when waiting would leave people at risk. Say so in the changelog.

The rule covers what [openapi.json](../backend/openapi.json) describes and the events in
[SOCKET_EVENTS.md](../backend/SOCKET_EVENTS.md).

### How it is checked

| Check | What it catches | Where |
|---|---|---|
| `node backend/scripts/api-diff.js --check origin/main` | An endpoint removed without being retired, a described field removed, retyped or newly required, new sign-in | CI, on every pull request |
| `backend/test/db/apiContract.db.test.js` | Real answers that do not match openapi.json: sign-in, checkout, returns, messages | `npm run test:db` |
| `backend/__tests__/openapi.test.ts` | Request fields the code reads that openapi.json does not show; a stale openapi.json | Backend tests |
| `backend/__tests__/socketEvents.test.ts` | Live events missing from SOCKET_EVENTS.md | Backend tests |

**Limit:** 558 endpoints are listed with their method, path, sign-in, request fields and status codes, but only 56 have
described answers. Those are the ones money, accounts and messages depend on. For the others the checks see a removed
endpoint, not a removed field. Describe an answer in `backend/scripts/api-schemas.js` when you work on its endpoint.

A break the owner accepts goes into `backend/scripts/api-breaking-allowed.json` with its reason.

### Retiring an endpoint

1. Add it to `backend/lib/retiredRoutes.ts` with today's date, what to use instead, and a last day (`sunset`) **at least
   90 days later**. An endpoint only our own web app used may go sooner, but not before 30 days: that is how long an
   old tab can plausibly stay open.
2. Keep it working. It now answers with `Deprecation: @<unix time>` (RFC 9745), `Sunset: <date>` (RFC 8594) and a `Link`
   to this page, and is marked `deprecated` in openapi.json.
3. Watch the logs for calls to it.
4. After the last day, answer `410 Gone` with an error code that names the replacement. Only remove the route when
   nothing calls it any more.

---

## Versioning Strategy: URL Path Versioning

Only when a breaking change cannot be avoided by adding something beside the old version. When breaking changes are needed, introduce a new version:
```text
/api/v1/products  ← new version
/api/products     ← legacy (maintained for backward compatibility)
```

### When to version

Create a new API version when:
- A field is removed from a response
- A field type changes (string → number)
- A required field is added to a request
- An endpoint is renamed or moved
- Authentication requirements change

Do NOT version for:
- Adding new optional fields to responses
- Adding new optional request parameters
- New endpoints
- Bug fixes

---

## Versioning in Code

Today `backend/middleware/apiVersion.ts` only sets the `API-Version: 1` header
on every response; there is no `/api/v2`.

```ts
// Illustrative only — these modules do not exist yet.
// backend/index.ts, if a v2 is ever introduced:
app.use('/api/v2', require('./routes/v2'));
app.use('/api', require('./routes/v1')); // legacy
```

---

## Mobile App Considerations

When a mobile app (React Native) is built:
- The app version must be stored: `User-Agent: nodbusiness-iOS/2.1.0`
- The API must support at least 2 previous major versions
- Deprecation warning: ~~`Deprecation: sunset=2027-01-01` header~~ the `Deprecation` and `Sunset` headers described above (corrected 2026-12-22: that form was never a valid header)
- Force-upgrade mechanism for security-critical versions

---

## API Changelog

Newest first. The `API-Version` header stays `1`. To list the differences between any two commits:

```bash
node backend/scripts/api-diff.js <older commit> <newer commit>
```

The entries from August to December 2026 below were rebuilt this way on 2026-12-22 from the generated reference of each
date. "Endpoints" counts what the reference listed on that date.

### 22 December 2026 (558 endpoints)
- **Added:** `Deprecation`, `Sunset` and `Link` headers on retired endpoints; `requests` in `GET /api/metrics`.
- **Documented:** request fields, status codes and 56 answer formats in openapi.json; every live event.
- **Deprecated field:** `search_vector` in chat messages. It is an internal search column; do not read it (TD-038).

### 10–21 December 2026 (448 → 558 endpoints)
- **Added:**
  - Appeals: `/api/appeals/*` (start, verify, submit, mine, admin queue and decision)
  - Closing a business: `/api/businesses/:id/closing-notice`, `/deletion`, `/deletion-requests`; admin approval in `/api/admin/business-deletions`
  - Admin: take down and restore websites (`/api/admin/showrooms`), act on a report (`POST /api/moderation/reports/:id/action`)
  - Accounts: age confirmation, Google sign-up completion, confirming your identity before sensitive changes (`/api/auth/step-up`)
  - Enquiries: items, vehicles, animals, farm or building units, export lots (`/api/direct-orders/*-enquiry`, `/lot-request`)
  - Parcel tracking: `/api/businesses/:businessId/deliveries`, `GET /api/track/:ref`
  - Messages: private photos (`/conversations/:convId/attachments`, `/messages/:id/media`)
  - Telegram linking (`POST /api/telegram/link`, `/webhook`), `POST /api/referral/apply`, `DELETE /api/push/subscribe`, `POST /api/verification/withdraw`, own review of a product
  - One `GET /api/flags/...` endpoint for each public feature switch; health checks `/livez` and `/readyz`
- **Retired:** `POST /api/telegram/connect` (19 December; use `/telegram/link`).
- **Removed:** `GET` / `PUT /api/admin/reports` (use `/api/moderation/reports`), `POST /api/ai/generate` (use `/generate-description` or `/chat`), `GET /api/orders/chapa/sandbox`.

### 1–9 December 2026 (430 → 448 endpoints)
- **Added:** classes, tours with departures, and their bookings (`/api/businesses/:businessId/classes`, `/tours`, `/api/direct-orders/enrolments`, `/tour-bookings`); requests for quotes, event dates, jobs and schools; offering a free place to somebody waiting (`/direct-orders/:id/offer-place`).
- `/api/business-api-keys` and `/api/business-webhooks` are not built yet: create and update answer `503 FEATURE_DISABLED` while the `business_integrations` switch is off.

### November 2026 (351 → 430 endpoints)
- **Added:** two-step sign-in (`/api/auth/mfa/*`) and sign-in by code; business reviews; rooms and bookings by night; appointments, services, staff and availability; menus with order times and delivery areas; catering requests; gift cards; several items in one order (`/api/direct-orders/cart`, `/quote`); checks and acknowledgements before publishing; businesses in the feed (`GET /api/feed/businesses`); private files; ID documents for verification; the error register in `/api/devops/errors`; streaming AI chat; several uploads at once; `GET /api/notifications/unread-count`.
- **Removed:** `GET /api/devops/log-report`.

### September–October 2026 (280 → 351 endpoints)
- **Added:** direct orders paid to the seller (`/api/direct-orders/*`, payment accounts, payment links, receipts); plan payments through Chapa (`/api/subscriptions/quote`, `/checkout`, `/payments`, `/webhook/chapa`); profile partnerships; Demo sessions (`/api/auth/demo`); data export and account deletion (`GET /api/auth/me/export`, `DELETE /api/auth/me`); block, mute, restrict and privacy settings (`/api/social/*`); reactions, hiding and settings of posts; editing, pinning, saving, searching and forwarding messages, quick replies; newsletter sign-ups; share previews; `PUT /api/returns/:id`; barcode lookup and batch scans.
- **Retired (answer 410):** `POST /api/coupons/use` (2 October); `POST /api/auth/workspace` and `/onboarding-mode` (15 October); `POST /api/orders/checkout/session` and `/checkout/chapa`, and wallet top-up, debit and refund (16 October, `PLATFORM_COLLECTION_RETIRED`). `GET /api/wallet/me` and `POST /api/wallet/withdraw` remain.
- **Removed:** courses, events, jobs and tasks (`/api/courses`, `/api/events`, `/api/jobs`, `/api/tasks`).
- **Changed:** commission routes report `rate: 0` (no commission is collected).

### August 2026
- **Added:** `GET /api/orders/session/:sessionId`, `POST /api/messages/:id/forward`, `POST /api/admin/users/:id/ban` and `/unban`, `GET /api/admin/stats/revenue`, `PATCH /api/coupons/:id/toggle`.
- **Changed:** more figures in `GET /api/admin/stats`; `following=true` for `GET /api/posts`; `success_url` of the (now retired) checkout session.

### July 2026
- `parent_id` on comments (threaded replies); `is_banned`, `ban_reason` and `banned_at` on users.

### Before July 2026
- First version: accounts, profiles, feed, marketplace, orders, messaging.

> The earlier changelog used the labels v1.0.0 to v1.3.0. They were never real versions. Its text:
> `git show a17af5b9:docs/architecture/API_VERSIONING.md`.
