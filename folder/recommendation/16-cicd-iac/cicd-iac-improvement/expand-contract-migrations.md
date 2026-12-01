# Adopt expand/contract migrations (pgroll) for zero-downtime schema changes

| Field | Value |
|---|---|
| ID | REC-16-IMPROVEMENT-4 |
| Type | improvement |
| Priority | P1 — within 90 days of launch |
| Relates to | [16 CI/CD and IaC](../../../real/16-cicd-iac/README.md) |
| Evidence | [backend/db/migrate-all.js](../../../../backend/db/migrate-all.js); [pgroll](https://github.com/xataio/pgroll); [Research note 06 §2](../../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md) |
| Status | Proposed |

## Summary

92 numbered JS migrations run once each under an advisory lock. Nothing prevents a release from dropping or renaming a column the running code still uses.

## Why it matters

With rolling and canary deploys, old and new code run together; destructive migrations then cause errors mid-deploy.

## Recommended action

1. Rule: never drop or rename in the same release as the code change.
2. Pilot pgroll for new migrations; validate with `npm run test:db`.
