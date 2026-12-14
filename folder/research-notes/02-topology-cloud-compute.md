# Production Topology, Cloud Provider, and Compute/Runtime Platform for nodbusiness.com

Research date: 2026-12-01. Scope: deployment topology, cloud choice, frontend hosting, backend compute, framework, edge/gateway, case studies, pricing. Selection criterion: quality (performance, scalability, reliability, security, operability), cost captured for budgeting.

Method note: direct fetches of vercel.com and aws.amazon.com were blocked by this session's network allowlist, so vendor pricing below comes from web-search extracts of the official pages (URLs cited) plus third-party pricing trackers where the official table could not be read. Every price needs re-checking on the live vendor page or calculator before a budget is committed. Items without a source are marked as inference or listed under Gaps.

---

## Q1. Topology: deploy frontend and backend together or separately? Monolith, modular monolith, or microservices? Edge or regional compute?

### Takeaway
Deploy the Next.js frontend and the Express API as **separate, independently scaled deployables**, with the backend kept as a **modular monolith**. Split it into three or four process roles from the same codebase: HTTP API, Socket.IO realtime gateway, and background workers (media, AI, notifications). Do not adopt microservices at this team size. Use **regional compute** for anything that touches Postgres and Redis, and use the **edge only for caching, WAF/bot defence, TLS, and static/ISR delivery**.

