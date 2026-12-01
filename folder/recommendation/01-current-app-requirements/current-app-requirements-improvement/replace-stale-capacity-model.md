# Replace, do not extend, the documented capacity and cost model

| Field | Value |
|---|---|
| ID | REC-01-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P1 — within 90 days of launch |
| Relates to | [01 Current app requirements](../../../real/01-current-app-requirements/README.md) |
| Evidence | [docs/infrastructure/CAPACITY_PLANNING.md](../../../../docs/infrastructure/CAPACITY_PLANNING.md); [docs/infrastructure/SCALING_PLAN.md](../../../../docs/infrastructure/SCALING_PLAN.md); [Research note 01 §6](../../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md) |
| Status | Proposed |

## Summary

Existing docs model 0.5–25 requests/s up to 50k MAU and a $0–$500/month path through Oracle, Hetzner and Render. The launch target is ~3.5k requests/s at 1M DAU.

## Why it matters

The old numbers are several orders of magnitude too low and mix three superseded hosting plans. Anyone reading them will under-provision.

## Recommended action

1. Add a superseded banner to the old capacity, scaling and cost docs pointing at `real/18` and `real/20`.
2. Keep one capacity model, refreshed from load-test and production data after launch.
