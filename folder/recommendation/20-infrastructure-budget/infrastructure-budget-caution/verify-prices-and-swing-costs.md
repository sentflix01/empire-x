# Verify every price and watch the swing items

| Field | Value |
|---|---|
| ID | REC-20-CAUTION-2 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [20 Infrastructure budget](../../../real/20-infrastructure-budget/README.md) |
| Evidence | [Research note 00 Framing](../../../../note/2026-12-01-production-infrastructure-research/00-canonical-decisions.md); [Research note 06 §5](../../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md); [Research note 04 §1](../../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md) |
| Status | Proposed |

> Prices are 2026 list or indicative figures from secondary sources: verify before budget approval; enterprise items need a quote.

## Summary

Most prices came from secondary sources; Vercel Enterprise, Cloudflare Enterprise, Cognito volume pricing and Ably need quotes. The swing items are OTP messages, identity MAU (MAU is several times DAU), RUM and log indexing, video delivery and AI inference.

## Why it matters

These lines can each exceed the compute bill and are driven by product choices, not servers.

## Recommended action

1. Re-price every line on the vendor page or a written quote before approval; add 20–30% contingency for the launch quarter.
2. Put per-vendor budget alerts on each swing item.
