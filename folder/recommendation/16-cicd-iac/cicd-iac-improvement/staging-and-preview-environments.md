# Create staging and preview environments that mirror production

| Field | Value |
|---|---|
| ID | REC-16-IMPROVEMENT-2 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [16 CI/CD and IaC](../../../real/16-cicd-iac/README.md) |
| Evidence | [docs/PRODUCTION_READINESS_SCORECARD.md](../../../../docs/PRODUCTION_READINESS_SCORECARD.md); [Research note 01 §6](../../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md) |
| Status | Proposed |

## Summary

No staging environment exists (scorecard operator item).

## Why it matters

Migrations, load tests, restore drills and pen tests all need a production-like target that is not production.

## Recommended action

1. Build staging from the same Terraform modules in the non-prod account, with a production-size anonymised dataset.
2. Use Vercel (or equivalent) previews per pull request against a shared preview API.
