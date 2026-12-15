# Nodbusiness production infrastructure blueprint

> **New (2026-12-15): start with the staged guide in [`guide/`](guide/README.md).** It covers four budget levels (Zero, Low, Middle, High), Ethiopia / Africa / global from 1,000 users to millions, a recommendation, and a step-by-step course from nodbusiness.vercel.app (staging) to nodbusiness.com (production). The blueprint below is the detailed design of the guide's **Level 3 (High budget)**. It stays valid for that level, and its quality-first framing ("cost never decided a winner") applies to that level only. Status of the guide: Proposed (owner to confirm).

This folder is the production infrastructure and tech-stack blueprint for **nodbusiness.com**, the real, production version of the Nodbusiness application that already exists in this repository (`empire-x`) and runs today as a free-tier prototype and investor demo at nodbusiness.vercel.app. It answers one question: *what infrastructure and stack should nodbusiness.com run on to maximise performance, scalability, security, reliability and real-user satisfaction for a million-user launch across Ethiopia/East Africa, the rest of Africa, the EU/UK and the US?* Every choice was made on **quality first**. Costs are captured beside each choice so the owner can plan a budget, but cost never decided a winner. The design target is a launch spike of about **1M sign-ups within days**, growing to **1M+ daily active users**, with Ethiopia/East Africa as the first market. The blueprint keeps the application's existing shape (Next.js 16 frontend, Express 5 modular-monolith API, PostgreSQL, Redis-compatible cache and queues, Socket.IO) and moves it onto infrastructure that can carry that load.

> **Reference only.** This folder is a standalone blueprint for the future nodbusiness.com production project. It is **not** part of the empire-x project's maintained documentation or decision record, and nothing in empire-x links to it. It synthesises the research notes in [`research-notes/`](research-notes/), reconciled by [`00-canonical-decisions.md`](research-notes/00-canonical-decisions.md). Paths written as `empire-x/...` are citations to the empire-x prototype code as of 2026-12-01, not links. Six decisions are deliberately left open (below); they are not silently chosen anywhere in this folder.

## The final stack in one table

