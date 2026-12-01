# Do not run the commercial service on Vercel Hobby

| Field | Value |
|---|---|
| ID | REC-04-FORBIDDEN-1 |
| Type | forbidden |
| Priority | P0 — before launch |
| Relates to | [04 Frontend platform](../../../real/04-frontend-platform/README.md) |
| Evidence | [docs/infrastructure/CLOUD_PROVIDERS.md](../../../../docs/infrastructure/CLOUD_PROVIDERS.md); [ADR-016](../../../../docs/architecture/ADR.md); [Research note 01 §5](../../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md) |
| Status | Proposed |

## Summary

The prototype runs on Vercel Hobby. The repository's own docs say Hobby terms prohibit commercial use and that an upgrade is required before real payments.

## Why it matters

Taking payments or selling subscriptions on Hobby breaches the provider's terms and can end in suspension during the launch spike.

## Recommended action

1. Move `nodbusiness.com` to a paid Vercel plan (Enterprise per the blueprint) or to the self-hosted runner-up before any real payment.
2. Keep `nodbusiness.vercel.app` as a non-commercial demo with demo data only, or move it to a paid plan too.
3. Solve billing from Ethiopia first (see 20).
