# Tag everything and commit to Savings Plans only after 60–90 days

| Field | Value |
|---|---|
| ID | REC-20-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P1 — within 90 days of launch |
| Relates to | [20 Infrastructure budget](../../../real/20-infrastructure-budget/README.md) |
| Evidence | [Research note 06 §5](../../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md) |
| Status | Proposed |

## Summary

Stay on-demand with autoscaling through the spike, then cover 60–70% of the steady baseline with Compute Savings Plans and RDS Reserved Instances.

## Why it matters

Committing before usage is known locks in the wrong shape; untagged spend cannot be attributed to services.

## Recommended action

1. Tag by service and environment from day one; enforce with SCP or tag policies.
2. Use Cost Explorer and Budgets first; add a multi-vendor tool only when needed.
3. Use Spot for CI and batch only.
