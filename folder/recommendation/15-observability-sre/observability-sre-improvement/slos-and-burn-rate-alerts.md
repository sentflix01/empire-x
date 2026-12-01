# Adopt the new SLOs and page on error-budget burn

| Field | Value |
|---|---|
| ID | REC-15-IMPROVEMENT-3 |
| Type | improvement |
| Priority | P1 — within 90 days of launch |
| Relates to | [15 Observability and SRE](../../../real/15-observability-sre/README.md) |
| Evidence | [docs/infrastructure/SLO.md](../../../../docs/infrastructure/SLO.md); [Research note 06 §1](../../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md); [Google SRE book: on-call](https://sre.google/sre-book/being-on-call/) |
| Status | Proposed |

## Summary

Current SLOs are 99.9% and p95 < 500 ms with no measurement. The blueprint sets 99.95% API availability and p95 read < 300 ms in region.

## Why it matters

SLOs with alerts turn launch-day judgement calls into rules: freeze features when the budget burns.

## Recommended action

1. Define SLIs at the load balancer and for chat delivery.
2. Page on multi-window burn rate; freeze releases at 50% budget burn.
3. Update SLO.md.
