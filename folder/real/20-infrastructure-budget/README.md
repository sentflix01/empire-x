# Budget the million-user launch at $1.1M year one

> **Read first: indicative prices only.** Every figure in this section is an indicative 2026 USD price, mostly taken from secondary sources (third-party pricing trackers, competitor blogs, search snippets of vendor pages). Only the Datadog list prices were fetched directly from the vendor page (2026-12-01). Each line must be **verified on the live vendor page or a written quote before budget approval**. Enterprise items (Cloudflare Enterprise, Vercel Enterprise, Teleport, Vanta, LaunchDarkly, volume pricing for Cognito) are **quote required**. Lines marked "estimate" had no public price retrieved and are planning ranges only. People costs are placeholders for the owner to replace with real offers.

The expected cost of running nodbusiness.com on the [chosen stack](../00-executive-summary/README.md) is **about $1.12M for the first 12 months** (low $0.74M, high $1.72M) and **about $3.89M over 24 months** (low $2.60M, high $5.84M). Those totals include infrastructure, SaaS tooling, a small platform/SRE team and one-off launch costs. The monthly run-rate moves through four stages: **about $39k in a pre-launch month (A)**, **about $152k in the launch-spike month (B)**, **about $93k at a steady 100k DAU (C)** and **about $269k at 1M+ DAU (D)**. Compute is not the expensive part. At 1M DAU the ECS Fargate fleet costs under $3k a month. **Per-user identity (Cognito at $0.02/MAU ≈ $50k/month at 2.5M MAU)**, contract-priced edge and frontend platforms, the Aurora database, phone OTP, video delivery and observability carry the bill. The budget is modelled bottom-up from the capacity model in [18-capacity-launch-plan](../18-capacity-launch-plan/README.md), because no credible published line-item bill for a 1M-DAU web app was found ([research note 06](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md)). Selection followed quality, not price, per the [canonical decisions](../../../note/2026-12-01-production-infrastructure-research/00-canonical-decisions.md), so this section records what the chosen stack costs. It does not re-open the vendor choices. Two funding facts matter as much as the totals. Cloudflare and Vercel Enterprise are typically **annual commitments payable up front**. And the owner's ability to fund international cloud contracts from Ethiopia (ADR-016) is still unsolved (see [Billing access from Ethiopia](#billing-access-from-ethiopia-adr-016-gates-every-contract)).

Machine-readable data: [`budget.csv`](budget.csv). Its stage columns sum exactly to the "TOTAL Monthly run-rate" row below, and its `one_off_usd` column sums to the expected one-off total. Payment-processor rows have zeros because their fees are GMV-driven pass-throughs (see [12-payments-infrastructure](../12-payments-infrastructure/README.md)).

## Purpose

This section turns the stack decisions in sections [02](../02-deployment-topology/README.md)–[19](../19-migration-from-prototype/README.md) into a budget the owner can use to raise and plan funds. It provides a per-service price list, monthly costs for each stage, one-off costs, people and tooling costs, 12- and 24-month totals with low/expected/high bands, and the levers that move the total most.

## Four stages define the cost curve

| Stage | Duration in the plan | Load assumptions (model estimates, not measurements) |
|---|---|---|
| **A, pre-launch/staging** | Months 1–3 | Production built at minimum footprint plus staging; ~2k internal/beta MAU; recurring load tests; Cloudflare on a Business-plan account; AWS Business Support+ |
| **B, launch-spike month** | Month 4 | ~1M sign-ups within days; design point 250 sign-ups/s sustained, 500/s burst, ~2.5k DB writes/s; ~1M MAU; fleet pre-scaled for launch week; Enterprise contracts (Cloudflare, Vercel, AWS Support) active; ~1.5M phone OTPs |
| **C, steady 100k DAU** | Months 5–12, then the base of the ramp | ~250k MAU (DAU/MAU 40%); ~10M API calls/day, ~350 RPS peak; ~5k concurrent sockets; ~100k orders/month; ~300k OTPs/month |
| **D, 1M+ DAU** | Months 19–24 (months 13–18 modelled as the C→D midpoint) | ~2.5M MAU; ~100M API calls/day, ~3.5k RPS peak (load-tested to 7k); ~50k concurrent sockets (tested to 100k); ~1M orders/month; 30M RUM sessions; 3 TB logs; 50 TB media; ~1M OTPs/month |

The throughput figures come from the Little's-Law launch model in [research note 06](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md) as adopted in [18-capacity-launch-plan](../18-capacity-launch-plan/README.md). The DAU/MAU ratio of 40% is an assumption to replace with product analytics, and it drives the identity line almost linearly. **Region basis:** AWS lines are modelled on **eu-central-1 (Frankfurt)**, using us-east-1 list prices plus an estimated 15% regional uplift. The 10–30% band comes from a third-party tracker ([Cloudburn](https://cloudburn.io/blog/aws-fargate-pricing)). The primary region is still an [open decision](../03-cloud-and-regions/README.md). **If af-south-1 (Cape Town) is chosen, add a further 10–30% to AWS-billed lines other than Cognito**: about **$1.3k–3.8k/month at stage C** and **$4.6k–13.7k/month at stage D**.

## Per-service price list

Status key: "Fetched vendor page" means the page was read directly on 2026-12-01. "Secondary" means a third-party or competitor source. "Not retrieved" means the figure is a planning estimate with no public price found. "QUOTE REQUIRED" means contract-only pricing. The source date is the date of the cited page or capture, as recorded in the research notes.

