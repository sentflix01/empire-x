# Harden payment webhooks: signatures, idempotency, replay windows, amount checks

| Field | Value |
|---|---|
| ID | REC-12-SECURITY-2 |
| Type | security |
| Priority | P0 — before launch |
| Relates to | [12 Payments infrastructure](../../../real/12-payments-infrastructure/README.md) |
| Evidence | [backend/index.ts](../../../../backend/index.ts); [backend/lib/chapaClient.ts](../../../../backend/lib/chapaClient.ts); [Research note 04 §4](../../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md) |
| Status | Proposed |

## Summary

Stripe and Chapa webhooks arrive with raw bodies and use a `webhook_events` table for idempotency.

## Why it matters

Payment paths need ASVS L3: forged or replayed webhooks can mark unpaid orders paid.

## Recommended action

1. Verify every provider signature and reject outside a replay window.
2. Re-verify the transaction with the provider API before fulfilling; alert on amount or currency mismatch.
3. Keep webhook endpoints out of WAF challenge rules but behind provider IP or signature checks.