| # | Layer | Choice | Runner-up | Section |
|---|---|---|---|---|
| 02 | Deployment topology | One monorepo, four independently deployed services: `web` (Next.js), `api` (Express modular monolith), `realtime` (Socket.IO), `worker` (BullMQ jobs and schedulers). No microservices. | Single backend process plus a separate frontend | [real/02](real/02-deployment-topology/README.md) |
| 03 | Cloud and regions | AWS for compute and state, Cloudflare Enterprise as the global edge. Active-passive: Multi-AZ primary region plus a warm-standby second region. Multi-account landing zone. **Primary region OPEN** (EU vs af-south-1, decided by latency probe). | Google Cloud | [real/03](real/03-cloud-and-regions/README.md) |
| 04 | Frontend platform | Next.js 16 on Vercel Enterprise, functions pinned to the API region; static shells + Cache Components/PPR + tag revalidation; API called directly at `api.nodbusiness.com` | Self-hosted Next.js on ECS Fargate (OpenNext adapter) | [real/04](real/04-frontend-platform/README.md) |
| 05 | Backend platform | Express 5 on Node 22 LTS (→ 24 LTS), ECS on Fargate, Graviton/ARM, behind an ALB; pre-warmed autoscaling; in-memory state removed | EKS + Karpenter | [real/05](real/05-backend-platform/README.md) |
| 06 | Database | Aurora PostgreSQL I/O-Optimized, Multi-AZ; Serverless v2 for the spike, then provisioned Graviton + Reserved Instances; RDS Proxy; read replicas; `merchant_id` shard key; Aurora Global Database for DR | PlanetScale Postgres (Metal) | [real/06](real/06-database/README.md) |
| 07 | Cache, queues, events | ElastiCache for Valkey (cache, sessions, rate limits, socket adapter) plus a separate non-evicting Valkey for BullMQ; Temporal Cloud for order/payment sagas; Postgres transactional outbox; SQS/EventBridge for fan-out | Inngest; SQS-only | [real/07](real/07-cache-queue-events/README.md) |
| 08 | Realtime | Phase 1: Socket.IO as its own service, WebSocket-only, Valkey Streams adapter, behind a transport interface. Phase 2 (before ~100k concurrent): Cloudflare Durable Objects with WebSocket Hibernation | Ably (managed) | [real/08](real/08-realtime/README.md) |
| 09 | Search | Typesense (Amharic PoC first); Postgres FTS fixed as fallback; pgvector for AI retrieval | Meilisearch Cloud; Algolia | [real/09](real/09-search/README.md) |
| 10 | Storage, media, CDN | Cloudflare R2 (zero egress), presigned direct uploads, Cloudflare Images, Cloudflare Stream, malware scanning on upload | S3 + CloudFront; Mux | [real/10](real/10-storage-media-cdn/README.md) |
| 11 | Identity and auth | Amazon Cognito (Plus); passkeys + MFA mandatory for merchants/admins; WhatsApp OTP first, local Ethiopian SMS fallback, never Twilio for Ethiopian OTP | Auth0 Enterprise / Clerk Enterprise | [real/11](real/11-identity-auth/README.md) |
| 12 | Payments infrastructure | Chapa (+ Telebirr direct), Paystack, M-Pesa Daraja, Flutterwave, Stripe (Connect); hosted checkout keeps PCI at SAQ A; platform never holds customer funds | Adyen for Platforms | [real/12](real/12-payments-infrastructure/README.md) |
| 13 | Security | Cloudflare WAF + Bot Management + API Shield + DDoS; AWS KMS + Secrets Manager; Teleport/SSM; SCPs; signed supply chain; OWASP ASVS 5.0 L2 (L3 auth/payment/admin) | AWS WAF + Shield Advanced | [real/13](real/13-security/README.md) |
| 14 | Compliance and data residency | GDPR/UK GDPR, DSA, AI Act, EAA, Ethiopia PDP 1321/2024 (residency OPEN), Nigeria, Kenya, Egypt, South Africa, US; Vanta + SOC 2 Type II + ISO 27001 | Drata | [real/14](real/14-compliance-data-residency/README.md) |
| 15 | Observability and SRE | OpenTelemetry; Datadog (APM, logs, RUM, synthetics); Sentry; incident.io; SLO 99.95% API availability, p95 read < 300 ms in region | Grafana Cloud + Sentry | [real/15](real/15-observability-sre/README.md) |
| 16 | CI/CD and IaC | GitHub Actions; Terraform/OpenTofu; staging + previews; ECS canary/blue-green; LaunchDarkly; pgroll | Pulumi; Statsig/Unleash; Atlas | [real/16](real/16-cicd-iac/README.md) |
| 17 | Backup and DR | RPO ≤ 5 min, RTO ≤ 1 h; Aurora PITR + AWS Backup cross-region + Global Database; quarterly restore drills | — | [real/17](real/17-backup-dr/README.md) |
| 18 | Capacity and launch | 250 sign-ups/s sustained, 500/s burst; Cloudflare Waiting Room; k6; AWS Enterprise Support + launch event review | Queue-it | [real/18](real/18-capacity-launch-plan/README.md) |
| 19 | Migration from prototype | Strangler-style move; data migration from the current Postgres (host to verify); cut-over runbook; prototype kept as staging/demo | — | [real/19](real/19-migration-from-prototype/README.md) |
| 20 | Infrastructure budget | Line items at four stages, one-off costs, people, 12/24-month totals, `budget.csv` | — | [real/20](real/20-infrastructure-budget/README.md) |
| — | Supporting services | Email: Amazon SES (Resend runner-up). Push: Web Push/FCM. Maps: MapTiler or self-hosted OSM vector tiles (public OSM tile servers are not allowed for production load; Google Maps too costly). AI: an AI gateway (Vercel AI Gateway or self-hosted LiteLLM) over Anthropic/OpenAI, via AWS Bedrock where residency matters. Analytics: PostHog (provisional). | See sections 04, 07, 11 | [real/00](real/00-executive-summary/README.md) |

## Reading order

A decision-maker should read [real/00-executive-summary](real/00-executive-summary/README.md), then the budget in [real/20-infrastructure-budget](real/20-infrastructure-budget/README.md), then the open decisions below. An engineer should add [real/01-current-app-requirements](real/01-current-app-requirements/README.md), which fixes what the existing code demands from any platform, and then read [02](real/02-deployment-topology/README.md) to [10](real/10-storage-media-cdn/README.md) in order, because each layer builds on the topology and region choice before it. Security, compliance and payments reviewers should read [11](real/11-identity-auth/README.md) to [14](real/14-compliance-data-residency/README.md). The people running launch day need [15](real/15-observability-sre/README.md) to [19](real/19-migration-from-prototype/README.md). Every section uses the same layout: purpose, decision, why, alternatives considered, configuration baseline, what changes from the current app, open decisions and risks, cost pointer, sources.

## How `real/` and `recommendation/` differ

**[`real/`](real/)** holds the authoritative decisions, one numbered section per layer. If something is in `real/`, it is the plan. **[`recommendation/`](recommendation/README.md)** mirrors the same section hierarchy but holds *suggestions* that sit around the decisions, filed by type so they can be triaged and assigned: **improvement** (make an adopted choice better), **new-idea** (something not yet in the plan), **caution** (a known trap in an adopted choice), **legal** (an obligation needing counsel or a filing), **patent-risk** (a flag for patent counsel only; no patent search was performed and nothing in this folder is a legal conclusion), **forbidden** (practices that must not happen, such as storing card CVV or serving production maps from public OSM tile servers), and **security** (hardening items). Recommendation files live at `recommendation/<NN-section>/<section-slug>-<type>/<short-slug>.md`, each carrying an ID such as `REC-06-CAUTION-1`, a priority (P0 before launch, P1 within 90 days, P2 later) and status *Proposed* until adopted into `real/`.

