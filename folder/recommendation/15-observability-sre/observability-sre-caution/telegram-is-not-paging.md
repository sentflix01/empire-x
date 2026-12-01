# Replace Telegram alerts with real on-call paging

| Field | Value |
|---|---|
| ID | REC-15-CAUTION-1 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [15 Observability and SRE](../../../real/15-observability-sre/README.md) |
| Evidence | [backend/lib/alerts.ts](../../../../backend/lib/alerts.ts); [TECHNICAL_DEBT.md (TD-027)](../../../../docs/operations/TECHNICAL_DEBT.md); [Research note 06 §1](../../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md) |
| Status | Proposed |

## Summary

Alerts go to a Telegram bot, and TD-027 says Telegram notifications cannot be connected. The blueprint uses incident.io for on-call, incidents and the status page.

## Why it matters

During a launch incident nobody gets woken up, and there is no escalation, acknowledgement or postmortem trail.

## Recommended action

1. Set up incident.io on-call with primary and secondary rotations across Ethiopia and US time zones.
2. Host the status page outside the app's infrastructure.
3. Plan 2–3 dedicated SRE/platform engineers; the SRE book's minimum for 24/7 is 6 per site across two sites.
