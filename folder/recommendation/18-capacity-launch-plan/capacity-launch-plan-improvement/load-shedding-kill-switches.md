# Prepare kill switches and a change freeze for launch week

| Field | Value |
|---|---|
| ID | REC-18-IMPROVEMENT-3 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [18 Capacity and launch plan](../../../real/18-capacity-launch-plan/README.md) |
| Evidence | [Research note 06 §4](../../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md) |
| Status | Proposed |

## Summary

Non-critical features (AI assistant, recommendations, digests, trending) should be switchable off under load.

## Why it matters

Shedding optional work keeps sign-up, browse and checkout alive when capacity runs short.

## Recommended action

1. Add server-side flags for each optional feature and rehearse flipping them.
2. Freeze feature deploys during launch week; allow only fixes through canary.
