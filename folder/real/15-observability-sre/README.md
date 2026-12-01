# Measure from Addis before promising 99.95%

**Decision:** every nodbusiness.com service is instrumented with **OpenTelemetry**. Telemetry goes to **Datadog** for APM, logs, infrastructure, RUM and synthetics, and to **Sentry** for errors and frontend replay. **incident.io** runs on-call, incident response and the public status page. The launch SLOs are **99.95% monthly API availability** and **p95 read latency under 300 ms in-region**, with multi-window burn-rate paging. Real-user monitoring segments Core Web Vitals by country and carrier ASN, because Ethiopian users on Ethio Telecom and Safaricom Ethiopia are the audience the platform most needs to serve well and the one it measures least. The quality argument is coverage. Today the backend reports to Sentry, but the frontend's Sentry silently does nothing because `@sentry/nextjs` is not installed ([frontend-next/lib/sentry.ts](../../../frontend-next/lib/sentry.ts), [frontend-next/package.json](../../../frontend-next/package.json); TD-011). [SLO.md](../../../docs/infrastructure/SLO.md) itself states that "there is no metric store yet". A million-user launch cannot be operated blind.

## Purpose

This section fixes the telemetry stack, the SLOs and alerting policy, the incident and on-call model, and the team that carries it.

## Decision: one open instrumentation layer, best-in-class backends

