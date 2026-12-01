# New idea: a data-saver mode for prepaid mobile users

| Field | Value |
|---|---|
| ID | REC-04-NEW-IDEA-1 |
| Type | new-idea |
| Priority | P1 — within 90 days of launch |
| Relates to | [04 Frontend platform](../../../real/04-frontend-platform/README.md) |
| Evidence | [Research note 05 low-bandwidth](../../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md) |
| Status | Proposed |

## Summary

Honour `Save-Data` and `navigator.connection.saveData`, plus a user toggle, to serve low-quality image placeholders, disable autoplay video and use smaller page sizes.

## Why it matters

Data is paid per MB on prepaid plans in most target markets. Visible thrift is a product feature, not only an optimization.

## Recommended action

1. Prototype on feed, product list and showroom pages.
2. Measure bytes per session and retention for opted-in users through RUM.
