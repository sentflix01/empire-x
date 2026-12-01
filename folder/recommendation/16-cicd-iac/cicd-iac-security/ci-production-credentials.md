# Remove long-lived production database credentials from CI

| Field | Value |
|---|---|
| ID | REC-16-SECURITY-1 |
| Type | security |
| Priority | P0 — before launch |
| Relates to | [16 CI/CD and IaC](../../../real/16-cicd-iac/README.md) |
| Evidence | [.github/workflows/deploy.yml](../../../../.github/workflows/deploy.yml) |
| Status | Proposed |

## Summary

The deploy workflow runs migrations against the Real and Demo databases using a stored database URL secret.

## Why it matters

A compromised workflow or action gets direct write access to production data.

## Recommended action

1. Use GitHub OIDC to assume a short-lived AWS role; run migrations as a one-off ECS task inside the VPC.
2. Require environment protection rules and reviews for production deploys.
3. Pin all actions to commit SHAs.
