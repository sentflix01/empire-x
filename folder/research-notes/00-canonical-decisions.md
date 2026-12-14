# Canonical decisions and writing conventions (coordinator brief, 2026-12-01)

Source of truth for all writers of `folder/`. It reconciles the five research notes (01–06) in this folder. Writers must not contradict this file. Where the notes disagree, the reconciliation below wins. Uncertainty is flagged, never hidden.

## Framing
- `folder/` is the production infrastructure and tech-stack blueprint for **nodbusiness.com**. The app's features already exist in `empire-x` (nodbusiness.vercel.app = prototype/investor demo).
- The selection criterion is **quality** (performance, scalability, security, reliability, user satisfaction). Cost is shown for budgeting, not used to choose.
- Design target: a launch spike of ~1M sign-ups within days, growing to 1M+ DAU. Markets: Ethiopia/East Africa first, then rest of Africa, EU/UK, US/global.
- All prices are 2026 list or indicative prices, mostly from secondary sources. Every price must be labelled "verify before budget approval", and enterprise items "quote required".

## Stack decisions (winner → runner-up)
| # | Layer | Decision | Runner-up |
|---|---|---|---|
| 02 | Topology | One monorepo, 4 independently deployed services: `web` (Next.js), `api` (Express modular monolith), `realtime` (Socket.IO), `worker` (BullMQ jobs + schedulers). No microservices. Frontend and backend are deployed separately. | Single backend process + separate frontend |
| 03 | Cloud & regions | AWS for compute and state, plus Cloudflare Enterprise as the global edge. Active-passive: Multi-AZ primary region plus a warm-standby second region. **Primary region is OPEN.** EU (eu-central-1 Frankfurt / eu-west-3 Paris / eu-south-1 Milan, since Ethiopian traffic exits via Djibouti→Marseille) vs af-south-1 Cape Town, to be decided by a latency probe from Ethio Telecom + Safaricom networks before commit. The budget is modelled on eu-central-1 with a +10–30% uplift note for af-south-1. AWS multi-account landing zone (Organizations/Control Tower). | GCP |
| 04 | Frontend | Keep Next.js 16. Vercel Enterprise (functions pinned to the API region, media off Vercel bandwidth). Rendering: static shells + Cache Components/PPR + tag revalidation. Fix the per-request nonce that forces all pages dynamic. Stop proxying `/api/*` through the Next host: call `api.nodbusiness.com` via Cloudflare → ALB. | Self-hosted Next.js on ECS Fargate (OpenNext) |
| 05 | Backend | Keep Express 5 / Node 22 LTS (→24 LTS). ECS on Fargate, Graviton/ARM, behind an ALB. Autoscaling with pre-warm before launch. Move hot routes to Fastify later only if profiling justifies it. Remove in-memory state (rate limits, presence, timers) before scaling out. | EKS + Karpenter |
| 06 | Database | Aurora PostgreSQL, I/O-Optimized, Multi-AZ. Serverless v2 for the launch spike, then provisioned Graviton + Reserved Instances. RDS Proxy. Read replicas. Design `merchant_id` as the future shard key now. Aurora Global Database for the DR region. | PlanetScale Postgres (Metal); Aurora DSQL rejected (Postgres subset) |
| 07 | Cache/queue/events | ElastiCache for Valkey (cache, sessions, rate limits, socket adapter), plus a **separate non-evicting** Valkey for BullMQ. Temporal Cloud for order/payment sagas. Postgres transactional outbox. SQS/EventBridge for fan-out as needed. | Inngest; SQS-only |
| 08 | Realtime | Phase 1: Socket.IO as its own service, WebSocket-only transport, Valkey Streams adapter, ALB stickiness fallback, behind a transport interface. Phase 2 (before ~100k concurrent connections): migrate to Cloudflare Durable Objects with WebSocket Hibernation. | Ably (managed) |
| 09 | Search | Typesense (cluster-priced, geo, typo tolerance). Verify Amharic tokenization in a PoC. Postgres FTS (fix the English-only config and the ILIKE queries) as the fallback. pgvector for AI retrieval. | Meilisearch Cloud; Algolia |
| 10 | Storage/media/CDN | Cloudflare R2 (zero egress), presigned direct-to-storage uploads (no in-memory multer), Cloudflare Images for resizing/AVIF/WebP, Cloudflare Stream for video, malware scanning on upload. Remove the auto-created public bucket. | S3 + CloudFront; Mux |
| 11 | Identity | Managed IdP: Amazon Cognito (Plus tier) for login/MFA/recovery/passkeys. The app keeps only token verification and authorization. Passkeys + MFA mandatory for merchants and admins. OTP: WhatsApp authentication messages first, a local Ethiopian SMS aggregator as fallback, **never** Twilio for Ethiopian OTP (~$0.34/msg). Bot protection on OTP sends (SMS pumping). | Auth0 Enterprise / Clerk Enterprise |
| 12 | Payments | Ethiopia: Chapa (+ Telebirr direct for lower fees). Nigeria: Paystack. Kenya: M-Pesa Daraja. Pan-Africa: Flutterwave. Global: Stripe (Connect for marketplace payouts). Hosted checkout/iframes keep PCI at SAQ A. Optional orchestration (Hyperswitch self-hosted) later. Existing decision: the platform never holds customer funds. Escrow/payouts in Ethiopia = OPEN legal decision (NBE licensing, birr settlement, FX). | Adyen for Platforms |
| 13 | Security | Cloudflare Enterprise WAF + Bot Management + API Shield + DDoS. AWS KMS + Secrets Manager. Teleport (or SSM) for admin access. SCPs restricting regions. Supply chain: Renovate, Socket/Snyk/Trivy, SBOM, SLSA provenance, Sigstore. OWASP ASVS 5.0 L2 (L3 for auth/payment/admin). Pen test before launch, bug bounty after. Fix: Redis TLS verification off, open image-optimizer hosts, per-IP limits behind carrier NAT. | AWS WAF + Shield Advanced |
| 14 | Compliance/residency | GDPR/UK GDPR, EU DSA trader traceability, EU AI Act disclosure (in force), EAA, Ethiopia PDP Proclamation 1321/2024 (**possible in-country storage requirement — OPEN, needs Ethiopian counsel**; contingency: Ethiopian PII store in a Tier III Addis colo such as wingu.africa ETH1), Nigeria NDPA registration, Kenya ODPC registration, Egypt PDPL transfer licence, South Africa POPIA, CCPA/CPRA, COPPA. Vanta + SOC 2 Type II + ISO 27001 run together. | Drata |
| 15 | Observability/SRE | OpenTelemetry everywhere. Datadog (APM, logs, RUM, synthetics). Sentry for errors (fix the missing `@sentry/nextjs`). incident.io for on-call/incidents + status page. SLOs: 99.95% API availability, p95 read < 300 ms in region. | Grafana Cloud + Sentry |
| 16 | CI/CD & IaC | GitHub Actions. Terraform/OpenTofu. Staging + preview environments. Canary/blue-green on ECS. LaunchDarkly feature flags. pgroll expand/contract migrations. Move schedulers out of the GitHub cron. | Pulumi; Statsig/Unleash; Atlas |
| 17 | Backup & DR | RPO ≤ 5 min, RTO ≤ 1 h at launch. Aurora PITR + AWS Backup cross-region + Global Database. Quarterly restore drills and game days. Fix TD-022 (backups on ephemeral disk). | — |
| 18 | Capacity/launch | Design 250 sign-ups/s sustained, 500/s burst. Cloudflare Waiting Room above that. ~2.5k DB writes/s in the spike. ~3.5k req/s peak at 1M DAU (load-test to 7k). ~50k concurrent sockets (test to 100k). k6 (Grafana Cloud k6). AWS Enterprise Support + a launch event review. These are model estimates, not measurements. | Queue-it |
| 19 | Migration | Strangler-style move of the empire-x code into the new infra. Data migration from the current Postgres (host ambiguous: Supabase vs Neon — verify). Cut-over runbook. Keep the prototype as staging/demo. | — |
| 20 | Budget | Per-service line items at 4 stages: (A) pre-launch/staging, (B) launch spike month, (C) steady 100k DAU, (D) 1M+ DAU. One-off costs (pen test $8–25k, SOC 2 audit $12–50k, compliance tooling $20–45k/yr, legal). People (2–3 SRE, follow-the-sun Ethiopia+US). 12- and 24-month totals. Cost levers. `budget.csv`. Note ADR-016: owner billing access from Ethiopia (card funding) must be solved for AWS/Vercel/Cloudflare contracts. | — |

