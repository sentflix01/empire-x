# Update every hard-coded URL and sender when moving to nodbusiness.com

| Field | Value |
|---|---|
| ID | REC-19-CAUTION-2 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [19 Migration from prototype](../../../real/19-migration-from-prototype/README.md) |
| Evidence | [render.yaml](../../../../render.yaml); [docs/infrastructure/SCALING_PLAN.md](../../../../docs/infrastructure/SCALING_PLAN.md); [Research note 01 §5](../../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md) |
| Status | Proposed |

## Summary

The prototype uses `*.vercel.app` and `*.onrender.com`; docs mention `nodbusiness.app`; email uses the `onboarding@resend.dev` sender.

## Why it matters

Missed items break OAuth sign-in, payment webhooks, password-reset links and email deliverability on launch day.

## Recommended action

1. Update frontend/back-end URL settings, Google OAuth redirect URIs, Stripe and Chapa webhook URLs, VAPID subject and CORS.
2. Set up SPF, DKIM and DMARC for nodbusiness.com on SES.
3. Redirect old hostnames to the new domain.
