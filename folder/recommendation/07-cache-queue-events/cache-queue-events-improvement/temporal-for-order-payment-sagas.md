# Run order and payment sagas on Temporal Cloud

| Field | Value |
|---|---|
| ID | REC-07-IMPROVEMENT-2 |
| Type | improvement |
| Priority | P1 — within 90 days of launch |
| Relates to | [07 Cache, queue and events](../../../real/07-cache-queue-events/README.md) |
| Evidence | [Research note 03 §3](../../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md); [Temporal pricing](https://temporal.io/pricing) |
| Status | Proposed |

> Prices are 2026 list or indicative figures from secondary sources: verify before budget approval; enterprise items need a quote.

## Summary

Temporal gives durable timers, retries and compensation. The model estimates ~20 actions per order, about $875/month at 1M orders (tier breakpoints partly assumed).

## Why it matters

Order expiry, payment confirmation and refunds are now spread over timers, cron and webhooks. A durable workflow makes them auditable and restart-safe.

## Recommended action

1. Start with one workflow (direct-order expiry and payment confirmation) behind a flag.
2. Keep the Postgres order row as the source of truth.
3. Alternative option: Inngest, if the team prefers its model.
