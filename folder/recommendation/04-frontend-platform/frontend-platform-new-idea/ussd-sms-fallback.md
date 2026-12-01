# New idea: USSD/SMS fallback for order status and OTP

| Field | Value |
|---|---|
| ID | REC-04-NEW-IDEA-3 |
| Type | new-idea |
| Priority | P2 — later |
| Relates to | [04 Frontend platform](../../../real/04-frontend-platform/README.md) |
| Evidence | [Research note 05 shutdowns, communications](../../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md) |
| Status | Proposed |

## Summary

Offer a short code or SMS flow for critical actions (order status, delivery confirmation, OTP) that works without mobile data.

## Why it matters

Shutdowns often cut data before voice/SMS, and many users are on feature phones or have run out of data.

## Recommended action

1. Scope the minimum flows with merchants in Addis Ababa.
2. Get quotes from local aggregators for USSD and two-way SMS; check telecom licensing needs with counsel.
