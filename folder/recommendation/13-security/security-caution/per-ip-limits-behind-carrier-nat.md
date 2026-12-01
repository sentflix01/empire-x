# Do not rely on per-IP limits for Ethiopian mobile users

| Field | Value |
|---|---|
| ID | REC-13-CAUTION-1 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [13 Security](../../../real/13-security/README.md) |
| Evidence | [backend/index.ts](../../../../backend/index.ts); [Research note 01 §7](../../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md) |
| Status | Proposed |

## Summary

The global API limit is 500 requests per 15 minutes per IP, with auth limits of 5–60. Many mobile users share one IP behind carrier-grade NAT.

## Why it matters

On launch day a whole carrier subnet could be blocked from sign-up by limits meant for one person.

## Recommended action

1. Key limits on account, phone number and device token first; use IP only as a coarse signal.
2. Use Cloudflare bot scores rather than raw IP counts at the edge.
3. Test with many virtual users from a few IPs in k6.
