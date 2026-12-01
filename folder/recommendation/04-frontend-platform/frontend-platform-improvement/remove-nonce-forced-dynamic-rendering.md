# Stop the CSP nonce from forcing every page to render per request

| Field | Value |
|---|---|
| ID | REC-04-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [04 Frontend platform](../../../real/04-frontend-platform/README.md) |
| Evidence | [frontend-next/proxy.ts](../../../../frontend-next/proxy.ts); [project-brain/DECISIONS.md](../../../../project-brain/DECISIONS.md); [Research note 01 §1](../../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md) |
| Status | Proposed |

## Summary

A per-request nonce in `proxy.ts` made all 52 previously prerendered pages dynamic. DECISIONS.md notes they are no longer served from the CDN cache and function usage rises.

## Why it matters

At a million-user spike, uncached SSR for anonymous landing, showroom and product pages multiplies compute cost and cold-start latency for slow African networks.

## Recommended action

1. Serve public pages as static shells with Cache Components/PPR and tag revalidation.
2. Use hash-based CSP (or strict-dynamic with hashes) for static pages; keep nonces only on dynamic, authenticated routes.
3. Measure CDN hit ratio and LCP before and after; record the change in DECISIONS.md.