## Open decisions for the owner

These six decisions need the owner, counsel or a measurement. The blueprint designs around each one and states the contingency, but it does not choose for the owner.

| # | Decision | What it blocks | How to close it | Where |
|---|---|---|---|---|
| 1 | **Primary region: EU (eu-central-1 Frankfurt / eu-west-3 Paris / eu-south-1 Milan) vs af-south-1 Cape Town.** Ethiopian traffic exits via Djibouti→Marseille, so an EU region may beat Cape Town; no measured Addis Ababa latency exists. | Every regional resource | Latency probe from Ethio Telecom and Safaricom Ethiopia networks (plus Nairobi, Lagos) to each candidate before commit | [03](real/03-cloud-and-regions/README.md) |
| 2 | **Ethiopian data residency** under Personal Data Protection Proclamation 1321/2024 (possible in-country storage requirement; sources conflict) | Where Ethiopian personal data lives; DR region | Ethiopian counsel opinion. Contingency: Ethiopian PII store in a Tier III Addis Ababa colocation (e.g. wingu.africa ETH1) | [14](real/14-compliance-data-residency/README.md) |
| 3 | **Escrow, payouts and FX for Ethiopian merchants** (NBE licensing, birr settlement) | Marketplace payout features | Legal opinion; licensed partner bank or PSP. Existing rule stands: the platform never holds customer funds | [12](real/12-payments-infrastructure/README.md) |
| 4 | **Vercel Enterprise vs self-hosted Next.js** | Frontend hosting contract | Vercel Enterprise quote (private networking, region pinning, African bandwidth rates) | [04](real/04-frontend-platform/README.md) |
| 5 | **Cloudflare vs CloudFront at the edge** (recommended: Cloudflare) | Edge, WAF, media, realtime phase 2 | Cloudflare Enterprise quote; confirm African PoPs, including Addis Ababa | [03](real/03-cloud-and-regions/README.md), [13](real/13-security/README.md) |
| 6 | **Billing method for international cloud contracts from Ethiopia** (ADR-016: card funding from Ethiopia blocked earlier providers) | Every vendor contract | Invoice billing through a foreign entity or a bank-issued international card under the amended NBE forex directive; confirm with AWS, Vercel, Cloudflare | [20](real/20-infrastructure-budget/README.md) |

## Budget at a glance (expected case, USD, indicative)

| Stage | Monthly run-rate |
|---|--:|
| A. Pre-launch / staging | $39.5k |
| B. Launch-spike month | $152.3k |
| C. Steady 100k DAU | $93.4k |
| D. 1M+ DAU | $268.5k |

12-month total: **$0.74M low / $1.12M expected / $1.72M high**. 24-month total: **$2.60M / $3.89M / $5.84M**. These include one-off costs and placeholder people costs. They exclude the optional Ethiopian in-country data store. Cloudflare and Vercel Enterprise are usually paid as annual commitments, about $150–200k due around launch. Full model: [real/20-infrastructure-budget](real/20-infrastructure-budget/README.md), with machine-readable [`budget.csv`](real/20-infrastructure-budget/budget.csv).

## Prices: verify before budget approval

All prices in this folder are **2026 list or indicative prices, mostly taken from secondary sources** (pricing trackers, vendor-authored comparisons), because several vendor pricing pages could not be fetched during research. Every figure is labelled **"verify before budget approval"**, and enterprise items (Vercel Enterprise, Cloudflare Enterprise, Auth0/Clerk at volume, Ably, Typesense HA, LaunchDarkly, Temporal commits) are labelled **"quote required"**. Unit prices are mostly us-east-1; EU regions typically run 10–30% higher and af-south-1 higher still. Capacity figures (sign-ups per second, requests per second, concurrent sockets) are **model estimates, not measurements**, and must be replaced by load-test results. The consolidated budget is in [real/20-infrastructure-budget](real/20-infrastructure-budget/README.md).

## Research notes

The evidence behind every section is in [`research-notes/`](research-notes/): `00-canonical-decisions.md` (reconciled decisions and conventions), `01-current-app-requirements.md` (codebase investigation with repository paths), `02-topology-cloud-compute.md`, `03-data-layer.md`, `04-security-identity-compliance.md`, `05-africa-global-performance-payments.md` and `06-ops-sre-cicd-dr-budget.md`. This folder contains no secrets, credentials, personal data or environment-variable values; configuration is referred to by variable name only, per the repository's never-commit-secrets rule.
