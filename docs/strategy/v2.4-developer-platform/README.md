# v2.4 — Developer Platform

> **Historical planning note (August 2026). Do not build from it.** Part of this already exists, part was dropped.
> The code says what exists; the [roadmap](../../product/ROADMAP.md) and [decisions](../../../project-brain/DECISIONS.md) say what comes next.
> Ideas from these plans that are still open: [OPEN_IDEAS.md](../../strategy/OPEN_IDEAS.md).
>
> Last reviewed: 2026-12-21 (this banner only; the text below was not re-checked)

>
> **Partly built:** business API keys and webhooks already ship under
> `/api/business-api-keys` and `/api/business-webhooks` (plan-gated; `backend/index.ts`).
> Keys are stored as SHA-256 hashes with an 8-character prefix. No route yet authenticates a
> request with an API key. The tasks below predate this: do not create new
> `/api/developer/keys` or `/api/developer/webhooks` routes, use the next free migration
> number at build time (migrate30–33 are taken), drop any wallet scope or wallet payout
> (wallet retired 2026-10-16), and use the plan prices in `backend/lib/subscriptionPlans.ts`.

> **Theme:** Open Infrastructure
> **Goal:** Any developer anywhere in the world can build on Nodbusiness in under
> 30 minutes. Nodbusiness becomes a platform, not just an app.
>
> This is the version that takes Nodbusiness from "a good app for Ethiopia"
> to "global infrastructure that anyone can build on."

---

## The Core Principle

> Everything the Nodbusiness app can do, the API can do.
> Everything the API can do, a developer can automate.
> Everything a developer can automate, a business can scale.

---

## Scope

| Section | File |
|---------|------|
| API Key System | audit.md (not written) · [tasks.md](./api-keys/tasks.md) |
| Webhook System | audit.md (not written) · [tasks.md](./webhooks/tasks.md) |
| OAuth 2.0 (Login with Nodbusiness) | audit.md (not written) · [tasks.md](./oauth/tasks.md) |
| Embed Widget | audit.md (not written) · [tasks.md](./embed-widget/tasks.md) |
| Developer Dashboard | audit.md (not written) · [tasks.md](./dev-dashboard/tasks.md) |
| API Documentation | audit.md (not written) · [tasks.md](./api-docs/tasks.md) |
| Integration Marketplace | audit.md (not written) · [tasks.md](./integration-marketplace/tasks.md) |

---

## Success Criteria

- [ ] Developer can get an API key in < 2 minutes from the dashboard
- [ ] All 42+ API routes accept API key Bearer token (not just user JWT)
- [ ] Any system can subscribe to Nodbusiness events via webhooks
- [ ] "Login with Nodbusiness" button works on any external website
- [ ] Showroom embeds on any website with one line of code
- [ ] Developer dashboard shows: key usage, webhook logs, rate limit status
- [ ] API documentation covers every endpoint with examples
- [ ] At least 5 integration templates available (Shopify, WhatsApp, etc.)
- [ ] Revenue sharing program documented and implemented

---

## Key Metrics (Platform Health KPIs)

| Metric | Target |
|--------|--------|
| Registered developer apps | 100+ in first 6 months |
| Active API keys | 50+ using API weekly |
| Webhooks configured | 200+ active subscriptions |
| "Login with Nodbusiness" integrations | 20+ external sites |
| Integration marketplace listings | 30+ |

---

## Why This Version Changes Everything

Without v2.4, Nodbusiness is a feature — one of many apps competing for users.

With v2.4, Nodbusiness is infrastructure — every business that integrates Nodbusiness
brings their existing users with them. Every developer who builds on Nodbusiness
creates a reason for more users to join.

This is the Telegram flywheel:
```text
Great product → developers build on it → more features exist →
more users come → more developers come → platform becomes essential
```

---

## Dependencies

- All v1.x versions complete (core product must be stable before opening to developers)
- `app_settings` table (migration 29 — done ✅)
- New tables: `api_keys`, `webhook_subscriptions`, `oauth_apps`, `oauth_tokens`
- Backend: API key middleware, webhook event emitter, OAuth 2.0 server
- Frontend: Developer dashboard at `/developers`

---

## Estimated Effort

Large — 3–4 weeks of focused backend + frontend work.
The OAuth 2.0 server alone is 1 week.
This is the most impactful single version in the roadmap.
