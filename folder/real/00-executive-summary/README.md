# Run Nodbusiness on AWS behind Cloudflare

**Bottom line.** nodbusiness.com should run as **four independently scaled services from one monorepo** (`web`, `api`, `realtime`, `worker`). The Next.js 16 frontend runs on **Vercel Enterprise**. The Express 5 API, the Socket.IO gateway and the job workers run on **Amazon ECS on Fargate (Graviton)** in one Multi-AZ **AWS** primary region with a warm-standby second region. The system of record is **Aurora PostgreSQL I/O-Optimized**, with **ElastiCache for Valkey** for cache and queues, **Temporal Cloud** for order and payment sagas, **Typesense** for search, and **Cloudflare R2/Images/Stream** for media. **Cloudflare Enterprise** sits in front of everything as DNS, WAF, bot defence, DDoS protection, Waiting Room and CDN. This keeps the code the team already wrote: the stack stays Node/TypeScript, raw SQL on Postgres and Redis-protocol queues. It removes the things that make today's prototype unsafe at scale: a single 0.1-CPU instance that sleeps, in-process schedulers, in-memory rate limits and presence, memory-buffered uploads, backups on ephemeral disk, and a frontend that proxies every API call. The design target is **250 sign-ups per second sustained (500/s burst)**, **about 3.5k API requests per second at 1M DAU (load-tested to 7k)** and **about 50k concurrent WebSockets (tested to 100k)**, at **99.95% API availability** and **p95 reads under 300 ms in region**, with **RPO ≤ 5 minutes and RTO ≤ 1 hour**. These capacity figures are model estimates, not measurements. Six decisions remain open for the owner, and the most consequential is where the primary region goes. It must be settled by a latency probe from Ethiopian mobile networks, not by a map.

## The reference architecture puts state in one region and everything else at the edge

Postgres-bound work (sign-up, orders, payments, chat persistence) must run next to the primary database. A cross-continent round trip per query would erase any gain from edge compute ([note 02, Q1](../../../note/2026-12-01-production-infrastructure-research/02-topology-cloud-compute.md)). The edge therefore does only what it is good at: TLS, caching of anonymous HTML and media, WAF and bot scoring, coarse rate limits, the sign-up Waiting Room and, in phase 2, WebSocket termination close to the user. Authentication decisions, authorisation and business rules stay in the backend, as [AGENTS.md](../../../AGENTS.md) requires.

