# Nodbusiness — API Versioning Strategy

> How we evolve the API without breaking clients.
> Last updated: 2026-12-05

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

---

## Versioning Strategy: URL Path Versioning

When breaking changes are needed, introduce a new version:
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
- Deprecation warning: `Deprecation: sunset=2027-01-01` header
- Force-upgrade mechanism for security-critical versions

---

## Changelog Format

Every API change must be documented:

```markdown
## API Changelog

The `API-Version` header stays `1`; these entries track additive changes and
retirements within v1. For the full current list, see
`docs/backend/API_REFERENCE.md` / `openapi.json` (generated).

### v1.3.0 (October–December 2026)
**New endpoints:**
- `/api/auth/mfa/status`, `/setup`, `/enable`, `/disable`, `/recovery-codes` — TOTP MFA
- `GET /api/auth/me/export`, `DELETE /api/auth/me` — data export and account deletion (anonymises)
- `/api/direct-orders/*` — direct orders paid to the seller: create, report payment (receipt upload), seller `confirm-payment` / `reject-payment`, payment links by token, private receipts
- `/api/subscriptions/quote`, `/checkout`, `/webhook/chapa`, `/payments/*` — ETB plan billing through Chapa (USD stays on Stripe)
- `/api/business-api-keys`, `/api/business-webhooks` — business API keys and outgoing webhooks (Premium and above; not built yet: create and update answer `503 FEATURE_DISABLED` while the `business_integrations` flag is off, 2026-12-09)
- `POST /api/moderation/report`; admin `GET` / `PUT /api/moderation/reports`

**Retired (now return 410 `PLATFORM_COLLECTION_RETIRED`):**
- `POST /api/orders/checkout/session`, `POST /api/orders/checkout/chapa` — buyers pay sellers directly
- Wallet top-up, debit, refund and top-up confirmation routes (`GET /api/wallet/me` and `POST /api/wallet/withdraw` remain)

**Changed:**
- Commission routes report `rate: 0` (no commission is collected)

### v1.2.0 (August 2026)
**New endpoints:**
- `GET /api/orders/session/:sessionId` — fetch orders by Stripe session
- `POST /api/messages/:id/forward` — forward message to another conversation
- `POST /api/admin/users/:id/ban` — ban a user
- `POST /api/admin/users/:id/unban` — unban a user
- `GET /api/admin/stats/revenue` — revenue chart + top sellers

**Modified endpoints:**
- `GET /api/admin/stats` — adds `revenue_total`, `revenue_last_30d`, `orders_paid`, 
  `orders_pending`, `new_users_today`, `banned_users` fields
- `GET /api/posts` — adds `following=true` filter
- `POST /api/orders/checkout/session` — `success_url` now points to `/orders/success`
- `PATCH /api/coupons/:id/toggle` — new endpoint to activate/pause coupon

### v1.1.0 (July 2026)
- `parent_id` added to comments (threaded replies)
- `is_banned`, `ban_reason`, `banned_at` added to users

### v1.0.0 (Initial release)
- Core auth, profiles, feed, marketplace, orders, messaging
```
