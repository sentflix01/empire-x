# Measure latency from Ethiopian networks before choosing the primary region

| Field | Value |
|---|---|
| ID | REC-03-CAUTION-1 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [03 Cloud and regions](../../../real/03-cloud-and-regions/README.md) |
| Evidence | [Research note 02 Q2](../../../../note/2026-12-01-production-infrastructure-research/02-topology-cloud-compute.md); [Research note 05 network reality](../../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md); [Cloudflare: African traffic via Europe](https://blog.cloudflare.com/african-traffic-growth-and-predictions-for-the-future/) |
| Status | Proposed |

## Summary

No measured Addis Ababa latency to Frankfurt, Paris, Milan or Cape Town was found. Ethiopian traffic exits via Djibouti, which peers in Marseille and Paris, so an EU region may beat Cape Town.

## Why it matters

The primary region fixes database latency for every user, the DR pair and the residency story. Choosing by map instead of measurement could add 100+ ms to every request for the core market.

## Recommended action

1. Run RIPE Atlas or a RUM test page from Ethio Telecom and Safaricom Ethiopia ASNs, plus Nairobi and Lagos, against eu-central-1, eu-west-3, eu-south-1 and af-south-1.
2. Measure p50/p95 RTT and TLS handshake over at least a week, at peak hours.
3. Check af-south-1 for missing services and its 10–30% price uplift on the AWS Regional Services List before deciding.
4. Record the choice as an ADR.
