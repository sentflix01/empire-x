# Choose a Stripe Connect charge flow that keeps funds out of the platform balance

| Field | Value |
|---|---|
| ID | REC-12-CAUTION-1 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [12 Payments infrastructure](../../../real/12-payments-infrastructure/README.md) |
| Evidence | [Stripe Connect review (secondary)](https://whop.com/blog/stripe-connect/); [project-brain/DECISIONS.md](../../../../project-brain/DECISIONS.md); [Research note 05 global marketplaces](../../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md) |
| Status | Proposed |

> Prices are 2026 list or indicative figures from secondary sources: verify before budget approval; enterprise items need a quote.

## Summary

The blueprint uses Stripe Connect for marketplace payouts outside Ethiopia. Connect flows differ in whether money passes through the platform's balance and who is merchant of record.

## Why it matters

A flow that routes funds via the platform balance could conflict with the never-hold-funds decision.

## Recommended action

1. Ask counsel and Stripe which charge flow keeps each seller as merchant of record and the platform out of the funds flow.
2. Model subscriptions (platform revenue) separately from seller sales.
3. Budget Connect fees: about $2 per active account plus 0.25% + 25¢ per payout when the platform controls pricing.