```mermaid
flowchart LR
  subgraph Users["Users: Ethiopia/East Africa · rest of Africa · EU/UK · US"]
    B[Browser / PWA<br/>service worker, Save-Data mode]
  end

  subgraph CF["Cloudflare Enterprise edge (anycast; Djibouti, Mombasa, ... PoPs)"]
    DNS[DNS + TLS]
    WAF[WAF · Bot Management · API Shield · DDoS]
    WR[Waiting Room<br/>sign-up admission]
    CDN[CDN cache]
    IMG[Cloudflare Images]
    STR[Cloudflare Stream]
    R2[(R2 buckets<br/>quarantine → public / private)]
    DO[Durable Objects<br/>WebSocket Hibernation<br/>phase 2]
  end

  subgraph V["Vercel Enterprise"]
    WEB[web: Next.js 16<br/>static shells + PPR<br/>functions pinned to API region]
  end

  subgraph AWSP["AWS primary region (Multi-AZ; EU vs af-south-1 OPEN)"]
    ALB[Application Load Balancer<br/>Cloudflare-only ingress, origin mTLS]
    API[api: Express 5<br/>ECS Fargate ARM]
    RT[realtime: Socket.IO<br/>ECS Fargate ARM]
    WK[worker: BullMQ + schedulers<br/>ECS Fargate ARM]
    PX[RDS Proxy]
    AUR[(Aurora PostgreSQL<br/>I/O-Optimized<br/>writer + readers)]
    VC[(Valkey: cache, sessions,<br/>rate limits, socket adapter)]
    VQ[(Valkey: BullMQ<br/>noeviction, replicated)]
    TS[(Typesense cluster)]
    COG[Amazon Cognito Plus]
    SES[Amazon SES]
    KMS[KMS + Secrets Manager]
  end

  subgraph AWSD["AWS DR region (warm standby)"]
    AURD[(Aurora Global Database<br/>secondary)]
    BK[(AWS Backup<br/>cross-region copies)]
    IAC[Terraform-ready<br/>scaled-down ECS]
  end

  subgraph SaaS["Managed services"]
    TMP[Temporal Cloud<br/>order/payment sagas]
    PSP[Chapa · Telebirr · Paystack ·<br/>M-Pesa · Flutterwave · Stripe]
    MSG[WhatsApp OTP · local SMS ·<br/>Web Push/FCM]
    OBS[Datadog · Sentry · incident.io]
    AIG[AI gateway → Bedrock / Anthropic / OpenAI]
  end

  B --> DNS --> WAF
  WAF -->|nodbusiness.com| WR --> WEB
  WAF -->|api.nodbusiness.com| ALB
  WAF -->|rt.nodbusiness.com WSS| ALB
  WAF -->|media.nodbusiness.com| CDN --> IMG & STR & R2
  B -. phase 2 .-> DO
  WEB -->|server fetch, same region| ALB
  ALB --> API & RT
  API --> PX --> AUR
  WK --> PX
  API --> VC & VQ & TS & COG & KMS
  RT --> VC
  WK --> VQ & TS & SES & MSG & AIG
  API -->|presigned PUT URL| R2
  API <--> TMP
  WK <--> TMP
  TMP --> PSP
  PSP -->|signed webhooks| ALB
  AUR ==>|storage-level replication| AURD
  AUR -.-> BK
  API & RT & WK & WEB -.-> OBS
```

Four hostnames carry the traffic: `nodbusiness.com`/`www` (Vercel), `api.nodbusiness.com` (Cloudflare → ALB → `api`), `rt.nodbusiness.com` (Cloudflare WebSocket proxy → ALB → `realtime`), and `media.nodbusiness.com` (Cloudflare CDN → R2, Images, Stream). Uploads go from the browser straight to R2 with a presigned URL and never pass through Node. Section [02](../02-deployment-topology/README.md) has the service boundaries, and section [03](../03-cloud-and-regions/README.md) has the account and region layout.

## The stack keeps the code and replaces the platform

