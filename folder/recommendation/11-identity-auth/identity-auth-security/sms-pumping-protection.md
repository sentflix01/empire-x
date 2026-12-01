# Protect OTP sends against SMS pumping and bot sign-ups

| Field | Value |
|---|---|
| ID | REC-11-SECURITY-1 |
| Type | security |
| Priority | P0 — before launch |
| Relates to | [11 Identity and auth](../../../real/11-identity-auth/README.md) |
| Evidence | [Research note 04 §1](../../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md); [backend/index.ts](../../../../backend/index.ts) |
| Status | Proposed |

## Summary

Paid OTP endpoints are a known target for SMS-pumping fraud, where bots trigger sends to premium numbers.

## Why it matters

A pumping attack during launch could cost more than the infrastructure, and exhaust provider quotas for real users.

## Recommended action

1. Require Turnstile or Bot Management on sign-up, login and OTP send.
2. Rate-limit per phone number, prefix, account and subnet in Valkey; geo-allowlist country codes.
3. Set daily spend caps and alerts with each OTP provider.
