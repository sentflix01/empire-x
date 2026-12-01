# Run a k6 load-test campaign against staging: these numbers are models, not measurements

| Field | Value |
|---|---|
| ID | REC-18-IMPROVEMENT-2 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [18 Capacity and launch plan](../../../real/18-capacity-launch-plan/README.md) |
| Evidence | [Grafana k6 VUH docs](https://grafana.com/docs/grafana-cloud/k6/get-started/vu-hours); [Research note 06 §4](../../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md); [Audit F-050](../../../../note/2026-11-05-international-audit/findings/F-050.json) |
| Status | Proposed |

> Prices are 2026 list or indicative figures from secondary sources: verify before budget approval; enterprise items need a quote.

## Summary

All capacity figures (2.5k DB writes/s, 3.5k RPS, 50k sockets) are estimates. The only load test ran locally on a tiny dataset.

## Why it matters

Sizing, autoscaling thresholds and the waiting-room rate all depend on real measurements.

## Recommended action

1. Script sign-up, feed, search, checkout and chat flows; test to 7k RPS and 100k sockets.
2. Include spike, soak and failover tests; budget about $3–5k for 3–5 full runs.
3. Feed results back into `real/18` and `real/20`.