| Layer | Decision | Runner-up | Section |
|---|---|---|---|
| Topology | `web`, `api`, `realtime`, `worker` from one monorepo; modular monolith, no microservices | Single backend process + separate frontend | [02](../02-deployment-topology/README.md) |
| Cloud/regions | AWS + Cloudflare Enterprise edge; active-passive, Multi-AZ + warm standby; landing zone | GCP | [03](../03-cloud-and-regions/README.md) |
| Frontend | Next.js 16 on Vercel Enterprise, region-pinned; Cache Components/PPR; no `/api` proxying | Self-hosted Next.js on ECS (OpenNext) | [04](../04-frontend-platform/README.md) |
| Backend | Express 5 / Node 22 LTS on ECS Fargate Graviton behind ALB | EKS + Karpenter | [05](../05-backend-platform/README.md) |
| Database | Aurora PostgreSQL I/O-Optimized, Serverless v2 → provisioned + RIs, RDS Proxy, Global Database | PlanetScale Postgres (Metal) | [06](../06-database/README.md) |
| Cache/queue/events | ElastiCache Valkey (evicting) + separate Valkey (noeviction) for BullMQ; Temporal Cloud; outbox | Inngest; SQS-only | [07](../07-cache-queue-events/README.md) |
| Realtime | Socket.IO service (phase 1) → Cloudflare Durable Objects (phase 2) | Ably | [08](../08-realtime/README.md) |
| Search | Typesense + Postgres FTS fallback + pgvector | Meilisearch Cloud; Algolia | [09](../09-search/README.md) |
| Media/CDN | R2 + Cloudflare Images + Stream; presigned uploads; malware scan | S3 + CloudFront; Mux | [10](../10-storage-media-cdn/README.md) |
| Identity | Cognito Plus; passkeys/MFA for merchants and admins; WhatsApp OTP first | Auth0 / Clerk Enterprise | [11](../11-identity-auth/README.md) |
| Payments | Chapa/Telebirr, Paystack, M-Pesa, Flutterwave, Stripe Connect; SAQ A | Adyen for Platforms | [12](../12-payments-infrastructure/README.md) |
| Security | Cloudflare WAF/Bot/API Shield; KMS; Teleport/SSM; signed supply chain; ASVS 5.0 L2/L3 | AWS WAF + Shield Advanced | [13](../13-security/README.md) |
| Compliance | GDPR, DSA, AI Act, EAA, Ethiopia 1321/2024, NDPA, Kenya, Egypt, POPIA, CCPA, COPPA; Vanta | Drata | [14](../14-compliance-data-residency/README.md) |
| Observability | OpenTelemetry → Datadog; Sentry; incident.io | Grafana Cloud + Sentry | [15](../15-observability-sre/README.md) |
| CI/CD/IaC | GitHub Actions; Terraform/OpenTofu; canary on ECS; LaunchDarkly; pgroll | Pulumi; Statsig/Unleash; Atlas | [16](../16-cicd-iac/README.md) |
| Backup/DR | RPO ≤ 5 min, RTO ≤ 1 h; PITR + AWS Backup + Global Database; drills | — | [17](../17-backup-dr/README.md) |
| Launch capacity | 250/s sign-ups (500 burst); Waiting Room; k6; AWS Enterprise Support + event review | Queue-it | [18](../18-capacity-launch-plan/README.md) |
| Migration | Strangler move; data migration; cut-over runbook; prototype stays as staging/demo | — | [19](../19-migration-from-prototype/README.md) |
| Budget | Four stages, one-off costs, people, 12/24-month totals | — | [20](../20-infrastructure-budget/README.md) |

