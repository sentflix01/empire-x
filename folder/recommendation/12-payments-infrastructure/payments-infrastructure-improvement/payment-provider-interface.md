# Add a PaymentProvider interface for Chapa, Telebirr, Paystack, M-Pesa, Flutterwave and Stripe

| Field | Value |
|---|---|
| ID | REC-12-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P1 — within 90 days of launch |
| Relates to | [12 Payments infrastructure](../../../real/12-payments-infrastructure/README.md) |
| Evidence | [backend/lib/chapaClient.ts](../../../../backend/lib/chapaClient.ts); [Research note 05 payments, orchestration](../../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md) |
| Status | Proposed |

## Summary

Chapa and Stripe are called directly from routes. The blueprint adds Telebirr direct, Paystack, M-Pesa Daraja and Flutterwave.

## Why it matters

Without one interface, each provider adds its own webhook, refund and idempotency logic, and orchestration (Hyperswitch) later becomes a rewrite.

## Recommended action

1. Define initiate, verify-webhook, refund and payout operations with idempotency keys.
2. Model cash on delivery (already supported) as a provider with delivery-confirmation state.
3. Negotiate direct Telebirr once volume justifies it.
