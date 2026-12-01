# Define all infrastructure in Terraform/OpenTofu and deploy with canaries

| Field | Value |
|---|---|
| ID | REC-16-IMPROVEMENT-3 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [16 CI/CD and IaC](../../../real/16-cicd-iac/README.md) |
| Evidence | [Research note 06 §2](../../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md); [Research note 00 row 16](../../../../note/2026-12-01-production-infrastructure-research/00-canonical-decisions.md) |
| Status | Proposed |

## Summary

Today deploys are a Render hook plus a Vercel CLI deploy, with no infrastructure-as-code for the target platform.

## Why it matters

Click-ops environments drift, cannot be rebuilt in the DR region, and cannot pass SOC 2 change-management evidence.

## Recommended action

1. Write landing zone, network, ECS, Aurora, Valkey, Cloudflare and DNS in Terraform from the start.
2. Use ECS blue/green or canary with automatic rollback on SLO alarms.
3. Gate risky features with flags (LaunchDarkly; Unleash self-hosted is the cheaper option).