### Cited Findings
- Shopify defines a modular monolith as "a system where all of the code powers a single application and there are strictly enforced boundaries between different domains". — [Shopify Engineering, Deconstructing the Monolith](https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity)
- Shopify considered microservices but ruled them out because of the complexity of a distributed system, and chose a modular monolith instead. — [InfoQ, 2019](https://www.infoq.com/news/2019/07/shopify-modular-monolith)
- Shopify's data-tier scaling unit is the "pod": a fully isolated instance of Shopify with its own MySQL, Redis, and memcached and no cross-pod communication. Shopify adopted pods in 2015, when buying a bigger database server stopped being an option. — [Shopify Engineering, Pods architecture](https://shopify.engineering/a-pods-architecture-to-allow-shopify-to-scale)
- At the other extreme, Mercado Libre's Fury platform reportedly runs about 26,000 microservices with about 19,000 deploys/day across three cloud providers. That scale needs a dedicated internal developer platform. — [Komodor podcast with Mercado Libre, 2024-07](https://komodor.com/resources/016-kubernetes-for-humans-podcast-with-marcelo-quadros-juliano-martins-mercado-libre/); [Mercado Libre tech blog](https://medium.com/mercadolibre-tech/the-technological-evolution-at-mercado-libre-fb269776a4e8)
- Vercel's KIKO Milano case study (May 2026) describes static delivery, cached pages, and dynamic compute scaling independently during Black Friday spikes. That is an argument for separating the frontend tier from the API tier. — [Vercel, KIKO Milano](https://vercel.com/customers/how-kiko-milano-scales-for-black-friday)
- Socket.IO's long-polling transport sends several HTTP requests per session, so it needs sticky routing. The Redis adapter only fans out broadcasts between nodes. Both are load-balancing properties that differ from a stateless REST API. — [Socket.IO docs, Using multiple nodes](https://socket.io/docs/using-multiple-nodes)

### Inferences
- **Winner: separate deployables plus a modular-monolith backend.** One Git monorepo (already the case: `backend/`, `frontend-next/`) and one backend codebase with enforced domain boundaries (catalog, orders, payments, chat, AI, media, identity), shipped as distinct services:
  1. `web`: Next.js (SSR/ISR/RSC)
  2. `api`: Express HTTP API (stateless)
  3. `realtime`: Socket.IO gateway (long-lived connections, sticky routing, scaled on connection count, not CPU)
  4. `worker`: queue consumers for media transcoding/thumbnailing, AI assistant jobs, emails/SMS/push, payment webhooks and reconciliation
- **Why not one container for frontend and backend:** the two have different scaling signals (SSR CPU vs API DB-bound latency vs WebSocket connection count) and different release cadences. They also have different blast radii: a memory leak in SSR should not drop chat connections or payment webhooks. A launch spike of about 1M sign-ups mostly hits auth, the sign-up write path, and the landing/storefront render path, and these need independent headroom.
- **Runner-up: a "majestic" monolith (one Node process serving API, sockets, and jobs) with the frontend separate.** It is simpler on day one, but realtime and workers cannot be scaled or protected independently. It is acceptable only if the launch is staged.
- **Not recommended: microservices.** The Mercado Libre and Vinted scale (see Q7) comes with platform teams of their own. For a small team the distributed-systems tax (network failures, distributed transactions across orders and payments, tracing, versioning) lowers reliability rather than raising it.
- **Edge vs regional:** Postgres-bound work (ordering, payments, auth) must run next to the primary database. Edge functions far from the DB add a cross-continent round trip per query. Use the edge for cached HTML/ISR, images, static assets, WAF, rate limiting, geo-routing, and A/B flags only.
- When a single Postgres primary eventually saturates, the Shopify pod model (shard by merchant/tenant) is the proven evolution path for a merchant-storefront product. Design tenant IDs into every table now so that path stays open.

### Gaps
- No primary source found quantifying team size thresholds for microservices; the recommendation is reasoned from case studies rather than a survey (CNCF survey data not retrieved).

---

## Q2. Cloud provider and region strategy (AWS vs GCP vs Azure vs Vercel/Cloudflare + managed vs hybrid); Africa coverage; active-active vs active-passive

### Takeaway
**Winner: AWS as the primary cloud for state and compute.** Add **Cloudflare (Enterprise) or CloudFront as the global edge**, and **Vercel as an optional managed frontend layer** (see Q3). **Runner-up: Google Cloud** (Cloud Run/GKE Autopilot, africa-south1 Johannesburg). AWS has the deepest African footprint of the three hyperscalers: a full region in Cape Town, a Local Zone in Lagos, Direct Connect in Nairobi and Lagos, and CloudFront edges in Africa. At launch, run **one primary region in multi-AZ, active-passive with a warm-standby DR region**, not multi-region active-active. **The primary region should be chosen by measured latency from Addis Ababa, not by geography.** Ethiopian traffic often reaches the internet through Djibouti and Marseille, so an EU region may beat Cape Town for the core audience.

### Cited Findings
**Africa hyperscaler presence**
- AWS has a Local Zone in Lagos, Nigeria. — [TechCabal](https://techcabal.com/?p=105873)
- AWS opened its first Direct Connect location in Kenya (East African Data Centres NBO1, Nairobi) in Sept 2025. — [AWS What's New, 2025-09](https://aws.amazon.com/about-aws/whats-new/2025/09/aws-direct-connect-nairobi)
- AWS added 10/100 Gbps Direct Connect with MACsec in Lagos in Sept 2025. — [AWS What's New, 2025-09](https://aws.amazon.com/about-aws/whats-new/2025/09/aws-direct-connect-100g-expansion-lagos)
- AWS keeps adding current-generation instances to Africa (Cape Town), for example EC2 M8i/C7i in Feb 2026. — [AWS What's New, 2026-02 (M8i)](https://aws.amazon.com/th/about-aws/whats-new/2026/02/amazon-ec2-m8i-m8i-flex-instances-africa-cape-town-regions/); [C7i](https://aws.amazon.com/th/about-aws/whats-new/2026/02/amazon-ec2-c7i-c7i-flex-instances-africa-cape-town-regions/)
- No new full AWS Region in Nairobi or Lagos was found announced as of this search (Dec 2026). — search of AWS What's New, no result
- CloudFront has edge locations in Johannesburg (2018 announcement) and prices South Africa, Kenya, Nigeria, and Egypt as a pricing region. — [AWS What's New 2018-06](https://aws.amazon.com/about-aws/whats-new/2018/06/cloudfront-expands-into-africa); [CloudFront pay-as-you-go pricing](https://aws.amazon.com/cloudfront/pricing/pay-as-you-go)
- Google Cloud's Johannesburg region (africa-south1) has been open to customers since January 2024, with a formal launch in March 2025. — [TechCrunch 2024-01-31](https://techcrunch.com/2024/01/31/googles-first-africa-cloud-region-now-operational/); [Google Cloud blog](https://cloud.google.com/blog/products/infrastructure/heita-south-africa-new-cloud-region)
- A third-party region page lists three africa-south1 zones (a/b/c); no Google-published zone list was retrieved. — [Northflank](https://northflank.com/cloud/gcp/regions/africa-south1)
- Cloud Run classes africa-south1 as a **Tier 2** pricing region, about 20% more per vCPU than Tier 1. — [Cloud Run pricing](https://cloud.google.com/run/pricing); [Cloud Run cost optimization](https://docs.cloud.google.com/run/docs/tips/services-cost-optimization)
- Azure South Africa North (Johannesburg) has had Availability Zones since Oct 2021 and is paired with South Africa West. — [Azure update](https://azure.microsoft.com/pt-br/updates/south-africa-north-availability-zones-now-generally-available/); [Azure regions list](https://learn.microsoft.com/azure/reliability/regions-list)

**Ethiopia/East Africa network reality**
- Cloudflare notes that African traffic often hairpins through European hubs (Marseille, Paris, London, Lisbon, Frankfurt, Amsterdam), which adds latency. — [Cloudflare blog, African traffic growth](https://blog.cloudflare.com/african-traffic-growth-and-predictions-for-the-future/)
- Djibouti is the gateway for landlocked Ethiopia. Cloudflare has a Djibouti data centre at the Djibouti IXP. — [Cloudflare blog, Curaçao and Djibouti](https://blog.cloudflare.com/curacao-and-djibouti)
- Djibouti Telecom peers at France-IX Paris and Marseille. — [France-IX press](https://archive.franceix.net/en/events-and-news/press/djibouti-telecom-peers-france-ix-paris-and-marseille-internet-ex/)
- Consumer speed tests report a median latency of 149 ms for Ethiopia. The most common test server was in Marseille (52%). — [SpeedOf.me Ethiopia](https://speedof.me/internet-speed/ethiopia) (consumer data; indicative only)
- A third-party directory lists a Cloudflare location in Addis Ababa (unverified against Cloudflare's own list). — [getdeploying.com](https://getdeploying.com/datacenters-in-ethiopia)
- Cloudflare has had a Mombasa, Kenya data centre since 2015. — [Cloudflare blog](https://blog.cloudflare.com/mombasa-kenya-cloudflares-43rd-data-center/)

**Ethiopia-local hosting**
- wingu.africa inaugurated a Tier III colocation data centre (ETH1) at Ethio ICT Park, Addis Ababa, in June 2023 (about $50M). It hosts Ethiopia's first internet exchange. — [DCD](https://datacenterdynamics.com/en/news/winguafrica-inaugurates-ethiopia-data-center); [PeeringDB](https://www.peeringdb.com/fac/13445)
- Raxio ET1 is a carrier-neutral Tier III facility near Addis (listed as 800 racks, 3 MW). Its 2025 status conflicts across sources: Addis Fortune (May 2025) lists Raxio as still under construction. — [DataCenterMap](https://datacentermap.com/ethiopia/addis-ababa/raxio-ethiopia); [Addis Fortune](https://addisfortune.news/?p=30399)
- wingu.africa has broken ground on a hyperscale site near Addis (22 MW planned; not confirmed built). — [Capacity Media](https://capacitymedia.com/article/29otcvon80h8p2a9k0qv4/news/wingu-africa-breaks-ground-on-hyperscale-data-centre-in-ethiopia)
- These are colocation facilities; no hyperscaler region or managed-cloud offering in Ethiopia was found. — [CIO.com](https://www.cio.com/article/3606782/ethiopia-south-africa-data-centres-expand-sub-sahara-cloud-options.html)

### Inferences
- **Winner, AWS.** It combines:
  - the strongest African footprint (Cape Town region, Lagos Local Zone, Direct Connect in Nairobi and Lagos, CloudFront edges)
  - the broadest managed portfolio for this stack (Aurora/RDS Postgres, ElastiCache/MemoryDB, ECS/EKS, S3, MediaConvert, Bedrock for the AI assistant)
  - mature multi-region DR primitives
  - the support tiers described in Q8
- **Runner-up, GCP.** Cloud Run and GKE Autopilot are the most operable container platforms of the three, and africa-south1 is in Johannesburg. However, Tier 2 pricing applies there, the African edge/interconnect footprint beyond Johannesburg is thinner in what was found, and the Africa-specific managed-service catalogue is less proven.
- **Azure** is viable (Johannesburg with AZs) but offers no differentiator for a Node/Postgres/Redis stack. It was not prioritised.
- **"Vercel/Cloudflare + managed services" (no hyperscaler)** was rejected as the primary state plane. A launch spike of 1M sign-ups with payments needs a Postgres primary, Redis, queues, and object storage, all in one private network with strong IAM and audit.
- **Hybrid (recommended pattern):** AWS for state and compute, Cloudflare or CloudFront at the edge, and optionally Vercel for the Next.js tier.
- **Region choice (needs measurement before commitment):**
  - Candidate A: **eu-central-1 Frankfurt, eu-west-3 Paris, or eu-west-1 Ireland as primary.** This serves EU/UK well, US acceptably, and likely Ethiopia well because of the Djibouti–Marseille route. Paris is the AWS region closest to Marseille, but its proximity advantage is an inference to verify.
  - Candidate B: **af-south-1 Cape Town as primary.** This is best for Southern Africa, but East African traffic may still hairpin via Europe to reach South Africa.
  - Action: run RIPE Atlas or RUM probes from Ethio Telecom and Safaricom Ethiopia ASNs and from Nairobi and Lagos to each candidate before choosing. **This is a product/infra decision to surface, not silently choose.**
- **Data residency:** if Ethiopian law requires in-country storage of certain personal data, only colocation (wingu/Raxio) can satisfy it today. Flag for the compliance research track.
- **Active-passive at launch (winner):**
  - Primary region: multi-AZ (3 AZs) for Postgres (Aurora or RDS Multi-AZ), Redis (replicated, multi-AZ), and ECS tasks spread across AZs.
  - Secondary region: warm standby with a cross-region read replica or Aurora Global Database, S3 cross-region replication, and infrastructure-as-code ready to scale. Documented RTO/RPO targets.
  - The stateless edge tier is global and therefore active-active by nature.
- **Runner-up for later:** active-active compute with region-local read replicas and a single write primary. Do not attempt multi-primary Postgres at launch.

### Gaps
- An official, current AWS af-south-1 AZ count and the list of services missing there could not be fetched (aws.amazon.com blocked). Verify on the AWS Regional Services List.
- No measured RTT from Addis Ababa to Cape Town, Johannesburg, Frankfurt, or Paris was found. This is a critical gap.
- Microsoft/G42 Kenya region status: no 2026 result found.
- The status of a Cloudflare Addis Ababa PoP is unverified. Check cloudflare.com/network.
- CloudFront PoPs in Nairobi and Lagos were not confirmed from primary sources in this pass.

---

## Q3. Frontend hosting (Vercel Enterprise vs self-hosted Next.js on AWS vs Cloudflare Workers/OpenNext vs Netlify) and rendering strategy

### Takeaway
**Winner: Vercel Enterprise**, with function region(s) pinned to the same AWS region as the API and private connectivity to it. It is the highest-quality, lowest-ops way to run App Router features (ISR, Cache Components/PPR, image optimization, rolling releases, firewall) at spike scale. **Runner-up: self-hosted Next.js (standalone `next start`) on ECS Fargate behind CloudFront or Cloudflare.** Next.js 16.x officially supports all features on a Node server, including Cache Components, provided a shared cache handler (Redis) is wired up for multi-instance consistency. Cloudflare Workers via OpenNext and Netlify are credible but third.

### Cited Findings
- Next.js 16.2 introduced a **stable Adapter API**, built with OpenNext, Netlify, Cloudflare, AWS Amplify, and Google Cloud. — [Next.js blog, Next.js across platforms, 2026-03-25](https://nextjs.org/nextjs-across-platforms)
- The same official post (March 2026) said the adapters for Netlify, Cloudflare, and AWS via OpenNext were "in active development" with releases expected later in 2026. A later third-party guide calls the OpenNext AWS path production-ready. Treat the AWS adapter's maturity as needing verification. — [Next.js blog](https://nextjs.org/nextjs-across-platforms); [DEV guide](https://dev.to/mr_manushukla/self-host-nextjs-without-vercel-in-2026-a-production-guide-to-the-stable-adapter-api-3ll6)
- The Next.js deployment guide says a single `next start` process handles every feature, including Cache Components. A shared cache is required for consistency across instances on serverless/multi-instance platforms. — [Next.js docs, Deploying to platforms](https://www.nextjs.org/docs/app/guides/deploying-to-platforms); [docs v16.3.8](https://unpkg.com/next@16.3.8/dist/docs/01-app/02-guides/deploying-to-platforms.md)
- Vercel case studies at e-commerce scale:
  - KIKO Milano (May 2026): eliminated 3 weeks of Black Friday infrastructure prep — [Vercel](https://vercel.com/customers/how-kiko-milano-scales-for-black-friday)
  - Ramp (Feb 2026): 100% uptime through 100x traffic surges — [Vercel](https://vercel.com/blog/how-ramp-kept-100-uptime-through-100x-traffic-surges-on-vercel)
  - Helly Hansen: LCP 30% better after migration — [Vercel](https://vercel.com/blog/how-helly-hansen-migrated-to-vercel-and-drove-80-black-friday-growth)
  - Elkjøp: over $1B digital revenue on Next.js/Vercel — [Vercel](https://vercel.com/blog/elkjops-digital-transformation-with-next-js-and-vercel)
  - All are vendor-authored claims.
- Vercel Pro is a $20/month platform fee that includes 1 deploying seat and $20 of usage credit. Additional Owner/Member seats are $20/month. Usage beyond credit is billed on demand. Spend notifications default to $200 per cycle. — [Vercel Pro plan docs](https://vercel.com/docs/plans/pro-plan); [Vercel pricing](https://vercel.com/pricing)
- Vercel overage rates start at **$0.15/GB Fast Data Transfer** and **$2 per million Edge Requests**, both region-dependent "starting at" figures. A third-party guide cites Active CPU at about $0.128/hour. — [Vercel pricing](https://vercel.com/pricing); [Schematic](https://schematichq.com/blog/vercel-pricing)
- Cloudflare Workers Paid costs $5/month base and includes 10M requests plus 30M CPU-ms. Overage is **$0.30 per additional million requests** and **$0.02 per additional million CPU-ms**. — [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/); [Cloudflare rates](https://www.cloudflare.com/en-ca/rates/)
- Netlify has shipped Next.js adapter work on the new API. — [Netlify blog](https://www.netlify.com/blog/the-next-js-adapter-api-just-shipped-here-s-what-comes-next)

### Inferences
- **Why Vercel wins on quality:** it is first-party for Next.js, so new App Router, Cache Components, and PPR behaviours land there first. It offers globally distributed ISR/data cache and tag revalidation without operating Redis cache handlers, plus instant rollback, rolling releases, preview environments, a built-in firewall/attack mode, and proven spike stories.
  - **Key risk 1:** SSR functions calling the AWS API over the public internet add latency. Mitigate by pinning the function region next to the API region and using Vercel's private networking option (Secure Compute on Enterprise; verify the current product name and price).
  - **Key risk 2:** bandwidth billing at $0.15/GB+ means **media (product images, video, uploads) must not be served through Vercel**. Serve media from S3 + CloudFront or Cloudflare (R2/Images).
- **Runner-up, self-hosted Next.js on ECS Fargate:** this keeps SSR in the same VPC as the API (sub-millisecond to the API, which matters for RSC waterfalls). It is one vendor, one IAM, and one bill, and lowest egress with CloudFront flat-rate plans. The cost is owning the cache handler (Redis), ISR invalidation fan-out, image optimisation, build/deploy pipelines, and skew protection. Choose this if Vercel's African edge coverage, data-processing terms, or bandwidth costs prove unfavourable.
- **Cloudflare Workers (OpenNext):** best raw edge footprint in Africa. However, the Workers runtime is not full Node, SSR would sit far from the Postgres primary, and the adapter's maturity was "in development" per Next.js in March 2026. It is third choice for this stack.
- **Netlify:** viable, but no differentiator over Vercel for Next.js.
- **AWS Amplify Hosting:** a simpler managed alternative on AWS, but historically lags on Next.js feature support (not verified in this pass).
- **Rendering strategy (applies to either host):**
  - Public storefronts, product pages, category/feed landing pages, merchant profiles: **static shell + Cache Components/PPR** with `use cache` and cache tags. Revalidate on merchant edit (tag revalidation) rather than time-based ISR alone. Serve anonymous HTML from the CDN.
  - Personalised bits (cart count, auth state, recommendations, prices with promotions): stream as dynamic holes inside the PPR shell, or fetch client-side.
  - Authenticated dashboards (merchant builder, orders, chat): dynamic SSR or client-rendered. Use no CDN HTML caching. Cache API responses in Redis.
  - Feeds: SSR the first page for LCP/SEO and paginate client-side via the API. Never cache personalised feeds at the CDN.
  - Images: next/image with a CDN-backed loader (CloudFront/Cloudflare Images) and AVIF/WebP. This is critical for low-bandwidth East African mobile users.
  - Keep JS bundles small (RSC by default, client components only where interactive). Mobile networks in Ethiopia (about 149 ms median RTT) punish waterfalls.

### Gaps
- Vercel Enterprise pricing is contract-only and not public. Vercel's per-region bandwidth price for Africa (Cape Town/Johannesburg) could not be fetched (vercel.com blocked).
- Whether Vercel has a Cape Town function region in 2026, and its African CDN PoP list, were not verified.
- OpenNext AWS/Cloudflare adapter GA status as of Dec 2026 was not confirmed from opennext.js.org.

---

## Q4. Backend compute (EKS/GKE Autopilot vs ECS Fargate/Cloud Run/App Runner vs Lambda vs PaaS); Socket.IO and autoscaling implications

### Takeaway
**Winner: Amazon ECS on Fargate (Graviton/ARM)**, with separate services for `api`, `realtime`, and `worker`, an ALB in front of `api` and `realtime`, and ElastiCache/Valkey for the Socket.IO adapter, sessions, rate limits, and BullMQ-style queues. **Runner-up: EKS (with Karpenter)**, once there is a dedicated platform team or a need for service mesh or multi-cloud portability. On GCP the equivalents are Cloud Run (API/workers) plus GKE Autopilot (realtime). Lambda and PaaS (Render/Fly/Railway) are not recommended for this workload at 1M+ DAU.

### Cited Findings
- **Fargate** bills per second with a one-minute minimum. In us-east-1, Linux x86 is about **$0.04048 per vCPU-hour** and Linux ARM/Graviton about **$0.03238 per vCPU-hour** (about 20% cheaper; third-party trackers citing March 2026 prices). — [Cloudburn, 2026](https://cloudburn.io/blog/aws-fargate-pricing); [FactualMinds calculator](https://www.factualminds.com/tools/aws-fargate-pricing-calculator/); official page: [AWS Fargate pricing](https://aws.amazon.com/fargate/pricing/)
- Other regions are typically 10–30% above us-east-1 (third-party estimate). No af-south-1 Fargate price was retrievable; a Cape Town SKU exists (`AFS1-Fargate-vCPU-Hours:perCPU`). — [Cloudburn](https://cloudburn.io/blog/aws-fargate-pricing); [Vantage CUR](https://cur.vantage.sh/aws/amazonecs/afs1-fargate-vcpu-hours:percpu)
- **EKS** control plane: **$0.10 per cluster-hour** (about $73/month) on standard support and **$0.60 per cluster-hour** (about $438/month) on extended support. Worker nodes are billed separately. — [AWS Containers blog](https://aws.amazon.com/blogs/containers/amazon-eks-extended-support-for-kubernetes-versions-pricing); [EKS pricing](https://aws.amazon.com/eks/pricing/)
- **Cloud Run** instance-based billing charges for the entire instance lifetime with no per-request fee. The Tier 1 rate is about $0.000018 per vCPU-second, Tier 2 (incl. africa-south1) about $0.0000216 per vCPU-second (extracted from a partially garbled table; verify). Flexible CUDs apply. — [Cloud Run pricing](https://cloud.google.com/run/pricing); [Cloud Run CUD](https://docs.cloud.google.com/run/cud)
- **Socket.IO at scale:**
  - Sticky sessions are required when HTTP long-polling is enabled.
  - The Redis adapter relays broadcasts and room events across nodes but does not remove the need for stickiness. — [Socket.IO, Using multiple nodes](https://socket.io/docs/using-multiple-nodes); [Ably on scaling Socket.IO](https://ably.com/topic/scaling-socketio)
  - The Redis Streams adapter gives at-least-once delivery, vs at-most-once for pub/sub (vendor source). The claim in one vendor comparison that the classic Redis adapter "does not support" a sticky setup appears garbled. The Socket.IO compatibility table concerns *connection-state recovery*; verify against the docs. — [Ably comparison](https://ably.com/compare/ably-vs-socketio/scaling)
  - ALB supports WebSockets and cookie-based target-group stickiness for Socket.IO on ECS. — [websocket.org ALB guide](https://websocket.org/guides/infrastructure/aws/alb/)

### Inferences
- **Why ECS Fargate over EKS for this team:**
  - No control plane, node AMIs, or cluster upgrades to operate, and no extended-support trap.
  - Native ALB and CloudWatch integration and per-task IAM roles.
  - Service autoscaling on CPU, memory, or ALB request count, and a custom metric (active connections) for `realtime`.
  - Operability is the quality dimension most at risk for a small team at launch.
- **When EKS wins:** many services, a need for Karpenter bin-packing on Spot/Graviton at large steady-state scale (cheaper than Fargate at high utilisation), service mesh, KEDA queue-driven autoscaling, or a multi-cloud strategy.
- **Lambda: rejected for the core.** Socket.IO needs long-lived TCP connections. API Gateway WebSockets would force a rewrite away from Socket.IO semantics. Cold starts and per-invocation DB connections need RDS Proxy. Lambda remains fine for glue (S3 upload triggers, image thumbnails, scheduled jobs).
- **App Runner:** simpler than ECS but less control (VPC/ALB features, WebSocket support historically limited). Not recommended for `realtime`.
- **PaaS (Render/Fly/Railway): rejected at this scale.** Concerns: support/SLA, compliance attestations, limited African regions, and the enterprise controls needed for payments. This is inference; no 2026 SLA comparison was retrieved.
- **Socket.IO design:**
  - Prefer `transports: ['websocket']` (WebSocket-only, no polling) on modern clients. This makes stickiness unnecessary for the upgrade handshake.
  - Still enable ALB cookie stickiness as a fallback.
  - Use the Redis Streams adapter (or sharded pub/sub on Valkey/Redis 7+) for cross-node fan-out.
  - Use ALB deregistration delay and connection draining during scale-in, plus client reconnect with backoff and missed-message replay from Postgres (chat history is source of truth).
  - Scale `realtime` on connections per task (for example 5–10k per 1 vCPU/2 GB task, to load-test) rather than CPU.
  - At 1M DAU with, say, 10–20% concurrently connected, plan for 100–200k concurrent sockets → roughly 20–40 realtime tasks. **This estimate must be validated by load test.**
- **Launch-spike autoscaling:**
  - Pre-scale (scheduled scaling) ahead of the launch moment.
  - Set ECS minimum task counts high for launch day.
  - Request Fargate vCPU quota increases in advance (account-level quota).
  - Put sign-up behind a queue/waiting room at the edge (Cloudflare Waiting Room or a CloudFront-based equivalent) so the DB is protected.
  - Make email/SMS verification asynchronous via workers.
  - Pre-warm the ALB through an AWS support case if the spike is extreme (historical practice; verify current guidance).

### Gaps
- Official af-south-1 and eu-central-1 Fargate prices and Fargate memory (GB-hour) prices were not retrievable. Use the AWS Pricing Calculator.
- GKE Autopilot pricing was not retrieved.
- Current ALB WebSocket idle timeout defaults and the pre-warming policy were not verified.

---

## Q5. Backend framework: keep Express vs Fastify/NestJS/Hono vs Go

### Takeaway
**Winner: keep Express (move to Express 5 if not already), harden it, and scale horizontally.** **Runner-up: incremental Fastify** for specific hot paths (feed reads, product search) via a strangler pattern. Do not rewrite in Go or NestJS before launch. Framework overhead is a small share of request latency in a DB- and IO-bound marketplace, and rewrite risk to auth, payments, and validation code is large.

### Cited Findings
- Fastify's benchmark harness is published and maintained by the Fastify project (vendor-run). — [fastify/benchmarks](https://github.com/fastify/benchmarks); [fastify.dev/benchmarks](https://www.fastify.dev/benchmarks/)
- Throughput results vary widely by harness and hardware:
  - Node 22 "hello" route (autocannon, 50 connections): about 8,400 req/s for Express 4 vs about 42,500 req/s for Fastify 5. — [DEV, Fastify 5 vs Express 4](https://dev.to/devforgedev/i-benchmarked-fastify-5-vs-express-4-on-the-same-api-here-are-the-numbers-cfk)
  - Better Stack measured about 20,309 req/s for Express vs about 114,195 req/s for Fastify. — [Better Stack](https://betterstack.com/community/guides/scaling-nodejs/fastify-express/)
  - Encore (Oct 2026, 150 workers): Fastify about 62k req/s, Hono about 71k req/s. — [Encore](https://encore.dev/articles/nestjs-vs-fastify-vs-hono)
  - Results are hello-world microbenchmarks and conflict in absolute numbers; Fastify and Hono swap places depending on the test.
- Hono's advantages are framed around startup time and memory footprint (edge/serverless) more than raw Node throughput. — [Better Stack comparison](https://betterstack.com/community/comparisons/fastify-vs-express-vs-hono)

### Inferences
- A 4–5x hello-world gap does not translate to production. Real endpoints spend most of their time in Postgres, Redis, external payment, and AI calls and in JSON serialization. Horizontal scaling on Fargate removes per-process throughput as a constraint, at modest cost (see Q8).
- Higher-leverage performance work than a framework swap:
  - connection pooling (PgBouncer/RDS Proxy)
  - query/index tuning
  - Redis caching of hot reads
  - response compression at the edge
  - schema-based serialization
  - moving heavy work (media, AI) to workers
  - Node cluster/one-process-per-vCPU sizing
- Fastify is the natural migration target if needed later: Express-compatible ecosystem via `@fastify/express`, JSON-schema validation and serialization, and the same TypeScript. It can be adopted per route or service.
- NestJS adds structure, not speed (it can run on Express or Fastify). Its value is module boundaries, which the modular-monolith approach can enforce more cheaply.
- Go would improve per-core efficiency and memory for `realtime`. However, it would split the team's language, duplicate typed contracts and validation, and stall launch. Revisit only for a specific hotspot (for example, a dedicated realtime gateway at multi-million concurrent connections).

### Gaps
- No TechEmpower Round 23+ figures were retrieved in this pass. Real-route benchmarks of this codebase are needed (load test the actual sign-up, feed, and checkout endpoints).

---

## Q6. API gateway, load balancing, and edge layer

### Takeaway
**Winner: Cloudflare Enterprise as the global edge** (DNS, TLS, WAF, bot management, DDoS, rate limiting, Waiting Room, CDN for HTML, images, and media), then **AWS ALB** → ECS services. **Runner-up: CloudFront + AWS WAF + Shield Advanced** (a single vendor, with the new flat-rate plans). No separate API Gateway product is needed. ALB path routing plus application-level auth and rate limiting (Redis) covers it.

### Cited Findings
- Cloudflare runs data centres in Djibouti (the gateway for Ethiopia) and Mombasa, and positions local PoPs to keep traffic local and resilient to cable cuts. — [Cloudflare Djibouti](https://blog.cloudflare.com/curacao-and-djibouti); [Cloudflare Mombasa](https://blog.cloudflare.com/mombasa-kenya-cloudflares-43rd-data-center/)
- **CloudFront flat-rate plans (launched Nov 2025)** bundle CDN, WAF, DDoS, and transfer with no overages:
  - Free $0/month
  - Pro $15/month
  - Business $200/month (125M requests / 50 TB)
  - Premium $1,000/month (500M requests / 50 TB), with higher levels of $1,450 (75 TB), $2,250 (125 TB), and $3,500 (200 TB)
  - Custom pricing above 6B requests or 600 TB/month
  - Sources: [AWS What's New 2025-11](https://aws.amazon.com/about-aws/whats-new/2025/11/aws-flat-rate-pricing-plans); [CloudFront flat-rate docs](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html); [AWS Pricing Plan Manager](https://docs.aws.amazon.com/PricingPlanManager/latest/UserGuide/plans.html)
- **CloudFront pay-as-you-go** includes 1 TB/month free. South Africa/Kenya/Nigeria first-tier transfer is about $0.110/GB per third-party trackers, but another source says $0.140/GB. These conflict, and the official table could not be read cleanly. — [CloudFront pricing](https://aws.amazon.com/cloudfront/pricing/pay-as-you-go); [egresscost.com, verified 2026-06](https://egresscost.com/aws/cloudfront-pricing)
- **ALB** costs $0.0225 per ALB-hour (US East) plus LCU usage, at about $0.008 per LCU-hour (secondary source). Partial hours bill as full hours. — [AWS ELB pricing](https://aws.amazon.com/elasticloadbalancing/pricing/); [CloudZero](https://www.cloudzero.com/blog/aws-alb-pricing/); [TechTarget](https://searchaws.techtarget.com/definition/application-load-balancer)

### Inferences
- **Why Cloudflare wins for this audience:** it has a dense African PoP presence, including Djibouti on Ethiopia's international path. It also provides mature bot management and Waiting Room, which matter for a 1M sign-up spike, one control plane for DNS, WAF, and rate limits across Vercel and AWS origins, and R2/Images with zero egress fees for media.
  - Trade-off: a second vendor in the request path and TLS termination outside AWS. Mitigate with origin mTLS (Authenticated Origin Pulls) and locking the ALB security group to Cloudflare IPs.
  - Trade-off: Vercel's own edge in front of Cloudflare creates double-CDN complexity. If Vercel hosts the frontend, use Cloudflare for DNS/WAF in a mode Vercel supports, or put Cloudflare only in front of API and media hostnames. Verify Vercel's current guidance on proxying.
- **Why CloudFront is the runner-up:** single-vendor operability, flat-rate predictability, Shield/WAF integration, and the Johannesburg edge. Pick it if minimising vendors outranks African edge density.
- **Hostname layout:**
  - `nodbusiness.com` and `www`: Vercel (or the self-hosted web service)
  - `api.nodbusiness.com`: edge → ALB → `api`
  - `rt.nodbusiness.com`: edge (WebSocket proxying) → ALB → `realtime`
  - `media.nodbusiness.com`: CDN → S3 (signed uploads direct to S3/R2, never through the API)
- Auth and authorization stay in the backend (per AGENTS.md). The edge enforces only coarse rate limits, bot scores, and geo rules.

### Gaps
- Cloudflare Enterprise pricing is contract-only and not public; no quote available.
- Cloudflare's official list of African cities (Addis Ababa, Nairobi, Lagos) was not fetched from cloudflare.com/network.
- AWS Shield Advanced price ($3,000/month historically) was not re-verified for 2026.

---

## Q7. Case studies: how large marketplaces and social-commerce platforms structure infrastructure

### Takeaway
Successful marketplaces started as (and many remain) monoliths or modular monoliths scaled by data partitioning. Shopify is a modular monolith on pods. Microservice-heavy shapes (Mercado Libre, about 26k services) arrived only alongside large internal platform teams. Vinted runs hybrid bare-metal plus cloud Kubernetes at very high request rates. The pattern to copy is the modular monolith, tenant-sharding-ready data, and a strong deploy pipeline.

### Cited Findings
- **Shopify:** a modular monolith with enforced domain boundaries; pods (isolated MySQL, Redis, memcached per pod; more than a hundred pods) for horizontal scale; microservices explicitly rejected. — [Shopify pods](https://shopify.engineering/a-pods-architecture-to-allow-shopify-to-scale); [Deconstructing the monolith](https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity); [InfoQ](https://www.infoq.com/news/2019/07/shopify-modular-monolith)
- **Vinted:** Kubernetes on about 2,000 physical servers across 6 data centres and multiple regions (job listing), with a hybrid design pairing public cloud and bare metal. A DevOpsDays Vilnius 2026 talk cites more than 300,000 external requests/second to core services and more than 5,000 deployments/day. — [Vinted careers](https://careers.vinted.com/jobs/j/4488579101); [Vinted SRE listing](https://careers.vinted.com/jobs/j/4580612101); [DevOpsDays Vilnius 2026](https://talks.devopsdays.org/devopsdays-vilnius-2026/talk/JQAJ7P/)
- **Mercado Libre:** internal developer platform "Fury" abstracting multiple clouds; moved to Amazon EKS; about 26,000 microservices and about 19,000 deploys/day (2024). — [Mercado Libre tech blog](https://medium.com/mercadolibre-tech/the-technological-evolution-at-mercado-libre-fb269776a4e8); [AWS case study](https://aws.amazon.com/solutions/case-studies/mercado_livre_fury/); [Komodor podcast 2024-07](https://komodor.com/resources/016-kubernetes-for-humans-podcast-with-marcelo-quadros-juliano-martins-mercado-libre/)
- **Jumia:** moved its data platform from Hadoop to AWS serverless with AWS Professional Services (Dec 2024 blog). Q4 2025 results credit renegotiated vendor agreements, including cloud infrastructure, for cost-per-order improvements. — [AWS Big Data blog](https://aws.amazon.com/blogs/big-data/jumia-builds-a-next-generation-data-platform-with-metadata-driven-specification-frameworks); [Jumia Q4 2025 results](https://s205.q4cdn.com/370993272/files/doc_financials/2025/q4/Jumia4Q25_53548.pdf)
- **Next.js/Vercel at e-commerce scale:** KIKO Milano, Helly Hansen, Elkjøp, PAIGE, Ledger, Ramp (vendor case studies; see Q3). — [Vercel customers](https://vercel.com/case-studies)

### Inferences
- An African e-commerce leader (Jumia) runs on AWS, which supports AWS as a credible platform for the African market. Jumia's public detail is data-platform-specific, though.
- Etsy (a PHP monolith on GCP) and Instagram-era (a Django monolith plus Postgres sharding) are commonly cited monolith-at-scale examples, but **no source was retrieved in this pass**, so they should not be cited in the final report without verification.

### Gaps
- Etsy and Instagram architecture sources were not retrieved.
- Jumia's application-tier (non-data) hosting details were not found.

---

## Q8. Pricing summary (2026 list prices, for budgeting)

### Takeaway
At launch scale the compute line items (Fargate, ALB, EKS control plane) are modest, in the low thousands of USD per month. The dominant costs will be the managed database (Aurora/RDS), Redis, data transfer/CDN, AI inference, an AWS Enterprise Support plan (from $5k/month), and contract-priced Vercel and Cloudflare Enterprise. Every figure below must be confirmed on the live vendor page.

### Cited Findings
| Item | Price | Source / date |
|---|---|---|
| Vercel Pro | $20/mo platform fee incl. 1 deploying seat + $20 usage credit; extra Owner/Member seat $20/mo; viewer seats free | [Vercel Pro docs](https://vercel.com/docs/plans/pro-plan) (current 2026) |
| Vercel overage | Fast Data Transfer from $0.15/GB; Edge Requests from $2/M; Active CPU about $0.128/h (third-party) | [Vercel pricing](https://vercel.com/pricing); [Schematic](https://schematichq.com/blog/vercel-pricing) |
| Vercel Enterprise | Custom contract, not public | [Vercel pricing](https://vercel.com/pricing) |
| AWS Fargate (us-east-1) | x86 about $0.04048/vCPU-h; ARM about $0.03238/vCPU-h; per-second billing, 1-min minimum | [Cloudburn, Mar 2026](https://cloudburn.io/blog/aws-fargate-pricing); [AWS](https://aws.amazon.com/fargate/pricing/) |
| AWS Fargate (af-south-1/EU) | Not retrieved; other regions typically 10–30% above us-east-1 (third-party) | [Cloudburn](https://cloudburn.io/blog/aws-fargate-pricing) |
| AWS EKS | $0.10/cluster-h (about $73/mo) standard; $0.60/cluster-h extended | [AWS Containers blog](https://aws.amazon.com/blogs/containers/amazon-eks-extended-support-for-kubernetes-versions-pricing) |
| AWS ALB | $0.0225/h + about $0.008/LCU-h (US) | [AWS ELB pricing](https://aws.amazon.com/elasticloadbalancing/pricing/); [TechTarget](https://searchaws.techtarget.com/definition/application-load-balancer) |
| CloudFront flat-rate | Free $0; Pro $15; Business $200 (125M req/50 TB); Premium $1,000 (500M req/50 TB) → $3,500 (200 TB); no overages | [AWS What's New 2025-11](https://aws.amazon.com/about-aws/whats-new/2025/11/aws-flat-rate-pricing-plans); [Plan Manager](https://docs.aws.amazon.com/PricingPlanManager/latest/UserGuide/plans.html) |
| CloudFront PAYG Africa | South Africa/Kenya first 10 TB about $0.110/GB (conflicting source: $0.140/GB); 1 TB/mo free | [egresscost.com 2026-06](https://egresscost.com/aws/cloudfront-pricing); [AWS](https://aws.amazon.com/cloudfront/pricing/pay-as-you-go) |
| Cloud Run | Instance-based about $0.000018/vCPU-s Tier 1; about $0.0000216/vCPU-s Tier 2 (africa-south1); CUDs available | [Cloud Run pricing](https://cloud.google.com/run/pricing) |
| Cloudflare Workers Paid | $5/mo; 10M req + 30M CPU-ms incl.; $0.30/M req; $0.02/M CPU-ms | [Cloudflare docs](https://developers.cloudflare.com/workers/platform/pricing/) |
| Cloudflare Enterprise | Custom contract, not public | — |
| AWS Business Support+ | Greater of $29/mo per account or 9% of spend up to $10k, 7% from $10k–$80k (higher tiers lower) | [AWS Support pricing](https://aws.amazon.com/premiumsupport/pricing) |
| AWS Enterprise Support | Minimum $5,000/mo (reduced from $15,000) or % of spend | [AWS Support pricing](https://aws.amazon.com/premiumsupport/pricing); [AWS docs](https://docs.aws.amazon.com/awssupport/latest/user/aws-support-plans.md) |
| AWS Unified Operations | Minimum $50,000/mo, 90-day minimum | [AWS Support pricing](https://aws.amazon.com/premiumsupport/pricing) |
| Legacy AWS plans | Developer, Business, and Enterprise On-Ramp discontinued Jan 1, 2027 | [AWS end-of-support doc](https://docs.aws.amazon.com/awssupport/latest/user/support-plans-eos.html) |

### Inferences
- **Illustrative Fargate compute (vCPU only, us-east-1 ARM; memory excluded; add about 10–30% for EU/Africa):**
  - 24 `api` tasks × 1 vCPU ≈ 24 × 730 h × $0.03238 ≈ $567/mo
  - 30 `realtime` tasks × 1 vCPU ≈ $709/mo
  - 16 `worker` vCPU ≈ $378/mo
  - 12 `web` vCPU (if self-hosting Next.js) ≈ $284/mo
  - Total ≈ **$1.9k/month vCPU** before memory, Savings Plans, or regional uplift. This is a steady-state sizing guess that must be replaced by load-test results.
- **ALB:** about $16/mo per ALB base plus LCUs; at 1M DAU with WebSockets, LCU charges (driven by new/active connections and bytes) will dominate, likely hundreds of dollars per month.
- **Support:** for a payments-handling production launch, **AWS Enterprise Support (from $5k/mo)** is the quality choice (TAM, IEM launch support/countdown). Business Support+ is the budget runner-up. Note the legacy-plan retirement on 2027-01-01, so start directly on a new plan.
- **Bandwidth strategy:** serve media through a flat-rate or zero-egress CDN (CloudFront flat-rate Premium, or Cloudflare R2/Images) rather than Vercel's $0.15/GB+ data transfer.

### Gaps
- Not retrieved:
  - AWS data-transfer-out (EC2 to internet) for af-south-1, eu-central-1, and us-east-1
  - Aurora/RDS Postgres prices
  - ElastiCache/Valkey prices
  - GKE Autopilot prices
  - Fargate memory GB-hour prices
- Fetch them from the AWS and GCP calculators (the aws.amazon.com fetch was blocked in this session; it needs to be allowed in network settings for verification).
- Vercel Enterprise and Cloudflare Enterprise need sales quotes.
- Vercel Africa-region bandwidth rates were not retrieved.

---

## Consolidated recommendation (winner / runner-up)

| Decision | Winner | Runner-up |
|---|---|---|
| Topology | Separate deployables (`web`, `api`, `realtime`, `worker`) from a monorepo; modular-monolith backend | Single backend process plus separate frontend (staged launch only) |
| Cloud | AWS (state and compute) + global edge (hybrid) | Google Cloud (Cloud Run/GKE Autopilot, africa-south1) |
| Primary region | **Decide by measurement**: EU (Frankfurt/Paris/Ireland) likely best for Ethiopia + EU + US; af-south-1 as candidate or DR/read region | af-south-1 Cape Town primary |
| Multi-region | Active-passive (multi-AZ primary + warm standby region) | Active-active stateless compute with a single write primary (later) |
| Frontend hosting | Vercel Enterprise, region-pinned next to the API | Self-hosted Next.js standalone on ECS Fargate + CloudFront/Cloudflare |
| Rendering | Cache Components/PPR static shells + tag revalidation; dynamic holes; CDN media | ISR with time + on-demand revalidation |
| Backend compute | ECS on Fargate (Graviton) | EKS + Karpenter (GKE Autopilot on GCP) |
| Realtime | Socket.IO WebSocket-only transport, ALB stickiness fallback, Redis Streams adapter, separate service | Managed realtime (e.g. Ably) if self-run sockets become a burden |
| Framework | Keep Express (5), optimise the data path | Incremental Fastify on hot routes |
| Edge/gateway | Cloudflare Enterprise (WAF, bot, Waiting Room, DNS, CDN) → ALB | CloudFront flat-rate + AWS WAF/Shield → ALB |
| Support | AWS Enterprise Support (from $5k/mo) | AWS Business Support+ |

Decisions that must be surfaced to the owner (not silently chosen, per AGENTS.md):
1. Primary region (needs latency measurements from Ethiopia).
2. Whether Ethiopian data-residency rules require in-country colocation for some data.
3. Vercel vs self-hosting, which depends on Enterprise quote and private-networking terms.
4. Cloudflare vs CloudFront at the edge (vendor count vs African edge density).
