# Operations, SRE, CI/CD, DR, Launch Readiness and Budget Modelling (Nodbusiness, as of 2026-12-01)

Research note, not authoritative until adopted (see `project-brain/README.md`). Scope: ops tooling winner/runner-up, launch capacity model, cost model inputs.

**Method and source-quality caveat (read first):** This session's network allowlist blocked direct fetches of `grafana.com`, `sentry.io` and `developers.cloudflare.com` (DNS resolution refused). Datadog's list-price page was fetched directly. All other figures come from search-result snippets of official pages or from third-party / vendor-authored comparison posts; each is labelled. Many comparison posts are written by a competing vendor (incident.io, Statsig, Unleash), so treat them as biased. Re-verify every price on the vendor page before the budget is signed off. Arithmetic marked "Inference" is my own worked example from the cited unit rates, not a published figure.

---

## 1. Observability, error tracking/RUM, incident management, status page, SLOs

### Takeaway
On quality, **Datadog** is the strongest single-pane winner (infra + APM + logs + RUM + replay + incident in one product, published list prices), with **Grafana Cloud (LGTM) + Sentry** as the runner-up stack. That stack is OpenTelemetry-native and cheaper per GB. Its catch is that a gap opens between $19/mo Pro and a $25k/yr Enterprise commit. **Sentry** should be in the stack either way for error tracking and replay. For incident management, **incident.io** is the winner (Slack-native, on-call included, published price). **PagerDuty** is the runner-up (most mature paging; pricing is opaque).

