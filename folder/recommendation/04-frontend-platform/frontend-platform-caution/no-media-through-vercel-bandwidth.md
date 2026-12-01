# Never serve uploads, images or video through Vercel bandwidth

| Field | Value |
|---|---|
| ID | REC-04-CAUTION-1 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [04 Frontend platform](../../../real/04-frontend-platform/README.md) |
| Evidence | [Research note 02 Q3, Q8](../../../../note/2026-12-01-production-infrastructure-research/02-topology-cloud-compute.md); [Vercel pricing](https://vercel.com/pricing) |
| Status | Proposed |

> Prices are 2026 list or indicative figures from secondary sources: verify before budget approval; enterprise items need a quote.

## Summary

Vercel bills Fast Data Transfer from about $0.15/GB; R2 has zero egress fees.

## Why it matters

Product photos and video are the largest bytes in social commerce. Routing them through Vercel (directly or through the image optimizer) would make bandwidth the biggest line in the budget.

## Recommended action

1. Serve all media from `media.nodbusiness.com` (R2 + Cloudflare Images/Stream).
2. Drop the ~1 MB intro video from every page or move it to Stream with a poster and no autoplay.
3. Set Vercel spend alerts and review bandwidth weekly in the launch quarter.
