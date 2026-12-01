# New idea: detect regional internet shutdowns from traffic and RUM

| Field | Value |
|---|---|
| ID | REC-15-NEW-IDEA-1 |
| Type | new-idea |
| Priority | P2 — later |
| Relates to | [15 Observability and SRE](../../../real/15-observability-sre/README.md) |
| Evidence | [Research note 05 shutdowns](../../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md) |
| Status | Proposed |

## Summary

A sudden traffic drop from one ASN or region often means a shutdown or cable cut, not an app failure.

## Why it matters

Telling the two apart avoids false pages and lets support post accurate status messages for affected users.

## Recommended action

1. Build a per-ASN/region traffic baseline and alert on drops separately from error-rate alerts.
2. Cross-check against public outage trackers before paging.