| # | Service | Vendor | Pricing model | Unit price (2026, indicative) | Source | Verification status |
|---|---|---|---|---|---|---|
| 1 | ECS Fargate Graviton - prod api/realtime/worker | AWS | per vCPU-hour + GB-hour, per-second billing | $0.03238/vCPU-h ARM us-east-1 (Mar 2026); modelled $33/vCPU-month incl. 2 GB/vCPU memory (est.) and +15% eu-central-1 uplift (est.) | [source](https://cloudburn.io/blog/aws-fargate-pricing) | Secondary tracker; memory and EU rate not retrieved - verify in AWS Pricing Calculator |
| 2 | ECS Fargate - non-prod (staging, previews, DR pilot light) | AWS | per vCPU-hour + GB-hour | as above ($33/vCPU-month modelled) | [source](https://cloudburn.io/blog/aws-fargate-pricing) | Secondary tracker - verify |
| 3 | Application Load Balancers (api, realtime; prod + staging) | AWS | per ALB-hour + per LCU-hour | $0.0225/ALB-h + ~$0.008/LCU-h (us-east-1) | [source](https://aws.amazon.com/elasticloadbalancing/pricing/) | LCU rate secondary; LCU volume estimated |
| 4 | Data transfer out, NAT Gateway, inter-AZ traffic | AWS | per GB | not retrieved (estimate) | no public price | Not retrieved - model in AWS Pricing Calculator |
| 5 | Aurora PostgreSQL I/O-Optimized - prod compute (writer + readers) | AWS | Serverless v2 per ACU-hour; provisioned Graviton + RI after spike | $0.16/ACU-h I/O-Optimized us-east-1 (AWS bulk price list 2026-11-30, via competitor source); +15% EU (est.) | [source](https://clickhouse.com/resources/engineering/aurora-io-costs-flat-pricing-managed-postgres) | Competitor-cited AWS list price; provisioned/RI rates not retrieved |
| 6 | Aurora I/O-Optimized storage | AWS | per GB-month (I/O included) | $0.225/GB-month (+15% EU est.) | [source](https://cloudburn.io/blog/amazon-aurora-pricing) | Secondary - verify |
| 7 | RDS Proxy | AWS | per DB vCPU-hour | not retrieved (estimate) | no public price | Not retrieved |
| 8 | Aurora Global Database secondary (DR region) + replicated writes | AWS | per ACU/instance-hour + per million replicated writes | $0.16/ACU-h basis; replication rate not retrieved | [source](https://clickhouse.com/resources/engineering/aurora-io-costs-flat-pricing-managed-postgres) | Replication I/O rate not retrieved |
| 9 | Backups: Aurora PITR/snapshots + AWS Backup cross-region copies | AWS | per GB-month backup storage | not retrieved (estimate) | no public price | Not retrieved |
| 10 | Non-prod databases (staging, prod-size restore drills) | AWS | per ACU-hour | $0.16/ACU-h basis | [source](https://clickhouse.com/resources/engineering/aurora-io-costs-flat-pricing-managed-postgres) | Estimate |
| 11 | ElastiCache for Valkey - cache, sessions, rate limits, Socket.IO adapter | AWS | Serverless: per GB-hour + per million ECPU | $0.084/GB-h + $0.0023/M ECPU (us-east-1; +15% EU est.) | [source](https://upstash.com/blog/aws-elasticache-pricing-explained-2026-full-cost-breakdown) | Secondary (competitor blog) - verify |
| 12 | ElastiCache for Valkey - BullMQ (non-evicting, Multi-AZ node cluster) | AWS | per node-hour | node price not retrieved (estimate) | no public price | Not retrieved |
| 13 | Temporal Cloud (order/payment sagas) | Temporal | per million Actions, tiered | $50/M Actions first 5M, tiers down to $25/M above 100M (pay-as-you-go since ~Sep 2026) | [source](https://temporal.io/pricing) | Single-source plan change - verify |
| 14 | SQS / SNS / EventBridge fan-out | AWS | per million requests | not retrieved (estimate) | no public price | Not retrieved |
| 15 | Cloudflare Workers Paid + Durable Objects (realtime phase 2) | Cloudflare | $5/mo base; per million requests; per GB-s | $5/mo; DO $0.15/M requests, incoming WS msgs billed 20:1, outgoing free; $12.50/M GB-s | [source](https://developers.cloudflare.com/durable-objects/platform/pricing) | Vendor docs via search snippet - verify |
| 16 | Typesense Cloud (HA 3-node cluster) | Typesense | per cluster-hour (RAM/CPU), no per-search fee | from $21.60-$29.99/mo (smallest); large HA clusters not retrieved | [source](https://blog.codercops.com/blog/full-text-search-typesense-meilisearch-algolia-2026) | Secondary - large-cluster price not retrieved |
| 17 | Cloudflare R2 (media + private documents) | Cloudflare | per GB-month + per million operations, $0 egress | $0.015/GB-month; Class A $4.50/M; Class B $0.36/M; egress free | [source](https://upstash.com/kb/cloudflare-r2-pricing-in-2026-storage-operations-and-real-monthly-bills) | Secondary - verify |
| 18 | Cloudflare Images (resize, AVIF/WebP) | Cloudflare | per transformation/stored/delivered image | not retrieved (estimate) | no public price | Not retrieved |
| 19 | Cloudflare Stream (short video) | Cloudflare | per 1,000 minutes stored + delivered | $5/1k min stored; $1/1k min delivered; encoding included | [source](https://apiscout.dev/guides/mux-vs-cloudflare-stream-api-2026) | Secondary - verify |
| 20 | Upload malware scanning (ClamAV workers; optional managed scanner) | AWS / self-hosted | worker compute + optional per-GB managed scan | not retrieved (estimate) | no public price | Not retrieved |
| 21 | Cloudflare Enterprise (CDN, WAF, Bot Management, API Shield, DDoS, Waiting Room, client-side security) | Cloudflare | annual contract | quote only; no public price | no public price | QUOTE REQUIRED - estimate range $5k-25k/mo |
| 22 | Vercel (Pro during build; Enterprise from launch) | Vercel | Pro $20/seat + usage; Enterprise annual contract | Pro $20/mo per deploying seat incl. $20 usage; Fast Data Transfer from $0.15/GB; Enterprise quote | [source](https://vercel.com/docs/plans/pro-plan) | QUOTE REQUIRED for Enterprise |
| 23 | Amazon Cognito Plus (login, MFA, passkeys, threat protection) | AWS | per monthly active user | $0.020/MAU, no free tier on Plus (AWS worked example) | [source](https://aws.amazon.com/cognito/pricing) | Vendor page via search snippet; volume discounts not published - negotiate |
| 24 | WhatsApp authentication messages (OTP, primary) | Meta (via BSP) | per delivered message | $0.0040/msg Rest of Africa authentication (rate card Oct 2026, rechecked 2026-11-20) | [source](https://developers.facebook.com/docs/whatsapp/pricing) | Vendor rate card via secondary - verify; BSP margin excluded |
| 25 | Local Ethiopian/African SMS aggregator (OTP fallback) | eSMS Africa / AfroMessage / direct sender ID | per SMS | ~$0.0331/SMS Ethiopia (eSMS Africa index 2026-11-03); never Twilio (~$0.3425/segment) | [source](https://esmsafrica.io/sms-pricing) | Aggregator index - get written quote |
| 26 | Amazon SES (transactional email) | AWS | per 1,000 emails | not retrieved (estimate) | no public price | Not retrieved |
| 27 | Web Push / FCM | Google / browsers | free | $0 | no public price | Free tier |
| 28 | Map tiles: MapTiler or self-hosted OSM vector tiles | MapTiler / self-hosted | subscription or self-hosted on R2 | not retrieved (estimate) | no public price | Not retrieved |
| 29 | AI gateway + LLM inference (Bedrock / Anthropic / OpenAI) | AWS Bedrock / providers | per token; budgeted as a hard monthly spend cap at the gateway | cap, not a price | no public price | Cap set by owner |
| 30 | PostHog + event warehouse (ClickHouse Cloud or BigQuery) | PostHog / ClickHouse | per event / per compute | not retrieved (estimate; provisional pick) | no public price | Not retrieved |
| 31 | Datadog (infra, APM, logs, RUM, session replay) | Datadog | per host, per GB, per 1M indexed events, per 1k sessions | Infra Pro $15 + APM $31/host; logs $0.10/GB ingest, $1.70/M indexed; RUM $0.15/1k; replay $2.50/1k (annual) | [source](https://www.datadoghq.com/pricing/list/) | Fetched vendor list page 2026-12-01; volumes estimated |
| 32 | Datadog Synthetics | Datadog | per 10k API test runs | $5/10k API runs; $12/1k browser runs | [source](https://www.datadoghq.com/pricing/list/) | Fetched vendor list page 2026-12-01 |
| 33 | Sentry Business (errors, replay) | Sentry | base plan + per-unit overage | ~$80/mo annual base (third-party); overage rates not confirmed | [source](https://docs.sentry.io/pricing) | Secondary - sentry.io not fetched |
| 34 | incident.io Pro (on-call, incidents, status page) | incident.io | per user per month | $45/user/mo all-in (vendor blog) | [source](https://incident.io/blog/incident-io-pricing-roi-vs-pagerduty-vs-opsgenie) | Vendor-authored - verify |
| 35 | Grafana Cloud k6 (recurring performance tests) | Grafana Labs | per virtual-user-hour | $0.15/VUH; Pro $19/mo incl. 500 VUH | [source](https://grafana.com/docs/grafana-cloud/k6/get-started/vu-hours) | Vendor docs via search snippet |
| 36 | GitHub (Enterprise seats + Actions larger runners) | GitHub | per seat + per runner-minute | $0.006/min std Linux; ~$0.012/min 4-core; seat price not retrieved | [source](https://resources.github.com/actions/2026-pricing-changes-for-github-actions/) | Actions price vendor-published; seats estimated |
| 37 | IaC state and runs (OpenTofu + S3 state; optional HCP Terraform/Spacelift) | self-hosted / vendor | free or per-run | not retrieved (estimate) | no public price | Not retrieved |
| 38 | LaunchDarkly (feature flags, kill switches) | LaunchDarkly | per service connection + per 1k client MAU | ~$10-12/service connection + $8.33-10/1k client MAU; Vendr median ~$64k/yr | [source](https://www.stackscored.com/pricing/feature-flags/compare/launchdarkly-vs-unleash/) | Competitor/aggregator sources - quote |
| 39 | AWS KMS + Secrets Manager | AWS | per key + per secret + per API call | not retrieved (estimate) | no public price | Not retrieved |
| 40 | Landing-zone security (GuardDuty, Security Hub, CloudTrail, Config, Inspector) | AWS | usage-based | not retrieved (estimate) | no public price | Not retrieved |
| 41 | Teleport (privileged access; SSM Session Manager as free fallback) | Teleport | per user / annual | quote only | no public price | QUOTE REQUIRED |
| 42 | Supply-chain scanning (Socket + Snyk; Renovate, Trivy, Sigstore free) | Socket / Snyk | per developer / annual | not retrieved (estimate) | no public price | Not retrieved |
| 43 | Managed bug bounty (platform + bounty pool) | HackerOne / Bugcrowd / Intigriti | annual subscription + pool | not retrieved (prior knowledge: tens of $k/yr) | no public price | Not retrieved |
| 44 | Vanta (SOC 2 + ISO 27001 + GDPR automation) | Vanta | annual, by headcount | quote; Drata comparable $20k-45k/yr (Vendr) | [source](https://www.vendr.com/marketplace/Drata) | QUOTE REQUIRED |
| 45 | EU/UK Art. 27 representative + outsourced DPO | specialist providers | monthly retainer | not retrieved (estimate) | no public price | Not retrieved |
| 46 | AWS Support (Business Support+ in A; Enterprise from launch) | AWS | greater of minimum or % of AWS spend | Business Support+ greater of $29/mo or 9% of spend <$10k; Enterprise from $5,000/mo or % of spend | [source](https://aws.amazon.com/premiumsupport/pricing) | Vendor page + secondary; Enterprise % tiers not retrieved |
| 47 | Prototype/demo environment retained (nodbusiness.vercel.app) | Vercel / current hosts | small paid plans | estimate | no public price | Estimate |
| 48 | Chapa (Ethiopia aggregator; Telebirr, CBE Birr, cards) | Chapa | % per transaction | ~2-3% (comparison site; not on chapa.co) | [source](https://payment.et/compare) | Excluded from totals: GMV-driven; verify with provider |
| 49 | Telebirr direct merchant integration | Ethio Telecom | % per transaction, negotiated | ~0.5% (fintech report; set per agreement) | [source](https://geniecapital.co/storage/drive/ZcfOnNbygYAaVBpUc5OZUHU7KkGhrCJG7NSUqDZ2.pdf) | Excluded from totals: GMV-driven; verify with provider |
| 50 | Paystack (Nigeria) | Paystack | % + fixed per transaction | 1.5% + NGN100, capped NGN2,000 local; 3.9% + NGN100 intl; +7.5% VAT | [source](https://www.mypryme.com/blog/nigerian-clients-paying-via-paystack-flutterwave-links-us) | Excluded from totals: GMV-driven; verify with provider |
| 51 | Flutterwave (pan-Africa) | Flutterwave | % per transaction | ~2% local, ~4.8% intl (Oct 2026; sources conflict) | [source](https://nivarix.com/insights/best-payment-gateways-nigeria-2026) | Excluded from totals: GMV-driven; verify with provider |
| 52 | M-Pesa Daraja (Kenya) | Safaricom | tariff per transaction | not retrieved | no public price | Excluded from totals: GMV-driven; verify with provider |
| 53 | Stripe + Stripe Connect (global, marketplace payouts) | Stripe | % + fixed; Connect per active account + per payout | 2.9% + 30c US cards; Connect $2/active account + 0.25% + 25c/payout when platform handles pricing | [source](https://whop.com/blog/stripe-connect/) | Excluded from totals: GMV-driven; verify with provider |
| 54 | Hyperswitch Community Edition (optional orchestration) | Juspay | self-hosted, free | $0 licence (runs on own compute) | [source](https://toolradar.com/tools/hyperswitch-prism/pricing) | Excluded from totals: GMV-driven; verify with provider |

## Monthly cost by stage

All values are USD per month, at the expected case. "Conf." is the confidence class used for the low/high bands: high, medium, low, quote, placeholder.

| Category | Line item | Conf. | A pre-launch | B launch month | C 100k DAU | D 1M+ DAU | Stage assumption |
|---|---|---|--:|--:|--:|--:|---|
| compute | ECS Fargate Graviton - prod api/realtime/worker | medium | $264 | $2,310 | $528 | $1,980 | Average vCPU: A 8, B 70 (pre-scaled launch week), C 16 (min 2 tasks/service/AZ), D 60 (api 24, realtime 20, worker 16) |
| compute | ECS Fargate - non-prod (staging, previews, DR pilot light) | medium | $200 | $330 | $330 | $660 | A 6, B/C 10, D 20 average vCPU |
| network | Application Load Balancers (api, realtime; prod + staging) | low | $60 | $600 | $250 | $900 | LCUs driven by new/active WebSocket connections and bytes; B and D dominated by connection LCUs |
| network | Data transfer out, NAT Gateway, inter-AZ traffic | low | $150 | $1,500 | $500 | $3,000 | Origin->Cloudflare API egress ~15 TB/mo at D (1M DAU x 100 calls x ~5 KB); media never egresses from AWS (R2) |
| database | Aurora PostgreSQL I/O-Optimized - prod compute (writer + readers) | medium | $540 | $5,370 | $1,610 | $14,000 | A 4 ACU avg; B 40 ACU avg (Serverless v2 spike); C 12 ACU-equivalent; D 160 ACU-equivalent ($21.5k on Serverless v2) moved to provisioned Graviton + RIs, assumed ~35% cheaper (unsourced) |
| database | Aurora I/O-Optimized storage | medium | $13 | $78 | $207 | $518 | A 50 GB, B 300 GB, C 800 GB, D 2 TB |
| database | RDS Proxy | low | $30 | $250 | $100 | $400 | Sized to writer + reader vCPU |
| database | Aurora Global Database secondary (DR region) + replicated writes | low | $0 | $900 | $650 | $2,650 | Headless/small reader in DR region enabled at launch: B/C ~4-6 ACU, D ~16 ACU + replicated I/O |
| database | Backups: Aurora PITR/snapshots + AWS Backup cross-region copies | low | $30 | $100 | $150 | $600 | 35-day PITR + monthly snapshots retained 1 year, copied cross-region |
| database | Non-prod databases (staging, prod-size restore drills) | low | $400 | $400 | $400 | $800 | Staging Aurora always on; quarterly prod-size restore drill clusters |
| cache | ElastiCache for Valkey - cache, sessions, rate limits, Socket.IO adapter | medium | $100 | $1,000 | $420 | $2,100 | C 5 GB hot data; D 20 GB + ~100k ops/s |
| queue | ElastiCache for Valkey - BullMQ (non-evicting, Multi-AZ node cluster) | low | $150 | $600 | $300 | $900 | Primary + replica per shard, AOF on, noeviction |
| queue | Temporal Cloud (order/payment sagas) | medium | $0 | $200 | $100 | $875 | ~20 Actions/order; C ~100k orders/mo, D ~1M orders/mo; A covered by $150 launch credit |
| queue | SQS / SNS / EventBridge fan-out | low | $5 | $100 | $30 | $200 |  |
| realtime | Cloudflare Workers Paid + Durable Objects (realtime phase 2) | medium | $5 | $5 | $50 | $500 | Phase 2 migration before ~100k concurrent sockets; parallel run at D |
| search | Typesense Cloud (HA 3-node cluster) | low | $100 | $800 | $600 | $2,500 | D sized for ~5M products/merchants with geo + vector fields |
| storage | Cloudflare R2 (media + private documents) | medium | $10 | $320 | $400 | $1,900 | D: 50 TB stored, 100M uploads, 2B origin reads |
| media | Cloudflare Images (resize, AVIF/WebP) | low | $20 | $500 | $400 | $2,000 |  |
| media | Cloudflare Stream (short video) | medium | $50 | $600 | $1,100 | $10,500 | D: 100k min stored + 10M min delivered; C: 20k stored + 1M delivered |
| media | Upload malware scanning (ClamAV workers; optional managed scanner) | low | $20 | $100 | $80 | $300 |  |
| edge | Cloudflare Enterprise (CDN, WAF, Bot Management, API Shield, DDoS, Waiting Room, client-side security) | quote | $250 | $8,000 | $8,000 | $15,000 | A on a Business-plan account during build; Enterprise annual commit from launch, re-tiered at D |
| frontend | Vercel (Pro during build; Enterprise from launch) | quote | $200 | $5,000 | $5,000 | $10,000 | API no longer proxied through Next host; media off Vercel bandwidth |
| identity | Amazon Cognito Plus (login, MFA, passkeys, threat protection) | medium | $40 | $20,000 | $5,000 | $50,000 | MAU: A 2k, B 1M, C 250k, D 2.5M (DAU/MAU 40%) |
| messaging | WhatsApp authentication messages (OTP, primary) | medium | $10 | $4,500 | $900 | $3,000 | 75% of phone OTPs: B 1.125M, C 225k, D 750k messages |
| messaging | Local Ethiopian/African SMS aggregator (OTP fallback) | medium | $20 | $12,400 | $2,500 | $8,300 | 25% of phone OTPs: B 375k, C 75k, D 250k SMS |
| messaging | Amazon SES (transactional email) | low | $10 | $500 | $300 | $2,000 | D ~20M emails/mo incl. digests |
| messaging | Web Push / FCM | high | $0 | $0 | $0 | $0 |  |
| maps | Map tiles: MapTiler or self-hosted OSM vector tiles | low | $0 | $300 | $300 | $1,000 | Public OSM tile servers forbidden for production load |
| ai | AI gateway + LLM inference (Bedrock / Anthropic / OpenAI) | low | $200 | $1,500 | $1,000 | $5,000 | Existing per-user hourly limits stay; gateway enforces org-level cap |
| analytics | PostHog + event warehouse (ClickHouse Cloud or BigQuery) | low | $0 | $1,300 | $1,100 | $4,500 |  |
| observability | Datadog (infra, APM, logs, RUM, session replay) | medium | $500 | $6,400 | $1,600 | $10,200 | D: 40 hosts, 3 TB logs, 10-20% indexed, 30M RUM sessions, 1% replay |
| observability | Datadog Synthetics | medium | $200 | $650 | $650 | $650 | 10 critical checks, 1-min, 3 locations (~1.3M runs/mo) |
| observability | Sentry Business (errors, replay) | low | $80 | $800 | $400 | $1,500 |  |
| observability | incident.io Pro (on-call, incidents, status page) | medium | $225 | $450 | $450 | $675 | A 5, B/C 10, D 15 responders |
| testing | Grafana Cloud k6 (recurring performance tests) | medium | $200 | $1,000 | $200 | $500 | Launch campaign budgeted separately as one-off |
| cicd | GitHub (Enterprise seats + Actions larger runners) | medium | $450 | $700 | $700 | $1,200 | 8-20 engineers, ~15 builds/day each |
| cicd | IaC state and runs (OpenTofu + S3 state; optional HCP Terraform/Spacelift) | low | $100 | $200 | $200 | $400 |  |
| cicd | LaunchDarkly (feature flags, kill switches) | low | $500 | $2,500 | $2,500 | $5,300 | Server-side evaluation keeps client MAU low |
| security | AWS KMS + Secrets Manager | low | $80 | $150 | $150 | $300 |  |
| security | Landing-zone security (GuardDuty, Security Hub, CloudTrail, Config, Inspector) | low | $200 | $600 | $500 | $1,500 |  |
| security | Teleport (privileged access; SSM Session Manager as free fallback) | quote | $0 | $800 | $800 | $1,500 |  |
| security | Supply-chain scanning (Socket + Snyk; Renovate, Trivy, Sigstore free) | low | $300 | $600 | $600 | $1,200 |  |
| security | Managed bug bounty (platform + bounty pool) | low | $0 | $0 | $3,000 | $5,000 | Private VDP at launch; managed programme after first pen test |
| compliance | Vanta (SOC 2 + ISO 27001 + GDPR automation) | quote | $2,500 | $2,500 | $2,500 | $3,500 |  |
| compliance | EU/UK Art. 27 representative + outsourced DPO | low | $0 | $1,000 | $1,000 | $1,500 |  |
| support | AWS Support (Business Support+ in A; Enterprise from launch) | medium | $300 | $5,000 | $5,000 | $8,000 | D assumes Enterprise % of ~$80k/mo AWS spend exceeds the minimum |
| other | Prototype/demo environment retained (nodbusiness.vercel.app) | low | $100 | $100 | $100 | $100 | Commercial use requires Vercel Pro, not Hobby |
| contingency | Contingency (A 10%, B 25% launch-month, C/D 10% of infrastructure & tooling subtotal) | placeholder | $860 | $23,250 | $5,270 | $18,910 | Research note 06 recommends 20-30% for the launch quarter |
| **Subtotal** | **Infrastructure & tooling** | | **$9,472** | **$116,263** | **$57,925** | **$208,018** | incl. contingency |
| people | Platform/SRE engineers - Ethiopia site (UTC+3) | placeholder | $8,000 | $12,000 | $12,000 | $16,000 | FTE: A 2, B/C 3, D 4 |
| people | Platform/SRE engineers - US site (follow-the-sun) | placeholder | $18,000 | $18,000 | $18,000 | $36,000 | FTE: A-C 1, D 2; hired before launch so the rotation exists on day one |
| people | On-call stipends and launch-week cover | placeholder | $0 | $2,000 | $1,500 | $2,500 |  |
| people | Security/compliance lead (fractional vCISO) | placeholder | $4,000 | $4,000 | $4,000 | $6,000 |  |
| **Subtotal** | **People** | | **$30,000** | **$36,000** | **$35,500** | **$60,500** | placeholders |
| **TOTAL** | **Monthly run-rate** | | **$39,472** | **$152,263** | **$93,425** | **$268,518** | |

### Where the money goes at each stage

| Category | A | B | C | D | Share of D |
|---|--:|--:|--:|--:|--:|
| people | $30,000 | $36,000 | $35,500 | $60,500 | 22.5% |
| identity | $40 | $20,000 | $5,000 | $50,000 | 18.6% |
| database | $1,013 | $7,098 | $3,117 | $18,968 | 7.1% |
| contingency | $860 | $23,250 | $5,270 | $18,910 | 7.0% |
| edge | $250 | $8,000 | $8,000 | $15,000 | 5.6% |
| messaging | $40 | $17,400 | $3,700 | $13,300 | 5.0% |
| observability | $1,005 | $8,300 | $3,100 | $13,025 | 4.9% |
| media | $90 | $1,200 | $1,580 | $12,800 | 4.8% |
| frontend | $200 | $5,000 | $5,000 | $10,000 | 3.7% |
| security | $580 | $2,150 | $5,050 | $9,500 | 3.5% |
| support | $300 | $5,000 | $5,000 | $8,000 | 3.0% |
| cicd | $1,050 | $3,400 | $3,400 | $6,900 | 2.6% |
| ai | $200 | $1,500 | $1,000 | $5,000 | 1.9% |
| compliance | $2,500 | $3,500 | $3,500 | $5,000 | 1.9% |
| analytics | $0 | $1,300 | $1,100 | $4,500 | 1.7% |
| network | $210 | $2,100 | $750 | $3,900 | 1.5% |
| compute | $464 | $2,640 | $858 | $2,640 | 1.0% |
| search | $100 | $800 | $600 | $2,500 | 0.9% |
| cache | $100 | $1,000 | $420 | $2,100 | 0.8% |
| queue | $155 | $900 | $430 | $1,975 | 0.7% |
| storage | $10 | $320 | $400 | $1,900 | 0.7% |
| maps | $0 | $300 | $300 | $1,000 | 0.4% |
| realtime | $5 | $5 | $50 | $500 | 0.2% |
| testing | $200 | $1,000 | $200 | $500 | 0.2% |
| other | $100 | $100 | $100 | $100 | 0.0% |
| **Total** | **$39,472** | **$152,263** | **$93,425** | **$268,518** | 100% |

Read the rollup as a set of claims about where the risk sits. **Identity is the largest non-people line at D (18.6%).** Cognito Plus has no free tier and AWS's worked example prices it at $0.020/MAU ([AWS Cognito pricing](https://aws.amazon.com/cognito/pricing)), so every 1M MAU costs about $20k a month. Committed-volume pricing must be negotiated before stage C ([research note 04](../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md)). **The launch month costs more than stage C** even though stage C has more cumulative users. The month carries 1M first-time MAU, about 1.5M OTP messages, a pre-scaled fleet and a 25% contingency. **Media spend is video spend.** Cloudflare Stream at $1 per 1,000 delivered minutes turns 10M minutes into $10k/month ([apiscout](https://apiscout.dev/guides/mux-vs-cloudflare-stream-api-2026)), while R2 storage and reads for 50 TB cost under $2k/month with zero egress ([Upstash KB](https://upstash.com/kb/cloudflare-r2-pricing-in-2026-storage-operations-and-real-monthly-bills)). **Compute is about 1% of the bill.** Optimising Fargate is the wrong place to look for savings.

## One-off costs

| Item | Vendor | Window | Low | Expected | High | Conf. | Note |
|---|---|---|--:|--:|--:|---|---|
| Pre-launch penetration test (web/API, SOC 2-grade) | specialist firm | year 1 | $8,000 | $15,000 | $25,000 | medium | Automated-scan 'pen tests' will not satisfy auditors |
| Launch load-test campaign (k6, 3-5 full 7k RPS runs) | Grafana Labs | year 1 | $3,000 | $4,000 | $5,000 | medium | 7k VUs x 60 min ~ $1,050 per run |
| AWS Enterprise Support pre-launch overlap + launch event review (~1.5 months) | AWS | year 1 | $5,000 | $7,500 | $10,000 | medium | IEM eligibility under 2026 plans unverified |
| Primary-region latency probe (RUM test page / RIPE Atlas from Ethio Telecom + Safaricom) | in-house | year 1 | $500 | $1,000 | $2,000 | low |  |
| Ethiopian counsel: PDP Proclamation 1321/2024 residency + NBE payments/escrow opinion | law firm | year 1 | $10,000 | $20,000 | $30,000 | low | Estimate; blocking decision |
| EU/UK/US privacy, DSA, AI Act, consumer-law review | law firm | year 1 | $15,000 | $25,000 | $40,000 | low | Estimate |
| Data-protection registrations (Nigeria DCPMI, Kenya ODPC, SA Information Regulator, Egypt PDPL licences) | regulators | year 1 | $2,000 | $5,000 | $10,000 | low | Fee schedules unverified |
| US patent freedom-to-operate opinion (flag-level; no search performed) | patent counsel | year 1 | $10,000 | $15,000 | $30,000 | low | Estimate |
| Data migration and cut-over rehearsals (dual-running environments) | AWS | year 1 | $2,000 | $4,000 | $8,000 | low |  |
| Post-launch pen-test retest | specialist firm | year 1 | $3,000 | $5,000 | $8,000 | low |  |
| SOC 2 Type II audit (first report, ~9-15 months after kickoff) | CPA firm | year 2 | $12,000 | $30,000 | $50,000 | medium |  |
| ISO 27001:2022 certification audit (stage 1 + 2) | certification body | year 2 | $15,000 | $25,000 | $40,000 | low | Prior-knowledge range, unverified |
| Annual penetration test (year 2) | specialist firm | year 2 | $8,000 | $15,000 | $25,000 | medium |  |
| **Year-1 one-offs** | | | **$58,500** | **$101,500** | **$168,000** | | |
| **Year-2 one-offs** | | | **$35,000** | **$70,000** | **$115,000** | | |
| **All one-offs (= sum of `one_off_usd` in CSV for Expected)** | | | **$93,500** | **$171,500** | **$283,000** | | |

Pen-test and SOC 2 ranges come from vendor-authored guides: SOC 2 pen test $8–25k ([SecurityWall](https://securitywall.co/blog/soc-2-penetration-testing-cost-what-to-budget-and-what-affects-pricing)), SOC 2 Type II CPA audit $12–50k ([Drata](https://drata.com/learn/soc-2/cost)), and a first-year SOC 2 programme of $30–150k all-in ([Scrut](https://www.scrut.io/soc-2/cost-of-soc-2-audit)). The launch load test costs about $1,050 per 60-minute run at 7k virtual users, at $0.15/VUH ([Grafana k6 VUH docs](https://grafana.com/docs/grafana-cloud/k6/get-started/vu-hours)). Legal, registration and patent lines are estimates with no sourced figure. **Not included in any total:** an Ethiopian in-country PII store (a contingency if counsel finds that Proclamation 1321/2024 requires localisation; see [14-compliance-data-residency](../14-compliance-data-residency/README.md)). It would mean Tier III colocation such as wingu.africa ETH1 plus hardware, replication and on-site operations. No price was retrieved. As an unsourced planning placeholder, reserve **$20–80k setup plus $3–10k/month** until a colo quote exists.

## People and tooling

The canonical team is **2–3 platform/SRE engineers split follow-the-sun between Ethiopia (UTC+3) and the US**, with product engineers on a single primary rotation. The Google SRE book's 25% on-call rule implies 8 engineers at one site or 6 per site across two for a full two-person rotation ([SRE book ch. 11](https://sre.google/sre-book/being-on-call/)). That is unrealistic at launch, so this budget grows the platform team from 3 to 6 FTE by stage D (see [15-observability-sre](../15-observability-sre/README.md)). The salary figures are **placeholders**: $4,000 loaded per FTE-month in Ethiopia and $18,000 in the US. They show the cost shape only, and the owner must replace them with actual offers. The people lines (including stipends and a fractional security lead) total **$30k (A) → $36k (B) → $35.5k (C) → $60.5k (D) per month**. Tooling costs are already in the stage tables: GitHub, IaC, LaunchDarkly, Datadog, Sentry, incident.io, k6, Vanta, Socket/Snyk, Teleport and the bug bounty. Together they run about **$5k/month at A** and **$31k/month at D**.

## 12-month and 24-month totals

Schedule: months 1–3 at stage A, month 4 at B, months 5–12 at C. In year 2, months 13–18 are at the C/D midpoint and months 19–24 at D. The low and high bands apply a factor to each line by confidence class: high 0.95/1.10, medium 0.80/1.30, low 0.60/1.75, quote 0.60/2.00, placeholder 0.75/1.50. The contingency line is dropped in the low case. One-offs use the explicit ranges above.

| Budget component | 12-month Low | 12-month Expected | 12-month High | 24-month Low | 24-month Expected | 24-month High |
|---|--:|--:|--:|--:|--:|--:|
| Infrastructure & tooling (incl. contingency) | $372,984 | $608,079 | $941,939 | $1,709,998 | $2,654,016 | $3,965,188 |
| People (placeholders) | $307,500 | $410,000 | $615,000 | $795,750 | $1,061,000 | $1,591,500 |
| One-off costs | $58,500 | $101,500 | $168,000 | $93,500 | $171,500 | $283,000 |
| **Total** | **$738,984** | **$1,119,579** | **$1,724,939** | **$2,599,248** | **$3,886,516** | **$5,839,688** |

The bands are wide because most inputs are secondary-source prices applied to modelled volumes. Growth sensitivity matters as much as price: **each month spent at stage D instead of C adds about $175k**. A launch that reaches 1M DAU by month 9 instead of month 19 therefore moves the 12-month expected total toward **$1.8M**. Quotes are the cheapest way to narrow the band. Cloudflare Enterprise, Vercel Enterprise and Cognito volume pricing together cover about **$75k/month at D**, and they are the three largest quote-only or negotiable lines.

## Billing access from Ethiopia (ADR-016) gates every contract

The prototype runs on free tiers because the developer **could not fund a card from Ethiopia** for card-requiring providers ([docs/architecture/ADR.md](../../../docs/architecture/ADR.md), ADR-016). Every recommended vendor bills internationally in USD: AWS, Cloudflare, Vercel, Datadog, Temporal, LaunchDarkly, Vanta, Meta and the SMS aggregators. Ethiopia's amended forex directive now lets banks issue international payment cards ([Addis Standard](https://addisstandard.com/national-bank-amends-forex-directive-allowing-international-payment-cards-easing-fx-account-rules/)), but card limits will not cover $100k+ monthly bills or annual Enterprise prepayments. **This is an open owner decision.** The realistic options are a contracting entity outside Ethiopia with a USD bank account and corporate card, AWS invoicing by wire transfer for a qualifying account (prior knowledge; confirm with AWS), or purchase through a regional reseller. The decision affects cash flow, because annual prepayments front-load roughly **$150–200k** of Cloudflare and Vercel commitments into month 4. It also affects tax and the data-processing contracting party. Resolve it before stage A ends.

## Cost-control levers

The levers are ordered by expected impact at stage D. Savings are estimates.

| Lever | Mechanism | Est. saving at D | Quality trade-off |
|---|---|---|---|
| Negotiate Cognito committed-volume pricing, or split pools | Commit to MAU volume; put consumers in an Essentials pool ($0.015/MAU) and keep Plus for merchants/admins | $12–25k/mo | Essentials lacks Plus threat protection for consumers; keep passkeys and bot defence at the edge |
| Raise DAU/MAU via sessions and passkeys, not OTP | Long-lived refresh sessions plus passkeys cut OTP sends; WhatsApp-first routing keeps SMS at ≤25% | $3–8k/mo | None if session revocation stays correct |
| Cap video length/resolution, default to no autoplay | Stream delivery dominates media cost | $3–6k/mo | Lower video fidelity |
| Datadog sampling and exclusion filters | Index 10–20% of logs, sample RUM replay at 1%, tail-sample traces | $2–4k/mo | Less forensic depth; keep 100% of error and payment logs |
| Aurora provisioned Graviton + Reserved Instances / Savings Plans after 60–90 days | Cover 60–70% of steady baseline ([note 06](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md)) | already assumed (~35%); a further $1–3k/mo with 3-year terms | Commitment lock-in |
| Compute Savings Plans for Fargate; Spot for CI | Standard FinOps practice (not sourced) | $0.5–1k/mo | None |
| Self-hosted Unleash instead of LaunchDarkly | Open-source core, free to self-host ([StackScored](https://www.stackscored.com/pricing/feature-flags/)) | up to $5k/mo | Operational burden; weaker experimentation tooling |
| Annual Enterprise commits priced at stage C, re-tiered at D | Avoid paying D-tier commits during C | $5–10k/mo in year 1 | Overage exposure if growth is faster |
| Hard AI spend cap at the gateway | Gateway budget limits on top of the existing per-user hourly limits | caps the line at budget | Assistant degrades to queued or "try later" under cap |
| Tag everything; AWS Budgets alerts per service/env | Unit-cost visibility from day one | indirect | None |

Two levers are deliberately excluded because they lower quality below the canonical bar: dropping Cloudflare Enterprise to Business (loses path-level waiting room and bot management at launch) and dropping Aurora Global Database (cross-region RPO goes from seconds to hours).

## Open decisions and risks

The budget depends on all six [owner decisions](../00-executive-summary/README.md). The primary region adds 10–30% to AWS lines if af-south-1 is chosen. Ethiopian residency could add the colo contingency. Escrow/payouts could change PCI scope and licensing cost. Vercel versus self-hosting is a quote comparison. Cloudflare versus CloudFront also needs quotes, with the CloudFront flat-rate plans at $1,000–3,500/month for 50–200 TB as the reference ([AWS What's New](https://aws.amazon.com/about-aws/whats-new/2025/11/aws-flat-rate-pricing-plans)). Billing access is above. The largest modelling risks are the DAU/MAU ratio (identity), video adoption (Stream), the OTP channel mix (WhatsApp vs SMS reach in Ethiopia), and AWS data-transfer and node prices that were not retrieved because aws.amazon.com was blocked during research.

## Regenerating the budget

`budget.csv` and the tables above are produced by [`tools/budget.py`](tools/budget.py). Edit the unit prices or stage assumptions in that script, then run `python3 tools/budget.py` from this folder. It rewrites `budget.csv` and prints the Markdown tables to a temporary directory, so you can paste them back here. Keep the CSV and the README tables in sync.

## Sources

Vendor pages (verification status per line in the price list): [Datadog list pricing](https://www.datadoghq.com/pricing/list/) (fetched 2026-12-01), [AWS Cognito pricing](https://aws.amazon.com/cognito/pricing), [AWS Support pricing](https://aws.amazon.com/premiumsupport/pricing), [Temporal pricing](https://temporal.io/pricing), [Vercel Pro plan](https://vercel.com/docs/plans/pro-plan), [Cloudflare Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing), [Meta WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing), [GitHub Actions 2026 pricing](https://resources.github.com/actions/2026-pricing-changes-for-github-actions/), [Grafana k6 VUH](https://grafana.com/docs/grafana-cloud/k6/get-started/vu-hours). Secondary (unverified): [Cloudburn Fargate](https://cloudburn.io/blog/aws-fargate-pricing), [Cloudburn Aurora](https://cloudburn.io/blog/amazon-aurora-pricing), [ClickHouse on Aurora I/O pricing (competitor)](https://clickhouse.com/resources/engineering/aurora-io-costs-flat-pricing-managed-postgres), [Upstash on ElastiCache (competitor)](https://upstash.com/blog/aws-elasticache-pricing-explained-2026-full-cost-breakdown), [Upstash KB on R2](https://upstash.com/kb/cloudflare-r2-pricing-in-2026-storage-operations-and-real-monthly-bills), [apiscout on Stream](https://apiscout.dev/guides/mux-vs-cloudflare-stream-api-2026), [eSMS Africa index](https://esmsafrica.io/sms-pricing), [Textbee Twilio rates](https://textbee.dev/sms-pricing/twilio), [StackScored feature flags](https://www.stackscored.com/pricing/feature-flags/compare/launchdarkly-vs-unleash/), [Vendr Drata](https://www.vendr.com/marketplace/Drata), [Codercops search pricing](https://blog.codercops.com/blog/full-text-search-typesense-meilisearch-algolia-2026), [incident.io pricing blog (vendor)](https://incident.io/blog/incident-io-pricing-roi-vs-pagerduty-vs-opsgenie). Repository: [ADR.md](../../../docs/architecture/ADR.md), [COST_BREAKDOWN.md](../../../docs/infrastructure/COST_BREAKDOWN.md) (superseded $0–$500/month plan). Research notes: [02](../../../note/2026-12-01-production-infrastructure-research/02-topology-cloud-compute.md), [03](../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md), [04](../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md), [05](../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md), [06](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md).
