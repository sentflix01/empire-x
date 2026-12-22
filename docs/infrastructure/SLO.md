# Service Level Objectives & Error Budgets

> Defines what "healthy" means for Nodbusiness, how we measure it, and what happens when we
> miss. Alert thresholds live in `operations/MONITORING.md`; severity response lives in
> `operations/SEVERITY_LEVELS.md`.
> **Status:** Proposed (owner to confirm), 2026-12-22: targets that fit the free plans, with a real
> source for each except S4. ~~DRAFT. Targets defined 2026-08-23; none is measured yet (§5). No owner or date
> is set for the measurement work.~~
> **Owner:** the product owner, until somebody is hired for operations (Proposed).
> Last updated: 2026-12-22 (audit NB-191)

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
| S1 | API availability | UptimeRobot on `/health`, every 5 minutes, over 28 days. Between checks: share of requests without a 5xx, `requests.success_rate` in `GET /api/metrics` |
| S2 | Latency | `requests.p95_ms` in `GET /api/metrics`: the time within which 95% of requests of the last hour were answered (health checks left out) |
| S3 | Plan payment success | Fraction of initiated subscription checkouts (Chapa ETB, Stripe USD) that activate the plan within 30 min, excluding user abandonment. `plan_payment_success` in `npm run metrics` (`backend/`). Customer order payments go directly to sellers and are not measured |
| S4 | Chat delivery | **Not measured.** Nothing records whether a live event arrived. The message itself is saved over HTTP, so S1 and S2 cover sending |
| S5 | Data durability | Last durable backup (`backup_age_hours` in `npm run metrics`) younger than 26 h + verified restores per `operations/BACKUPS.md`. The Supabase free plan has no PITR |

## 2. Objectives (rolling 28 days)

| SLI | SLO | Error budget (allowed bad fraction) | Earlier target (August 2026) |
|-----|-----|-------------------------------------|------|
| S1 availability | 99.5% | About 3 h 20 min in 28 days | ~~99.9%~~ |
| S2 latency | 95% of requests within 500 ms | 5% of requests | ~~99%~~ |
| S3 payment success | 95%, reviewed once there are 100 payments | 1 in 20 | ~~99.5%~~ |
| S4 chat delivery | No target until it can be measured | – | ~~99.9%~~ |
| S5 durability | A good backup within 26 hours, and a restore proven every quarter | Zero: every failure is an incident | ~~100% restore success~~ |

**Why the targets are lower.** 99.9% allows 40 minutes of downtime in 28 days. The free plans cannot promise that: the
backend runs as one instance, a free Render service sleeps after 15 minutes without traffic and takes up to a minute to
wake, and a check every 5 minutes cannot see a short outage at all. A target that is always missed teaches people to
ignore it. 99.5% and p95 under 500 ms are also the figures in [NORTH_STAR.md](../product/NORTH_STAR.md).

**What a higher target costs.** 99.9% needs a paid Render instance that does not sleep, ideally two of them, a paid
Supabase plan with point-in-time recovery, and checks every minute. Prices: `CAPACITY_PLANNING.md` and the providers'
pages. Nothing is bought; this is the owner's decision for the production clone.

**Not met today:** S5. The daily backup has been failing (see `operations/BACKUPS.md`), and no restore has been proven.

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

> **Not built.** This table needs a store of measurements over time (§5). What alerts today: UptimeRobot when the backend
> is down, Sentry on new errors, and the alert job in `operations/MONITORING.md` (error spikes, failed plan payments,
> late backups and jobs).

| Window | Condition | Severity |
|--------|-----------|----------|
| 1 h | >14× budget burn rate | SEV-2 page |
| 6 h | >6× burn rate | SEV-2 ticket + Telegram ping |
| 24 h | >3× burn rate | SEV-3 ticket |
| 7 d | Budget >50% consumed | Weekly review item |

## 5. Where the numbers come from

| What | Where | Limits |
|---|---|---|
| Uptime over 28 days | UptimeRobot dashboard (`operations/MONITORING.md` §2) | Checks every 5 minutes; shorter outages can be missed |
| Requests, 5xx, 429, success rate, p50, p95, p99 | `requests` in `GET /api/metrics`, as an admin (`backend/lib/requestStats.ts`) | Last hour, this instance only; reset by a restart. Percentiles are the upper edge of a time range (25, 50, 100, 200, 300, 500, 800, 1,500, 3,000, 10,000 ms); `null` means over 10 seconds or no requests |
| One request | Render logs: `status` and `responseTimeMs` on each line | Kept for a short time on the free plan |
| Plan payments, backup age | `npm run metrics` in `backend/` | – |

**Weekly, about 5 minutes:** read the four sources, write the numbers with the date into a dated note, and
compare them with §2.

**Still missing (not urgent before launch):** a store that keeps response times for 28 days. Free option: Grafana Cloud's
free tier; it needs an owner account and somewhere to send the numbers from. Until then S2 is a sample, not a 28-day figure.

~~The August list (Uptime Kuma, a Render log drain to Loki, a payment counter in the `orders.ts` webhook, one Grafana
board per SLI) was not carried out. The `orders.ts` payment webhook no longer exists: buyers pay sellers directly.~~

## 6. Review cadence

- **Weekly:** error-budget consumption vs plan in the metrics review (`product/NORTH_STAR.md`).
- **Quarterly:** revisit SLO targets against real traffic; adjust with an ADR if materially wrong.
