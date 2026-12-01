# Flag AI-assistant commerce actions and chat-to-checkout for patent review

| Field | Value |
|---|---|
| ID | REC-05-PATENT-RISK-1 |
| Type | patent-risk |
| Priority | P2 — later |
| Relates to | [05 Backend platform](../../../real/05-backend-platform/README.md) |
| Evidence | [backend/lib/aiGuidePrompt.ts](../../../../backend/lib/aiGuidePrompt.ts); [Research note 04 §7](../../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md) |
| Status | Proposed |

> **Patent-risk flag for counsel only.** No patent search, prior-art search or freedom-to-operate analysis was performed for this documentation set. Nothing here is a legal conclusion about infringement or validity.

## Summary

Features where an AI assistant or a chat thread creates orders, applies coupons or checks out are newer interaction patterns and may be crowded with recent filings. One-click checkout as such is commonly reported as lower risk since the well-known Amazon patent expired in 2017.

## Why it matters

These are the flows most likely to be called novel in marketing, and most likely to attract assertions.

## Recommended action

1. Include these flows in the freedom-to-operate review (see 00).
2. Keep design notes dated in the repository as evidence of independent development.
