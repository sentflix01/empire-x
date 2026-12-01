# Put a waiting room in front of sign-up

| Field | Value |
|---|---|
| ID | REC-18-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [18 Capacity and launch plan](../../../real/18-capacity-launch-plan/README.md) |
| Evidence | [Cloudflare Waiting Room plans](https://developers.cloudflare.com/waiting-room/plans); [Queue-it pricing](https://queue-it.com/pricing/); [Research note 06 §4](../../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md) |
| Status | Proposed |

## Summary

Design capacity is 250 sign-ups/s sustained and 500/s burst; above that, users wait at the edge. Path-level queueing reportedly needs Cloudflare Enterprise (competitor source).

## Why it matters

Admission control protects the database and OTP providers; a fair queue is better than errors for everyone.

## Recommended action

1. Configure the room on sign-up and OTP paths at the load-tested safe rate.
2. Brand the queue page in English and Amharic with expected wait time.
3. Runner-up: Queue-it for event-grade control.
