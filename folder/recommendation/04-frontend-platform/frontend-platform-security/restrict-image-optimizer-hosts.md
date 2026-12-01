# Remove the wildcard host from the Next image optimizer

| Field | Value |
|---|---|
| ID | REC-04-SECURITY-1 |
| Type | security |
| Priority | P0 — before launch |
| Relates to | [04 Frontend platform](../../../real/04-frontend-platform/README.md) |
| Evidence | [frontend-next/next.config.ts](../../../../frontend-next/next.config.ts); [Research note 01 §7](../../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md) |
| Status | Proposed |

## Summary

`images.remotePatterns` ends with `{ protocol: "https", hostname: "**" }`, so the optimizer will fetch and transform images from any HTTPS host.

## Why it matters

Anyone can use the site as a free image proxy, run up optimizer cost and bandwidth, or make it fetch hostile content. It also weakens CSP-style controls on what the site loads.

## Recommended action

1. Replace `**` with the media hostname (`media.nodbusiness.com`) and the few OAuth avatar hosts actually needed; drop demo hosts (picsum, placehold) from production.
2. Better: serve user media through Cloudflare Images with a custom loader so the Next optimizer is not used for it.
3. Add a test that fails if a wildcard host returns.