### Cited Findings
**Datadog (list price page fetched 2026-12-01):**
- Infrastructure Pro $15/host/mo annual ($18 on-demand); Infrastructure Enterprise $23 ($27) — [Datadog pricing list](https://www.datadoghq.com/pricing/list/)
- APM $31/host/mo annual ($36 on-demand) — [Datadog pricing list](https://www.datadoghq.com/pricing/list/)
- Log ingestion $0.10/GB; log indexing (15-day retention) $1.70 per 1M indexed events annual ($2.55 on-demand) — [Datadog pricing list](https://www.datadoghq.com/pricing/list/)
- RUM "Measure" (full traffic) $0.15 per 1k sessions annual ($0.22); RUM "Investigate" (filtered) $3.00 per 1k ($4.50); Session Replay add-on $2.50 per 1k sessions ($3.60) — [Datadog pricing list](https://www.datadoghq.com/pricing/list/)
- Synthetic API tests $5 per 10k runs; browser tests $12 per 1k runs; Incident Management $30/seat/mo annual ($43.20) — [Datadog pricing list](https://www.datadoghq.com/pricing/list/)

**Grafana Cloud (official page not fetchable; snippets of grafana.com plus third-party posts):**
- Pro: $19/mo platform fee, then pay-as-you-go. Metrics from $6.50 per 1k active series, and Enterprise can go to about $3/1k. Logs are billed on three meters: $0.05/GB process, $0.40/GB write, $0.10/GB retain. Traces use the same three-meter model. Enterprise starts at a $25,000/yr commit, with nothing between Pro and Enterprise — [grafana.com/pricing (search snippet)](https://grafana.com/pricing/); [Last9 Grafana Cloud pricing 2026](https://last9.io/blog/grafana-cloud-pricing/); [CloudZero](https://www.cloudzero.com/blog/grafana-cloud-pricing/)
- Retention conflict: the official snippet says Pro includes 14 days for metrics, logs, traces and profiles. Last9 says 13 months for metrics and 30 days for logs and traces. This is unresolved — [grafana.com/pricing](https://grafana.com/pricing/) vs [Last9](https://last9.io/blog/grafana-cloud-pricing/)

**New Relic:**
- Free tier: 100 GB/mo ingest and 1 full-platform user. Beyond that, "Original data" is $0.40/GB and "Data Plus" $0.60/GB, with +$0.05/GB for the EU data centre — [New Relic pricing](https://newrelic.com/info/pricing)
- Full-platform user prices conflict. A third-party guide lists Pro at $349/user/mo annual. Vendr lists $549/user/mo list — [SigNoz guide](https://signoz.io/guides/new-relic-pricing/); [Vendr](https://www.vendr.com/marketplace/new-relic)

**Sentry (official page not fetchable):**
- Paid plans include 50k errors, 5 GB logs, 5M spans, 50 replays and 1 uptime monitor. Team is about $26/mo and Business about $80/mo annual (about $29/$89 monthly), per third-party trackers. Overages are per unit, and Business pays more per error and span than Team — [Sentry docs pricing](https://docs.sentry.io/pricing); [budgetforge.dev](https://www.budgetforge.dev/tools/sentry-pricing-2026); [CubeAPM review](https://cubeapm.com/blog/sentry-pricing-review/); [usagepricing.com](https://usagepricing.com/blueprint/sentry)
- Sentry changed plan structure on 2025-08-27 — [Sentry help: How is my plan changing](https://sentry.zendesk.com/hc/en-us/articles/40116900282011-How-is-my-plan-changing-August-27-2025)

**Incident management / on-call:**
- incident.io Pro is $45/user/mo all-in ($25 base + $20 on-call). Team is $25/user/mo with on-call ($15 base), and the on-call add-on drops to $10 on annual billing. Source is vendor-authored — [incident.io pricing/ROI blog](https://incident.io/blog/incident-io-pricing-roi-vs-pagerduty-vs-opsgenie); [incident.io 50-engineer guide](https://incident.io/blog/incident-response-software-cost-50-engineers)
- PagerDuty per-seat prices conflict. incident.io says Business is $41/user/mo plus add-ons. A third-party guide says the entry tier is $21/user/mo. A sales quote is needed — [incident.io PagerDuty breakdown](https://incident.io/blog/pagerduty-pricing-breakdown-2026); [Tech Insider comparison](https://tech-insider.org/pagerduty-vs-opsgenie-vs-incident-io-2026/); [Better Stack comparison](https://betterstack.com/community/comparisons/pagerduty-vs-incident-io/)
- Grafana Cloud also sells IRM/OnCall as part of the platform. Per-user price not retrieved — [grafana.com/pricing?pg=irm](https://grafana.com/pricing/?pg=irm)

**SLOs / error budgets / on-call load:**
- The Google SRE book caps on-call load at no more than two events per 12-hour shift — [SRE book ch.11 Being On-Call](https://sre.google/sre-book/being-on-call/)
- The SRE Workbook gives an SLO/error-budget implementation method — [SRE Workbook](https://sre.google/workbook/on-call/) (chapter index; SLO chapter not fetched)

### Inferences
- **Worked Datadog bill at about 1M DAU (illustrative assumptions, annual rates):**
  - 40 hosts × (Infra Pro $15 + APM $31) = $1,840
  - 3 TB/mo logs ingested = $300
  - 1.5B indexed log events × $1.70/M = $2,550, so index only about 10–20% of logs
  - RUM Measure on about 30M sessions/mo (1M DAU × 30 days × about 1 session/day) × $0.15/1k = $4,500
  - Session replay on 1% (300k) × $2.50/1k = $750
  - 10 incident seats × $30 = $300
  - Total about **$10–11k/mo**. Log indexing and RUM are the swing items, so sampling and exclusion filters matter more than host count.
- **The same workload on Grafana Cloud Pro:**
  - 3 TB logs at $0.55/GB all-in = about $1,650
  - 150k metric series × $6.50/1k = about $975
  - Traces at about 1 TB = about $550
  - Total about $3.5–4.5k/mo before frontend observability, plus Sentry for errors and replay (a few hundred to about $1–2k/mo depending on replay volume).
  - Above about $2k/mo, a Grafana Enterprise commit ($25k/yr) becomes the natural step.
- Recommendation: instrument with **OpenTelemetry SDKs** from day one, whichever backend wins, so the backend can be swapped (Datadog ↔ Grafana ↔ Honeycomb) without code changes.
- **Suggested launch SLOs:** these are a proposal and need a product decision.
  - Checkout/order API availability 99.9% monthly, which is a 43.2-minute error budget.
  - Browse/read API 99.9%.
  - Sign-up 99.5% during the launch window, with a waiting room absorbing overload.
  - p95 latency < 300 ms for API reads and < 800 ms for writes, measured at the load balancer.
  - Chat message delivery p95 < 1 s.
  - Freeze feature releases when 50% of the monthly budget is burned. Page on multi-window burn rate (for example 14.4× over 1 h and 6× over 6 h, the standard SRE Workbook pattern; not re-verified in this session).
- **Status page:** Better Stack, Atlassian Statuspage, or the status page bundled in incident.io. Hosting it on separate infrastructure from the app is the key quality criterion.

### Gaps
- Honeycomb, Rootly, Better Stack and Atlassian Statuspage 2026 prices were not retrieved, because the tool-call budget ran out and the hosts were not fetched.
- Grafana Frontend Observability (RUM) per-session price and IRM per-user price were not confirmed. grafana.com was blocked in this session and needs allowlisting to verify.
- Sentry's exact overage unit prices are unconfirmed (sentry.io blocked).
- Self-hosted OTel/LGTM total cost of ownership is not sourced. Its main cost is SRE time, so in-house hosting is not recommended pre-launch.

---

## 2. CI/CD, IaC, progressive delivery, feature flags, DB migrations

### Takeaway
The recommended stack:
- **CI/CD:** GitHub Actions with GitHub-hosted larger runners. Prices were cut by up to 39% on 2026-01-01. The planned $0.002/min self-hosted fee is postponed.
- **IaC:** Terraform/OpenTofu, with Pulumi as runner-up. No sourced 2026 comparison was gathered, so this choice rests on ecosystem maturity.
- **Flags:** LaunchDarkly is the quality winner, but it is expensive. Statsig or self-hosted Unleash are the runners-up.
- **Postgres schema changes:** **pgroll** for zero-downtime expand/contract, with Atlas as runner-up for schema-as-code and linting.

### Cited Findings
- GitHub cut hosted-runner prices by up to 39% on 2026-01-01. Standard Linux is $0.006/min, and that rate already includes the $0.002 platform charge — [GitHub resources: 2026 Actions pricing changes](https://resources.github.com/actions/2026-pricing-changes-for-github-actions/); [GitHub changelog 2025-12-16](https://github.blog/changelog/2025-12-16-coming-soon-simpler-pricing-and-a-better-experience-for-github-actions/)
- The $0.002/min charge for self-hosted runners was planned for 2026-03-01. GitHub has postponed it to "re-evaluate the approach", so it is not cancelled — [GitHub changelog](https://github.blog/changelog/2025-12-16-coming-soon-simpler-pricing-and-a-better-experience-for-github-actions/); [RunsOn blog](https://runs-on.com/blog/github-self-hosted-runner-fee-2026/)
- Linux larger runners are reported at $0.012/min (4-core) to $0.252/min (96-core) as of Nov 2026. This is a third-party figure — [dev.to larger runners pricing](https://dev.to/kalemi/github-actions-larger-runners-pricing-4ghg)
- LaunchDarkly: about $10–12 per service connection/mo plus $8.33–10 per 1k client-side MAU. The sources conflict, and both are competitor or aggregator sites. The Vendr 2026 median annual contract is about $63,960 — [Statsig comparison (competitor)](https://statsig.com/comparison/affordable-alternative-statsig); [StackScored](https://www.stackscored.com/pricing/feature-flags/compare/launchdarkly-vs-unleash/); [Tech Insider](https://tech-insider.org/launchdarkly-vs-unleash-vs-growthbook-2026)
- Statsig has a free tier, then from about $150/mo. Unleash's open-source core is free to self-host. Hosted Unleash is "$75/mo" or "$75/user/mo", depending on the source (conflict) — [StackScored feature flags](https://www.stackscored.com/pricing/feature-flags/); [CostBench Statsig vs Unleash](https://costbench.com/compare/statsig-vs-unleash/)
- pgroll is open-source and Postgres-only. It applies additive changes first, serves the old and new schema versions at once through versioned views, and then completes (drops the old version) or rolls back instantly — [pgroll GitHub](https://github.com/xataio/pgroll); [Xata: expand/contract with pgroll](https://xata.io/blog/pgroll-expand-contract); [PGConf EU 2024 talk](https://postgresql.eu/events/pgconfeu2024/schedule/session/5871-postgres-schema-migrations-using-the-expandcontract-pattern)
- Doing expand/contract by hand means adding the new element alongside the old one, backfilling, deploying the app, and then removing the old element. It is "tricky to do by hand" — [Xata zero-downtime migrations](https://xata.io/blog/zero-downtime-schema-migrations-postgresql)

### Inferences
- **CI cost:** for example, 20 engineers × 15 builds/day × 10 min on 4-core ($0.012) × 22 days ≈ $790/mo. CI is a minor budget line, and larger runners are worth it for build speed.
- **Containers vs Kubernetes:** on ECS/Fargate, use the native CodeDeploy blue/green or canary. Choose Kubernetes only if the team already has the skills, and then use Argo CD with Argo Rollouts for GitOps and canary. Kubernetes adds operational load for a small SRE team.
- **Frontend:** if it is on Vercel, use its built-in preview deployments and rolling releases (Vercel Flags, Edge Config) for frontend gating. Keep backend flag evaluation server-side, per AGENTS.md: business rules stay on the backend.
- **Migrations:** the existing repo migration convention should adopt an expand/contract rule (never drop or rename in the same release as the code change), whether or not pgroll is adopted. Validate with `npm run test:db`.

### Gaps
- No sourced 2026 comparison of Terraform/OpenTofu vs Pulumi vs CDK, or of Argo CD vs Flux, was collected.
- No independent pgroll-vs-Atlas comparison was found. Atlas docs not fetched.
- No official LaunchDarkly, Statsig or Unleash pricing pages were retrieved. Every figure above comes from competitors or aggregators.

---

## 3. Backup and disaster recovery

### Takeaway
For commerce, target **RPO ≤ 5 min and RTO ≤ 1 h** at launch:
- Multi-AZ Postgres
- Continuous PITR
- AWS Backup with cross-region copy, which gives hours-level cross-region RPO

Move to **Aurora Global Database** (cross-region RPO in seconds, RTO in minutes) once revenue justifies it, or if the DR region must be warm. Run game days before launch.

### Cited Findings
- Aurora Global Database replicates storage asynchronously. On an unplanned cross-region failover, RPO is typically non-zero, measured in seconds, and RTO is on the order of minutes. A managed planned switchover gives RPO 0 — [AWS Aurora docs: switchover/failover](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database-disaster-recovery.html); [AWS China blog](https://aws.amazon.com/cn/blogs/china/cross-region-disaster-recovery-using-amazon-aurora-global-database)
- An AWS Backup cross-region snapshot copy "can take hours" depending on region pair and data size, so it suits an RPO of 1 hour or more as a cost-effective DR — [AWS Database Blog: cost-effective DR for Aurora with AWS Backup](https://aws.amazon.com/blogs/database/cost-effective-disaster-recovery-for-amazon-aurora-databases-using-aws-backup); [AWS solutions library](https://aws-solutions-library-samples.github.io/ai-ml/disaster-recovery-using-amazon-aurora.html)
- Aurora Global Database is recommended when RPO must be under 1 minute. One example is a financial customer with an RTO of 5 min and RPO of 15 min for Aurora PostgreSQL cross-region, using Global Database and RDS Proxy — [AWS DB blog: financial customer HA/DR](https://aws.amazon.com/blogs/database/how-a-large-financial-aws-customer-implemented-ha-and-dr-for-amazon-aurora-postgresql-using-global-database-and-amazon-rds-proxy)
- AWS Prescriptive Guidance maps RTO/RPO requirements to database options — [AWS Prescriptive Guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/strategy-database-disaster-recovery/choosing-database.html)

### Inferences
- **Tiering:**
  - Tier 0 (orders, payments ledger, users): PITR, cross-region copies, and a quarterly restore drill.
  - Tier 1 (chat history, media metadata): daily snapshots and cross-region copy.
  - Media in S3: versioning plus Cross-Region Replication.
  - Redis: treat as a rebuildable cache or queue. Never make it the system of record for orders.
- An untested backup does not count. Measure actual RTO by restoring the production-size snapshot into a staging account before launch, and record it in `docs/operations/BACKUPS.md`.
- **Multi-region active-active is not recommended at launch.** Pilot-light or warm standby in a second region is enough for the stated RTO/RPO.
- Data residency (Ethiopia/EU) may constrain which DR region can be used. Flag this to the data/privacy research stream.

### Gaps
- AWS Backup restore-time figures and RDS PITR granularity were not re-verified this session.
- No sourced chaos-engineering tooling prices (AWS FIS, Gremlin) were collected.

---

## 4. Load testing and launch readiness (1M sign-up spike)

### Takeaway
Use **Grafana Cloud k6** as the winner: scripts in JavaScript/TypeScript, matching the team's stack. It costs $0.15 per virtual-user-hour, so a full-scale rehearsal costs tens to low hundreds of dollars. Locust and Gatling are the runners-up.

Put a **waiting room** in front of sign-up. Cloudflare Waiting Room is the winner if Cloudflare is already the CDN. Queue-it is the runner-up for event-grade control.

Model the spike with Little's Law and explicit peak factors, worked below. Engage AWS Infrastructure Event Management through Enterprise Support.

### Cited Findings
- Grafana Cloud k6 costs from $0.15 per VUH. The Pro $19/mo fee includes 500 VUH. VUH = (max VUs × test minutes) / 60. Enterprise has a $25k/yr minimum commit. A UK G-Cloud listing shows $1.80/VUH, likely a reseller price — [Grafana VUH docs](https://grafana.com/docs/grafana-cloud/k6/get-started/vu-hours); [Grafana k6 performance-testing pricing](https://grafana.com/docs/grafana-cloud/platform/pricing-and-usage/performance-testing/); [G-Cloud pricing doc](https://assets.applytosupply.digitalmarketplace.service.gov.uk/g-cloud-15/documents/584424/583754255634915-pricing-document-2026-01-29-1141.pdf)
- Cloudflare Waiting Room is reported at Pro $20/mo and Business $200/mo (third-party). On Business, a single waiting room protects the whole domain. Path-level queueing (for example `/signup` only) reportedly needs Enterprise. That claim comes from a competitor (CrowdHandler) — [TrustRadius](https://www.trustradius.com/compare-products/cloudflare-vs-queue-it-virtual-waiting-room); [CrowdHandler blog](https://www.crowdhandler.com/blog/crowdhandler-vs-cloudflare-waiting-room-which-virtual-queue-solution-is-right-for-you); [Cloudflare Waiting Room plans](https://developers.cloudflare.com/waiting-room/plans)
- Queue-it is quote-based. Standard includes 15k queued visitors/mo and 1M visitors/mo of 24/7 protection. "Essentials" costs from $1,499 per event (5k queued visitors) — [Queue-it pricing](https://queue-it.com/pricing/)
- AWS support plans: Basic, Business Support+, Enterprise Support, Unified Operations. Enterprise On-Ramp is discontinued on 2027-01-01, and legacy Business is replaced by Business Support+ on 2027-01-01. Third-party figures: Business Support+ from $29/mo/account or a percentage of spend; Enterprise from $5,000/mo; Unified Ops from $50,000/mo — [AWS Support pricing](https://aws.amazon.com/premiumsupport/pricing); [AWS News Blog: new support plans](https://aws.amazon.com/blogs/aws/new-and-enhanced-aws-support-plans-add-ai-capabilities-to-expert-guidance); [UW-Madison KB notice](https://kb.wisc.edu/connect/news.php?id=14398); [Redress Compliance](https://redresscompliance.com/aws-enterprise-support-pricing-negotiation-guide.html)
- Cost does not scale linearly with users — [AWS Builder Center](https://builder.aws.com/content/3KNCzi5SY0duRZujaKE5X6Fs5IF/one-user-vs-one-million-users)

### Inferences: launch capacity model (all inputs are assumptions to replace with product analytics)
1. **Sign-up arrival rate.**
   - 1M sign-ups over 72 h averages 3.9/s.
   - Apply a peak-hour factor of 10× (press, social or TV moment): about 40 sign-ups/s.
   - Stress case, 1M in 24 h at 20× peak: about 230/s.
   - **Design target: 250 sign-ups/s sustained, with a 500/s burst.** Admit above that through the waiting room.
2. **DB write rate.** About 6–10 writes per sign-up (user, profile, credential, session, email-outbox, audit, referral) gives **about 2.5k writes/s at the design target**. Add OTP or email-verification sends of about 250/s, which hit provider rate limits. Check the SES/SMS quota and raise it weeks ahead.
3. **Steady-state API RPS at 1M DAU.**
   - 1M DAU × about 100 API calls/user/day = 100M/day, or 1,160 RPS average.
   - Peak-to-average 3× gives **about 3.5k RPS**. Load-test to 2× that, **about 7k RPS**.
   - Read:write is about 10:1. CDN offload of static assets and images is excluded.
4. **Concurrent users (Little's Law, L = λ × W).**
   - 1M DAU × 2 sessions × 10 min = 20M session-min/day, so the average is about 13.9k concurrent.
   - At 3× peak that is about **42k concurrent**.
5. **WebSocket connections.** About 1.2 connections per concurrent user (multiple tabs) gives about **50k concurrent sockets**. Test to 100k. Model chat fan-out separately: messages/s × average recipients through Redis pub/sub.
6. **k6 cost of the rehearsal.** 7k RPS at about 1 req/s per VU needs about 7k VUs. A 60-minute run costs 7,000 VUH × $0.15 = **about $1,050**. Shorter ramps cost proportionally less. Budget about $3–5k for a test campaign across 3–5 full runs.
7. **Admission control.**
   - Set waiting-room capacity to the measured safe sign-up rate from step 1.
   - Pre-warm: load balancer pre-warming via AWS support, RDS/Aurora instance sizing, Redis cluster capacity, and provider quotas (SES, SMS, payment).
   - Freeze deploys over launch week.
   - Keep feature flags ready to shed non-critical features (recommendations, AI assistant) under load.

### Gaps
- No primary source was retrieved on the current AWS Infrastructure Event Management (IEM) eligibility and price under the new 2026 plans. The pre-2026 understanding is that IEM is included with Enterprise and available at extra cost to Business customers; verify this with AWS.
- The official Cloudflare Waiting Room plan matrix was not fetched (host blocked).
- No published engineering-blog launch-spike benchmark was collected this session.

---

## 5. Cost modelling, FinOps, one-off launch costs, staffing

### Takeaway
No credible published line-item AWS bill for a 1M-DAU web app was found. Build the budget **bottom-up**:
- The capacity model from section 4
- The AWS Pricing Calculator
- Vendor unit rates from section 1
- A 20–30% contingency for the launch quarter

After 2–3 months of stable usage data, commit to Savings Plans.

One-off launch costs:
- Pen test: about $8–25k
- SOC 2 Type II: audit $12–50k, $30–150k first-year all-in
- AWS Enterprise Support: from about $5k/mo

Staffing: a 24/7 on-call rotation needs **8 engineers at one site, or 6 per site across two**, per the Google SRE book.

### Cited Findings
- A vendor estimate puts a 1M **monthly** active users mobile backend at about $11–13k/mo on on-demand us-east-1 pricing. It is a calculation, not a real bill — [Spendark](https://spendark.com/blog/mobile-app-backend-cost/)
- Outsmart (an AWS case study) scaled to 1M MAU and cut cost per active user by about 50%. No dollar totals are given — [Outsmart case study](https://www.casestudies.com/company/amazonwebservices/case-study/outsmart-customer-case-study)
- Kit (ConvertKit) published a real annual AWS review showing more than $1M of AWS spend in 2021 — [Kit engineering](https://engineering.convertkit.com/2022/04/22/aws-2021-year-in-review)
- **SOC 2 and pen test costs (all vendor estimates):**
  - Web-app pen test: $5–15k, taking 3–7 days. Automated-scan "pen tests" at $500–2,000 will not satisfy auditors — [SecurityWall 2026 guide](https://securitywall.co/blog/penetration-testing-cost-guide-2026)
  - SaaS SOC 2 pen test: $8–25k — [SecurityWall SOC 2 pen test](https://securitywall.co/blog/soc-2-penetration-testing-cost-what-to-budget-and-what-affects-pricing)
  - SOC 2 Type II CPA audit: $12–50k — [Drata](https://drata.com/learn/soc-2/cost); [Bright Defense](https://www.brightdefense.com/blog/soc-2-audit-costs/)
  - First-year SOC 2 programme all-in: $30–150k — [Scrut](https://www.scrut.io/soc-2/cost-of-soc-2-audit); [OneUptime](https://oneuptime.com/blog/post/2026-08-04-real-cost-of-soc-2/view)
- **On-call staffing:**
  - The SRE book's 25% on-call rule, with a primary and a secondary on call, gives a minimum of 8 engineers single-site, or 6 per site for a dual-site team. It recommends geographically separated sites (follow-the-sun) — [SRE book ch.11](https://sre.google/sre-book/being-on-call/); [SRE book Appendix B](https://sre.google/sre-book/service-best-practices/)
  - In practice some Google teams treated 7 per site as the minimum — [USENIX](https://usenix.org/node/285214)
  - A secondary source says the SRE Workbook uses 5 per site. Not verified against the primary text — [Rootly blog](https://rootly.com/blog/how-to-build-on-call-rotations-that-dont-burn-people-out)
- AWS Support pricing and plans are covered in section 4 — [AWS Support pricing](https://aws.amazon.com/premiumsupport/pricing)

### Inferences
- **Budget skeleton for the report writer** (monthly, at 1M DAU, all rough until bottom-up modelled):
  - Compute/DB/cache/network: start from the capacity model.
  - Observability: about $5–11k (section 1).
  - Incident management: about $0.5k (10 × $45).
  - Flags: $0 (Unleash self-host) to $5k+ (LaunchDarkly, roughly $64k/yr median).
  - CI: about $1k.
  - Waiting room: $200 (Cloudflare Business) or Enterprise/Queue-it quote.
  - AWS Support: about $5k+ for Enterprise.
  - One-off pre-launch: pen test $10–25k, k6 rehearsal $3–5k, SOC 2 readiness and audit $30–150k over year one.
- **FinOps practice:** this comes from general knowledge, not sourced this session.
  - Tag everything by service and environment from day one.
  - Stay on-demand plus autoscaling through the spike.
  - After 60–90 days, cover 60–70% of the steady baseline with Compute Savings Plans and RDS Reserved Instances.
  - Use Spot for CI and batch only.
  - Serve media through a CDN to cut egress.
  - Use AWS Cost Explorer and Budgets alerts first. Add Vantage or CloudZero only once multi-vendor (observability + SaaS) unit-cost reporting is needed.
- **Staffing.** A full 24/7 two-person rotation (8 people) is unrealistic for an early-stage team. Recommended:
  - A follow-the-sun split, which is feasible given the Ethiopia (UTC+3) plus US time zones: 3–4 engineers per site at first.
  - A single primary rotation drawn from product engineers, with SRE support from 2–3 dedicated platform/SRE engineers.
  - Grow toward 6 per site as DAU passes 1M.

### Gaps
- No reliable published reference cost at **100k and 1M DAU** for AWS or GCP. Only the Spendark estimate (MAU-based, vendor) was found. The report should say the budget is modelled bottom-up, not benchmarked.
- No sourced FinOps Foundation figures, Savings Plan or CUD discount percentages, or Vantage/CloudZero prices were gathered (tool-call budget exhausted).
- Ethiopia-specific factors (payment providers, local hosting or residency, egress latency from Africa to the EU region) are outside this note's scope and unsourced here.
- Hosts that need allowlisting to verify official prices: `grafana.com`, `sentry.io`, `developers.cloudflare.com` (and likely `launchdarkly.com`, `pagerduty.com`, `honeycomb.io`).
