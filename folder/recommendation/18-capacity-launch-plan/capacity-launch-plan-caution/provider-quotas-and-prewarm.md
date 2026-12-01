# Raise every provider quota weeks before launch

| Field | Value |
|---|---|
| ID | REC-18-CAUTION-1 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [18 Capacity and launch plan](../../../real/18-capacity-launch-plan/README.md) |
| Evidence | [Research note 02 Q4](../../../../note/2026-12-01-production-infrastructure-research/02-topology-cloud-compute.md); [Research note 06 §4](../../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md) |
| Status | Proposed |

## Summary

Fargate vCPU quotas, SES sending rates, SMS/WhatsApp throughput, Cognito limits, payment-provider rate limits and Aurora capacity all cap the launch.

## Why it matters

Quota increases take days to weeks, and a 250 sign-ups/s spike needs about 250 OTP or email sends per second.

## Recommended action

1. List every quota on the sign-up and checkout paths and request increases 4–6 weeks ahead.
2. Pre-scale ECS minimum tasks and the Aurora floor on launch day; ask AWS about load-balancer pre-warming.
3. Warm up SES sending reputation gradually.
