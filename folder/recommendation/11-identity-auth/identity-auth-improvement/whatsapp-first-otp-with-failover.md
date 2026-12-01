# Build a multi-provider OTP router: WhatsApp first, local SMS second

| Field | Value |
|---|---|
| ID | REC-11-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [11 Identity and auth](../../../real/11-identity-auth/README.md) |
| Evidence | [Research note 04 §1](../../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md); [Research note 05 communications](../../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md); [Meta authentication-international rates](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/authentication-international-rates) |
| Status | Proposed |

## Summary

The app has no SMS provider today; verification is by email. Phone OTP is needed for the core market.

## Why it matters

A single provider is a single point of failure during the spike, and delivery rates differ by carrier.

## Recommended action

1. Implement a provider interface with WhatsApp authentication, a local Ethiopian aggregator and a pan-African backup.
2. Track delivery rate per carrier and fail over automatically.
3. Treat phone OTP as one factor; keep passkeys as the phishing-resistant path.
