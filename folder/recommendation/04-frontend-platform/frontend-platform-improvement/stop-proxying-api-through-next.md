# Call api.nodbusiness.com directly instead of rewriting /api through Next.js

| Field | Value |
|---|---|
| ID | REC-04-IMPROVEMENT-2 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [04 Frontend platform](../../../real/04-frontend-platform/README.md) |
| Evidence | [frontend-next/next.config.ts](../../../../frontend-next/next.config.ts); [frontend-next/lib/clientIpForwarding.ts](../../../../frontend-next/lib/clientIpForwarding.ts); [backend/lib/trustedClientIp.ts](../../../../backend/lib/trustedClientIp.ts); [backend/routes/auth.ts](../../../../backend/routes/auth.ts) |
| Status | Proposed |

## Summary

`next.config.ts` rewrites `/api/:path*` to the backend, so every API call transits the frontend host, which also signs client-IP headers for the backend.

## Why it matters

The frontend host then carries the full API volume, adding a hop, bandwidth and per-invocation cost. With the API on `api.nodbusiness.com` the browser is same-site with `nodbusiness.com`, which removes the cross-site cookie reason for the rewrite.

## Recommended action

1. Route browsers to `api.nodbusiness.com` via Cloudflare → ALB; set CORS to the exact web origin with credentials.
2. Scope the refresh cookie to the registrable domain with SameSite=Lax and Secure; retest private-browsing refresh.
3. Replace the signed client-IP header with Cloudflare's client-IP header and update `trust proxy` hop counts (see 13).
4. Remove the rewrite only after both paths are proven in staging.