OpenTelemetry SDKs in `web`, `api`, `realtime` and `worker` emit traces, metrics and logs through an OTel Collector sidecar or agent. Datadog is therefore a swappable backend, not a code dependency. Research note 06 recommends exactly this, so that Datadog, Grafana and Honeycomb can be exchanged later without code changes ([research note 06](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md)). Datadog is the single pane at launch: one product covers infrastructure, APM, logs, RUM, session replay and synthetics, and it publishes list prices ([Datadog pricing list](https://www.datadoghq.com/pricing/list/), fetched 2026-12-01). Sentry stays for error grouping, release health and source-mapped frontend errors. incident.io is Slack-native and includes on-call at **$45/user/month on Pro** (vendor source) ([incident.io](https://incident.io/blog/incident-io-pricing-roi-vs-pagerduty-vs-opsgenie)). Its status page runs on infrastructure separate from the app, which is the key quality criterion for a status page.

## Why: the SLO is only as honest as the telemetry

The canonical targets are stricter than the old 99.9% / p95 < 500 ms in [SLO.md](../../../docs/infrastructure/SLO.md), and the business needs that rigour. A 99.95% monthly target allows about **21.6 minutes** of downtime a month. A 99.9% target allows 43.2 minutes. Proving either requires load-balancer-side measurement, which does not exist today. The demo's "monitoring" is an UptimeRobot ping and a cron-job keep-alive ([CURRENT_STATE.md](../../../docs/infrastructure/CURRENT_STATE.md)). RUM segmented by ASN shows the real user experience where it matters most. Ethiopian connectivity reality: a 149 ms median latency on consumer speed tests ([SpeedOf.me](https://speedof.me/internet-speed/ethiopia)), a ~9 Mbps fixed median ([DataReportal](https://datareportal.com/reports/digital-2025-ethiopia)), and a measured mobile LCP of 3.2–4.0 s against a 2.5 s target ([international audit](../../../note/2026-11-05-international-audit/REPORT.md)).

## Alternatives considered

**Grafana Cloud (LGTM) + Sentry** is the runner-up. It is OpenTelemetry-native and cheaper per GB: logs are billed at $0.05 process + $0.40 write + $0.10 retain per GB, and metrics from $6.50 per 1k series ([Last9](https://last9.io/blog/grafana-cloud-pricing/)). At 1M DAU it would cost about $3.5–4.5k/month before frontend observability, against about $10k on Datadog. The catch is the jump from a $19/month Pro plan to a **$25k/yr Enterprise commit**, with nothing in between, and retention terms that sources disagree on ([research note 06](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md)). Because instrumentation is OTel, switching later is a configuration change. **New Relic** has a generous free tier, but its per-user prices conflict ($349 vs $549/user/month) ([SigNoz](https://signoz.io/guides/new-relic-pricing/); [Vendr](https://www.vendr.com/marketplace/new-relic)). **PagerDuty** is the most mature pager, but its pricing is opaque and sources conflict. **Self-hosted LGTM** was rejected before launch because its real cost is SRE time.

## Configuration baseline

| Area | Setting |
|---|---|
| SLOs (launch) | API availability 99.95%/month; p95 API read < 300 ms and write < 800 ms at the ALB in-region; checkout/order success 99.9%; sign-up availability 99.5% during the launch window (waiting room absorbs overload); chat delivery p95 < 1 s; LCP p75 ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 ([web.dev](https://web.dev/articles/vitals)) per market |
| Alerting | Page on multi-window burn rate (e.g. 14.4× over 1 h and 6× over 6 h, the SRE Workbook pattern; not re-verified); ticket on slow burn; freeze feature releases when 50% of the monthly budget is burned |
| Tracing | OTel W3C trace context propagated Cloudflare → `web` → `api` → Temporal/BullMQ → providers; head sampling 10% plus tail-keep for errors and payments |
| Logs | Pino JSON → OTel Collector → Datadog; ingest 100%, index 10–20% (errors, payments, auth and audit logs at 100%); PII scrubbing at the collector; 15-day index, archive to S3/R2 for 1 year |
| RUM | Datadog RUM "Measure" on 100% of sessions, replay on 1%; `web-vitals` attribution; dimensions: country, ASN (Ethio Telecom AS24757 and Safaricom Ethiopia; verify on PeeringDB), device class, Save-Data |
| Synthetics | 10 critical journeys (landing, sign-up, OTP send, login, feed, product, checkout start, chat connect, merchant dashboard, webhook echo) every minute from 3 locations including Johannesburg and Europe; one probe path via an Ethiopian vantage point if available |
| Errors | `@sentry/nextjs` installed and wired; source maps uploaded per release; backend `@sentry/node` kept; Sentry releases tied to deploy SHAs |
| Dashboards | Golden signals per service; sign-up funnel per second; DB writes/s and replica lag; Valkey memory/evictions (cache) and zero evictions (queue); socket count per task; OTP delivery rate per carrier; cost per DAU |
| On-call | incident.io schedules: one primary rotation from product engineers, secondary from platform/SRE; follow-the-sun Ethiopia (UTC+3) + US; ≤2 pageable events per 12-hour shift target ([SRE book ch. 11](https://sre.google/sre-book/being-on-call/)) |
| Incidents | Severity levels and runbooks from [docs/operations](../../../docs/operations/SEVERITY_LEVELS.md) migrated into incident.io; postmortems with the existing [template](../../../docs/operations/POSTMORTEM_TEMPLATE.md); status page on incident.io (separate infrastructure) |

## What changes from the current empire-x app

TD-011 closes: `@sentry/nextjs` is added so the dynamic import in [frontend-next/lib/sentry.ts](../../../frontend-next/lib/sentry.ts) stops no-oping. OTel SDKs replace ad-hoc timing, and the app-side `error_events` and `telemetry_events` tables ([backend/lib/errorCollector.ts](../../../backend/lib/errorCollector.ts), [backend/lib/telemetry.ts](../../../backend/lib/telemetry.ts)) are retired or reduced to product events with retention limits. Telegram paging ([backend/lib/alerts.ts](../../../backend/lib/alerts.ts)), which TD-027 says "cannot be connected", is replaced by incident.io. The self-ping and `SELECT 1` keep-alive timers in [backend/index.ts](../../../backend/index.ts) are removed: on ECS, health comes from ALB target health and synthetics. [SLO.md](../../../docs/infrastructure/SLO.md), [MONITORING.md](../../../docs/operations/MONITORING.md) and [ON_CALL.md](../../../docs/operations/ON_CALL.md) are rewritten to these targets.

## Team: a follow-the-sun platform crew

A full 24/7 two-person rotation needs **8 engineers at one site, or 6 per site across two** ([SRE book ch. 11](https://sre.google/sre-book/being-on-call/)). In practice some Google teams treated 7 per site as the minimum ([USENIX](https://usenix.org/node/285214)). That is unrealistic at launch. The plan is **2–3 dedicated platform/SRE engineers** split between Ethiopia and the US, backing a primary rotation of product engineers, and growing toward 6 per site as DAU passes 1M. The Ethiopia–US split gives a natural follow-the-sun handover. Launch week runs with doubled cover and a deploy freeze ([18-capacity-launch-plan](../18-capacity-launch-plan/README.md)).

## Open decisions and risks

The **99.95% availability SLO is a canonical target but still needs a product decision** on how it is reported to merchants (internal SLO vs contractual SLA). Datadog's two swing items are log indexing and RUM volume. Without exclusion filters, indexing 1.5B events alone would cost about $2,550/month ([research note 06](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md)). Sentry overage rates, Grafana retention and PagerDuty prices are unverified because sentry.io and grafana.com were blocked during research.

## Cost pointer

Datadog is $500 (A) to $10.2k (D) per month, Datadog Synthetics $200–650, Sentry $80–1.5k and incident.io $225–675. People costs (placeholders) are $30k–60.5k/month. See [20-infrastructure-budget](../20-infrastructure-budget/README.md).

## Sources

[Datadog list pricing](https://www.datadoghq.com/pricing/list/) (fetched 2026-12-01), [Sentry pricing docs](https://docs.sentry.io/pricing), [incident.io pricing blog](https://incident.io/blog/incident-io-pricing-roi-vs-pagerduty-vs-opsgenie) (vendor-authored), [Last9 on Grafana Cloud](https://last9.io/blog/grafana-cloud-pricing/) (secondary), [grafana.com/pricing](https://grafana.com/pricing/) (snippet), [SRE book ch. 11](https://sre.google/sre-book/being-on-call/), [SRE Workbook](https://sre.google/workbook/on-call/), [web.dev Web Vitals](https://web.dev/articles/vitals). Research notes [01](../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md), [05](../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md), [06](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md).