Other picks: email = Amazon SES (Resend runner-up); push = Web Push/FCM; maps = MapTiler or self-hosted OSM vector tiles (the public OSM tile servers are forbidden for production load under their usage policy; Google Maps is too costly); AI = an AI gateway (Vercel AI Gateway, or LiteLLM self-hosted) over Anthropic/OpenAI via AWS Bedrock where residency matters; analytics = PostHog (provisional).

## Open decisions for the owner (must appear in real/00 and the relevant sections, never silently decided)
1. Primary region (EU vs Cape Town): run the latency probe first.
2. Ethiopian data residency under Proclamation 1321/2024: needs counsel.
3. Escrow/payouts and FX for Ethiopian merchants: NBE licensing.
4. Vercel Enterprise vs self-hosted Next.js: depends on the quote.
5. Cloudflare vs CloudFront at the edge (recommended: Cloudflare).
6. Billing/payment method for international cloud contracts from Ethiopia (ADR-016).

## Writing conventions
- `folder/real/<NN-section>/README.md` is the primary doc for each section. Extra files are allowed (e.g. `budget.csv`, `architecture.md`). Sections are listed in the table above plus `00-executive-summary` and `01-current-app-requirements`.
- Each real section README has: Purpose · Decision (winner) · Why (quality reasons) · Alternatives considered and why rejected · Configuration baseline (concrete settings, sizes, limits) · What changes from the current empire-x app (cite repo paths from note 01) · Open decisions/risks · Cost pointer (link to 20-infrastructure-budget) · Sources (links from the notes; label secondary/unverified).
- Mermaid diagrams are allowed (the reference architecture in 00).
- `folder/recommendation/<NN-section>/<section-slug>-<type>/<short-slug>.md`. Types: improvement, new-idea, caution, legal, patent-risk, forbidden, security. Example: `recommendation/06-database/database-caution/serverless-v2-max-acu.md`. Create a folder only if it has at least one file.
- Each recommendation file starts with a metadata table: ID (`REC-<NN>-<TYPE>-<n>`, e.g. REC-06-CAUTION-1), Type, Priority (P0 before launch / P1 within 90 days / P2 later), Relates to (relative link to the real section), Evidence (repo path or source URL), Status: Proposed. Then: Summary · Why it matters · Recommended action.
- Patent-risk items are flagged for counsel, never stated as legal conclusions. No patent search was performed; say so.
- No secrets, credentials, personal data or env var values. Names only.
- Relative links only, and they must resolve.
