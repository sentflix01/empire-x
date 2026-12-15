# Service Level Objectives & Error Budgets

> Defines what "healthy" means for Nodbusiness, how we measure it, and what happens when we
> miss. Alert thresholds live in `operations/MONITORING.md`; severity response lives in
> `operations/SEVERITY_LEVELS.md`.
> **Status:** DRAFT. Targets defined 2026-08-23; none is measured yet (§5). No owner or date
> is set for the measurement work: **owner action** — name an owner and a target date.
> Last updated: 2026-12-05

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| SLI | Service Level Indicator — the measured quantity |
| SLO | Service Level Objective — the target for an SLI over a window |
| SLA | Service Level Agreement — external promise (stricter than SLOs) |
| GMV | Gross Merchandise Value |

---

## 1. Primary SLIs

| # | SLI | How measured |
|---|-----|--------------|
| S1 | API availability | Fraction of requests to `/api/*` returning non-5xx, excluding client-caused 4xx |
| S2 | Latency | Fraction of `GET /api/*` requests served in <500 ms (p95 <500 ms is the CEO dashboard bar; the SLI tracks the fraction) |
| S3 | Plan payment success | Fraction of initiated subscription checkouts (Chapa ETB, Stripe USD) that activate the plan within 30 min, excluding user abandonment. Customer order payments go directly to sellers and are not measured |
| S4 | Chat delivery | Fraction of Socket.IO messages persisted <1 s and emitted to recipient rooms |
| S5 | Data durability | Last durable backup (`app_settings.last_database_backup`) younger than 26 h + verified restores per `operations/BACKUPS.md`. The Supabase free plan has no PITR |

## 2. Objectives (rolling 28 days)

| SLI | SLO | Error budget (allowed bad fraction) |
|-----|-----|-------------------------------------|
| S1 availability | 99.9% | 43 min of downtime/month |
| S2 latency (<500 ms) | 99% | ~7 h of slow requests/month |
| S3 payment success | 99.5% | ~0.5% of checkout attempts |
| S4 chat delivery | 99.9% | 43 min equivalent/month |
| S5 durability | 100% restore success | Zero budget — every failure is an incident |

External SLAs (support plans, seller agreement promises) must be set **looser** than these
internal SLOs.

## 3. Error-budget policy

When a 28-day error budget is exhausted (>100% burned):

1. Feature rollouts for that subsystem freeze (flags stay at current %).
2. The team works down reliability debt from `operations/TECHNICAL_DEBT.md` until the budget
   recovers below 50%.
3. SEV-1/SEV-2 incidents automatically consume budget via their downtime contribution.
4. Exceptions require the CEO's explicit sign-off recorded in the incident channel.

## 4. Burn-rate alerts (target configuration)

| Window | Condition | Severity |
|--------|-----------|----------|
| 1 h | >14× budget burn rate | SEV-2 page |
| 6 h | >6× burn rate | SEV-2 ticket + Telegram ping |
| 24 h | >3× burn rate | SEV-3 ticket |
| 7 d | Budget >50% consumed | Weekly review item |

## 5. Measurement wiring (to implement)

Current state: Sentry captures errors when DSN is configured; Pino logs are visible in Render's
log viewer; there is no metric store yet. To make these SLOs real:

1. **Uptime monitoring:** Uptime Kuma (or Better Uptime free tier) checks `/health` every
   60 seconds. Add a second monitor from an external location (BetterStack free
   tier, or a Cloudflare Worker cron) for true external availability measurement.
2. **Log drain:** Render log drain → Loki/Grafana Cloud free tier (10K series, 50 GB logs) for
   persistent log storage and query capability beyond Render's ephemeral container logs.
3. **Payment success counter:** emit a structured Pino log line (`event=payment_result`) from
   `orders.ts` webhook + Chapa verify; compute S3 from the log store.
4. **Latency:** `x-response-time` middleware already logs per-request timing; aggregate
   percentiles in Grafana Cloud or Sentry performance monitoring.
5. **Budget dashboard:** one Grafana board per SLI with burn-rate panels wired to §4 alerts.
   Start with the Sentry dashboard for error rate and Uptime Kuma for availability.

## 6. Review cadence

- **Weekly:** error-budget consumption vs plan in the metrics review (`product/NORTH_STAR.md`).
- **Quarterly:** revisit SLO targets against real traffic; adjust with an ADR if materially wrong.
