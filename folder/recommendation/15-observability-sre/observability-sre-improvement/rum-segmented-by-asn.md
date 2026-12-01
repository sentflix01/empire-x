# Collect Core Web Vitals segmented by country and mobile network

| Field | Value |
|---|---|
| ID | REC-15-IMPROVEMENT-4 |
| Type | improvement |
| Priority | P1 — within 90 days of launch |
| Relates to | [15 Observability and SRE](../../../real/15-observability-sre/README.md) |
| Evidence | [Research note 05 low-bandwidth](../../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md); [web.dev: Web Vitals](https://web.dev/articles/vitals) |
| Status | Proposed |

## Summary

No field data exists. Lab LCP is 3.2–4.0 s on mobile.

## Why it matters

Averages hide the Ethiopian experience; Ethio Telecom and Safaricom Ethiopia users may differ sharply.

## Recommended action

1. Send `web-vitals` data with country and ASN (verify AS numbers on PeeringDB).
2. Alert when p75 LCP for Ethiopia exceeds 2.5 s.
