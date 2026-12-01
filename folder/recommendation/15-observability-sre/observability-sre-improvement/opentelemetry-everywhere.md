# Instrument every service with OpenTelemetry before launch

| Field | Value |
|---|---|
| ID | REC-15-IMPROVEMENT-2 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [15 Observability and SRE](../../../real/15-observability-sre/README.md) |
| Evidence | [Research note 06 §1](../../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md); [Datadog list prices](https://www.datadoghq.com/pricing/list/) |
| Status | Proposed |

> Prices are 2026 list or indicative figures from secondary sources: verify before budget approval; enterprise items need a quote.

## Summary

There is no metric store yet; the SLO doc defers measurement. The blueprint uses OTel into Datadog plus Sentry.

## Why it matters

Without traces across web → api → DB/Valkey → worker, launch incidents cannot be diagnosed quickly. OTel keeps the backend swappable (Grafana Cloud is the runner-up).

## Recommended action

1. Add OTel SDKs to web, api, realtime and worker with trace propagation through queues.
2. Index only 10–20% of logs and sample RUM: log indexing and RUM are the swing costs (~$10–11k/month modelled at 1M DAU).
