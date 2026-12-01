# Do not send Ethiopian OTP through Twilio

| Field | Value |
|---|---|
| ID | REC-11-FORBIDDEN-1 |
| Type | forbidden |
| Priority | P0 — before launch |
| Relates to | [11 Identity and auth](../../../real/11-identity-auth/README.md) |
| Evidence | [Textbee: Twilio SMS pricing](https://textbee.dev/sms-pricing/twilio); [eSMS Africa pricing](https://esmsafrica.io/sms-pricing); [Research note 05 communications](../../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md) |
| Status | Proposed |

> Prices are 2026 list or indicative figures from secondary sources: verify before budget approval; enterprise items need a quote.

## Summary

Twilio to Ethiopia is about $0.34 per segment versus about $0.033 through local aggregators and about $0.004 for WhatsApp authentication.

## Why it matters

At 1M sign-ups × 1.5 OTPs the model gives roughly $514k (Twilio) vs $50k (local SMS) vs $6k (WhatsApp).

## Recommended action

1. Route Ethiopian OTP to WhatsApp first, then a local aggregator with a registered sender ID.
2. Block Twilio for +251 numbers in the provider router.