Supporting services: **Amazon SES** for email (Resend runner-up), **Web Push/FCM** for push, **MapTiler or self-hosted OSM vector tiles** for maps (public OSM tile servers are not permitted for production load, and Google Maps is too costly at this volume: after the March 2025 change it gives 10k free Essentials calls per SKU and then about $7 per 1,000 dynamic map loads ([Google Maps Platform](https://developers.google.com/maps/billing/overview/); [StoreRocket, secondary](https://storerocket.io/learn/google-maps-api-pricing))), an **AI gateway** (Vercel AI Gateway or self-hosted LiteLLM) over Anthropic/OpenAI with **AWS Bedrock** where residency matters, and **PostHog** for product analytics (provisional).

## Why this shape wins on quality

**The application is already a modular monolith, and the best-scaling marketplaces stayed that way.** Shopify rejected microservices for a modular monolith with enforced domain boundaries and scaled the data tier with isolated "pods" ([Shopify Engineering](https://shopify.engineering/a-pods-architecture-to-allow-shopify-to-scale); [InfoQ](https://www.infoq.com/news/2019/07/shopify-modular-monolith)). Mercado Libre's roughly 26,000 microservices came with a dedicated internal platform ([Mercado Libre tech blog](https://medium.com/mercadolibre-tech/the-technological-evolution-at-mercado-libre-fb269776a4e8)). The repository's own ADR-002 already chose a modular monolith ([docs/architecture/ADR.md](../../../docs/architecture/ADR.md)). Splitting one codebase into four *deployables* gives independent scaling signals (SSR CPU, DB-bound API latency, WebSocket connection count, queue depth) and separate blast radii, without the distributed-transaction tax that microservices would put on orders and payments.

**AWS has the deepest African footprint of the hyperscalers, and Cloudflare is closest to Ethiopia's actual internet path.** AWS combines a Cape Town region, a Lagos Local Zone, Direct Connect in Nairobi (Sept 2025) and Lagos, and CloudFront PoPs in Nairobi, Lagos, Cairo, Johannesburg and Cape Town ([AWS What's New](https://aws.amazon.com/about-aws/whats-new/2025/09/aws-direct-connect-nairobi); [AWS CloudFront features](https://aws.amazon.com/cloudfront/features/)). It also has the managed Postgres, Valkey, container and DR primitives this stack needs in one private network. Ethiopia is landlocked and exits through Djibouti, where Cloudflare runs a data centre at the Djibouti IXP. Djibouti Telecom peers at France-IX Paris and Marseille, and 52% of Ethiopian speed tests land on Marseille servers at a **149 ms median** ([Cloudflare blog](https://blog.cloudflare.com/curacao-and-djibouti); [France-IX](https://archive.franceix.net/en/events-and-news/press/djibouti-telecom-peers-france-ix-paris-and-marseille-internet-ex/); [SpeedOf.me, consumer data](https://speedof.me/internet-speed/ethiopia)). That is why the primary region is not obviously Cape Town and must be measured.

**Managed state beats self-run state for a small team at launch.** Aurora keeps full Postgres compatibility with the 92 existing raw-SQL migrations, adds managed replicas, PITR and a Global Database path with cross-region RPO measured in seconds ([AWS Aurora docs](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database-disaster-recovery.html)). Valkey is wire-compatible with the Redis client code the app already uses, and it costs about a third less than ElastiCache for Redis OSS on serverless meters ([Upstash, secondary](https://upstash.com/blog/aws-elasticache-pricing-explained-2026-full-cost-breakdown)). Fargate removes cluster operations, the quality dimension most at risk when only two or three SRE engineers exist.

**Africa-first user satisfaction is designed in, not bolted on.** Ethiopia has about 28.6M internet users and a 9 Mbps median fixed speed, Safaricom Ethiopia covers 59% of the population with 4G, and Access Now counts at least 26 shutdowns since 2016 ([DataReportal](https://datareportal.com/reports/digital-2025-ethiopia); [Ecofin](https://www.ecofinagency.com/news-digital/0805-55402-m-pesa-ethiopia-subscriber-base-jumps-120-to-5-2-million); [Access Now](https://www.accessnow.org/region/ethiopia/)). The blueprint therefore serves anonymous pages as cached static shells, resizes every image to AVIF/WebP at the edge, honours `Save-Data`, keeps an offline-capable PWA shell, and sends OTP over WhatsApp authentication messages (about **$0.004 each** in Meta's Rest-of-Africa band) instead of Twilio SMS (about **$0.34 per segment** to Ethiopia) ([Nonito, secondary](https://www.nonito.io/whatsapp-business-api-pricing); [Textbee, secondary](https://textbee.dev/sms-pricing/twilio)). At 1M sign-ups with 1.5 OTPs each, that is roughly $6k instead of $514k.

## Alternatives were rejected for specific failure modes

**Microservices** add distributed failure modes without a platform team to absorb them. **Serverless-first backends** (Lambda, Workers-only) break Socket.IO's long-lived connections, the in-process `sharp` work and the timers, and they put compute far from the Postgres primary. **PaaS hosts** (Render, Fly, Railway) lack the African regions, compliance attestations and enterprise controls that payments need; the repository's own ADR-016 called the current Render/Vercel Hobby setup "not for production". **GCP** is the credible runner-up. Cloud Run and GKE Autopilot are excellent, but africa-south1 is a Tier 2 pricing region (about 20% more per vCPU) and its African edge footprint beyond Johannesburg is thinner in the evidence found ([Cloud Run pricing](https://cloud.google.com/run/pricing)). **Aurora DSQL** was rejected as the primary store because it implements a Postgres subset (no foreign keys, triggers or sequences in the sources reviewed), which would force a schema rewrite. **Multi-region active-active** was rejected at launch because the stated RTO/RPO is met by warm standby at a fraction of the complexity.

## Launch targets that every section is sized against

| Target | Value | Basis |
|---|---|---|
| Sign-up admission | 250/s sustained, 500/s burst; Waiting Room above that | 1M in 24 h at 20× peak ≈ 230/s ([note 06 §4](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md)) |
| DB writes in the spike | ≈ 2.5k/s | 6–10 writes per sign-up |
| Steady API load at 1M DAU | ≈ 3.5k RPS peak; load-test to 7k | 100 calls/user/day, 3× peak factor |
| Concurrent WebSockets | ≈ 50k; test to 100k | Little's Law, 1.2 sockets per concurrent user |
| API availability SLO | 99.95% monthly | [15](../15-observability-sre/README.md) |
| Latency SLO | p95 read < 300 ms in region | Measured at the load balancer |
| Web performance | LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 at p75, segmented by country/ASN | [web.dev](https://web.dev/articles/vitals) |
| Recovery | RPO ≤ 5 min, RTO ≤ 1 h | [17](../17-backup-dr/README.md) |

All capacity values are model estimates. They become real numbers only after the k6 campaign in [18](../18-capacity-launch-plan/README.md).

## What must change in the current app before launch

The current deployment is a free-tier demo: a single Render instance with 0.1 CPU and 512 MB that sleeps after 15 minutes, Vercel Hobby (whose terms prohibit commercial use), free Supabase or Neon Postgres, and free Upstash Redis, at a documented $0/month ([render.yaml](../../../render.yaml); [docs/infrastructure/CURRENT_STATE.md](../../../docs/infrastructure/CURRENT_STATE.md)). The code changes that gate horizontal scale are concrete and small relative to a rewrite. They are listed fully in [01](../01-current-app-requirements/README.md). The P0 items are: move rate limits, presence and other in-memory state into Valkey ([backend/index.ts](../../../backend/index.ts), [backend/routes/messages.ts](../../../backend/routes/messages.ts)); run schedulers only in `worker` with a single leader ([backend/routes/internalJobs.ts](../../../backend/routes/internalJobs.ts)); make Socket.IO WebSocket-only with the adapter always on ([frontend-next/lib/socket.ts](../../../frontend-next/lib/socket.ts)); replace memory-buffered Multer uploads with presigned direct uploads ([backend/middleware/upload.ts](../../../backend/middleware/upload.ts)); stop routing `/api/*` through the Next host and fix the per-request CSP nonce that forces every page dynamic ([frontend-next/next.config.ts](../../../frontend-next/next.config.ts), [frontend-next/proxy.ts](../../../frontend-next/proxy.ts)); turn Redis TLS verification on and fail closed when Redis is unavailable ([backend/lib/redis.ts](../../../backend/lib/redis.ts)); restrict the image optimiser's `remotePatterns`; remove the runtime auto-creation of a public bucket; wire `@sentry/nextjs`; and replace container-disk `pg_dump` backups (TD-022) with Aurora PITR ([docs/operations/TECHNICAL_DEBT.md](../../../docs/operations/TECHNICAL_DEBT.md)).

## Six open decisions remain with the owner

The blueprint does not choose these. Each section designs around them and states the contingency.

1. **Primary region**: EU (Frankfurt, Paris or Milan) vs af-south-1 Cape Town. Run the latency probe from Ethio Telecom and Safaricom Ethiopia networks first. The budget is modelled on eu-central-1, with a +10–30% uplift note for af-south-1. See [03](../03-cloud-and-regions/README.md).
2. **Ethiopian data residency** under Proclamation 1321/2024. It needs Ethiopian counsel. The contingency is an Ethiopian PII store in a Tier III Addis Ababa colocation such as wingu.africa ETH1. See [14](../14-compliance-data-residency/README.md).
3. **Escrow, payouts and FX for Ethiopian merchants** (NBE licensing). The rule that the platform never holds customer funds stands until counsel and the owner decide otherwise. See [12](../12-payments-infrastructure/README.md).
4. **Vercel Enterprise vs self-hosted Next.js**. This depends on the quote. See [04](../04-frontend-platform/README.md).
5. **Cloudflare vs CloudFront at the edge**. Cloudflare is recommended. See [03](../03-cloud-and-regions/README.md) and [13](../13-security/README.md).
6. **Billing method for international cloud contracts from Ethiopia** (ADR-016). See [20](../20-infrastructure-budget/README.md).

## Costs are dominated by data, edge contracts and people, not compute

Compute is a modest line. At us-east-1 Graviton rates (about **$0.032 per vCPU-hour**), the illustrative 1M-DAU fleet of roughly 70 vCPU across `api`, `realtime` and `worker` costs about **$1.7k/month in vCPU** before memory and regional uplift ([Cloudburn, secondary](https://cloudburn.io/blog/aws-fargate-pricing)). The swing items are the Aurora fleet (about **$3.7k/month** at a 32-ACU launch-spike sizing and about **$18.7k/month** at 1M DAU on Serverless v2, both at us-east-1 rates before regional uplift and before switching to reserved provisioned instances; section 20 models its own stage sizings with an EU uplift), Valkey memory (about **$1.2k/month** per 20 GB hot), managed identity at per-MAU rates (Cognito Plus about **$0.02/MAU**, so about $20k/month per million MAU), video delivery (about **$10k/month** for 10M minutes on Stream), observability (about **$10–11k/month** on Datadog), **AWS Enterprise Support from $5k/month**, and contract-priced **Vercel and Cloudflare Enterprise (quote required)**. People cost more than any single service: two to three SRE engineers in a follow-the-sun Ethiopia and US split. One-off launch costs include a pen test ($8–25k), a SOC 2 audit ($12–50k) and compliance tooling ($20–45k/year). Every figure is indicative: **verify before budget approval**. The four-stage budget (pre-launch, launch-spike month, 100k DAU, 1M+ DAU), with 12- and 24-month totals, is in [20-infrastructure-budget](../20-infrastructure-budget/README.md).

**Budget headline (expected case, from section 20):** about $39.5k/month pre-launch, $152.3k in the launch month, $93.4k/month at 100k DAU and $268.5k/month at 1M+ DAU. That is **$1.12M over 12 months** (range $0.74–1.72M) and **$3.89M over 24 months** (range $2.60–5.84M), with every price still to be verified or quoted.

## Conclusion

The decisive insight is that this launch is constrained less by framework speed or cloud brand than by **three things outside the code**: where Ethiopian packets actually go, what Ethiopian law says about where Ethiopian data may live, and whether an Ethiopia-based owner can sign and pay international infrastructure contracts. The architecture is deliberately reversible on the first two. Region-agnostic Terraform, a `merchant_id` shard key and a residency-aware data layout mean a later move to Cape Town or an Addis Ababa colocation is a migration, not a redesign. The third is a business prerequisite that should be closed before any vendor negotiation starts. The fastest path to a safe launch is therefore to run the latency probe, get the counsel opinion and resolve billing in parallel with the P0 code changes, and then rehearse the spike with k6 against the real stack.

## Sources

Research notes (primary evidence for this folder): [00-canonical-decisions](../../../note/2026-12-01-production-infrastructure-research/00-canonical-decisions.md), [01-current-app-requirements](../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md), [02-topology-cloud-compute](../../../note/2026-12-01-production-infrastructure-research/02-topology-cloud-compute.md), [03-data-layer](../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md), [04-security-identity-compliance](../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md), [05-africa-global-performance-payments](../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md), [06-ops-sre-cicd-dr-budget](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md). External sources are cited inline. Vendor case studies and vendor-authored comparisons are marked as such in the section documents; prices from pricing trackers are secondary and unverified. Suggestions outside the adopted decisions are in [../../recommendation/README.md](../../recommendation/README.md).
