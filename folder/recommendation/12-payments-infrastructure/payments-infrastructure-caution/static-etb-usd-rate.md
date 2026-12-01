# Replace the static ETB-to-USD rate setting

| Field | Value |
|---|---|
| ID | REC-12-CAUTION-2 |
| Type | caution |
| Priority | P1 — within 90 days of launch |
| Relates to | [12 Payments infrastructure](../../../real/12-payments-infrastructure/README.md) |
| Evidence | [backend/.env.example (STRIPE_ETB_TO_USD_RATE)](../../../../backend/.env.example); [2024 Ethiopian FX policy](https://en.wikipedia.org/wiki/2024_Ethiopian_foreign_exchange_rate_policy) |
| Status | Proposed |

## Summary

A configuration value (`STRIPE_ETB_TO_USD_RATE`) converts ETB to USD for Stripe. The birr has floated since July 2024.

## Why it matters

A fixed rate drifts quickly, mispricing subscriptions and creating disputes.

## Recommended action

1. Use per-currency price IDs (they already exist) or a dated rate source with an audit trail.
2. Show the charged currency clearly before payment.
