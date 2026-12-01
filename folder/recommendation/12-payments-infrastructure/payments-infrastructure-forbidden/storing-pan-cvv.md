# Never store card numbers, CVV or track data

| Field | Value |
|---|---|
| ID | REC-12-FORBIDDEN-1 |
| Type | forbidden |
| Priority | P0 — before launch |
| Relates to | [12 Payments infrastructure](../../../real/12-payments-infrastructure/README.md) |
| Evidence | [PCI SSC SAQ A update](https://blog.pcisecuritystandards.org/important-updates-announced-for-merchants-validating-to-self-assessment-questionnaire-a); [Research note 04 §4](../../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md) |
| Status | Proposed |

## Summary

PCI DSS forbids storing sensitive authentication data after authorization, and storing PAN unless it is rendered unreadable. The blueprint keeps card entry inside PSP-hosted pages or iframes.

## Why it matters

Touching card data moves the platform from SAQ A to a far larger PCI scope and creates a breach liability.

## Recommended action

1. Use only hosted checkout or hosted fields (Stripe, Chapa, Paystack, Flutterwave).
2. Store only PSP tokens and last-4/brand from PSP responses.
3. Scan logs and error reports for card-number patterns.
