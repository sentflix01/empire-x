# Backend platform: Express 5 on ECS Fargate Graviton

## Purpose

This section decides the runtime, framework and compute platform for the `api`, `realtime` and `worker` services, and how they scale through the launch spike. Realtime specifics are in [08](../08-realtime/README.md); worker and queue specifics are in [07](../07-cache-queue-events/README.md).

## Decision

**Keep Express 5 on Node 22 LTS (moving to Node 24 LTS), and run it on Amazon ECS on AWS Fargate with Graviton/ARM64 behind an Application Load Balancer.** Autoscaling is pre-warmed before launch. All in-memory state (rate limits, presence, timers, caches) is removed before scaling out. Hot routes move to Fastify later, and **only if profiling justifies it**. Runner-up platform: **EKS + Karpenter**.

## Why

**The platform should remove operations work, not add it.** With Fargate there is no control plane, node AMI or cluster upgrade to own, and no Kubernetes extended-support trap. EKS costs $0.10 per cluster-hour on standard support and $0.60 on extended support, about $438/month per lagging cluster ([AWS Containers blog](https://aws.amazon.com/blogs/containers/amazon-eks-extended-support-for-kubernetes-versions-pricing)). Fargate integrates natively with ALB, per-task IAM roles, CloudWatch, CodeDeploy blue/green and service autoscaling on CPU, memory, ALB request count or custom metrics such as connection count. For a team with two or three SRE engineers, operability is the quality dimension most at risk at launch. Graviton costs about 20% less per vCPU-hour than x86: **$0.03238 vs $0.04048** in us-east-1, per third-party trackers citing March 2026 prices ([Cloudburn](https://cloudburn.io/blog/aws-fargate-pricing); [AWS Fargate pricing](https://aws.amazon.com/fargate/pricing/)). The app has no x86-only native dependencies except `sharp`, which ships linux-arm64 builds; verify this in the image build.

**The framework is not the bottleneck; the data path is.** Hello-world benchmarks put Fastify 4–5× ahead of Express. One test showed about 8,400 vs 42,500 req/s, and another about 20,309 vs 114,195. The harnesses disagree on absolute numbers, and Fastify and Hono swap places between tests ([DEV benchmark](https://dev.to/devforgedev/i-benchmarked-fastify-5-vs-express-4-on-the-same-api-here-are-the-numbers-cfk); [Better Stack](https://betterstack.com/community/guides/scaling-nodejs/fastify-express/); [Encore](https://encore.dev/articles/nestjs-vs-fastify-vs-hono)). Real Nodbusiness endpoints spend most of their time in Postgres, Valkey, payment and AI calls and in JSON serialisation. The app's own local test reached 1,100–1,400 rps on product lists from one process. It then collapsed to 45–58 rps when product rows were oversized, a data-path problem rather than a framework one ([F-050](../../../note/2026-11-05-international-audit/findings/F-050.json); [F-058](../../../note/2026-11-05-international-audit/findings/F-058.json)). Horizontal scaling removes per-process throughput as a constraint. Rewriting 371 endpoints, including auth, payments and validation, before launch would add more risk than any benchmark gain.

## Alternatives considered and why rejected

**EKS + Karpenter (runner-up):** it wins with many services, Spot/Graviton bin-packing at large steady scale, KEDA queue-driven autoscaling, a service mesh or multi-cloud needs. Choose it when a platform team exists. **Lambda:** rejected for the core. Socket.IO needs long-lived connections, the app runs `sharp` and timers, and per-invocation DB connections would need RDS Proxy everywhere. Lambda remains fine for glue such as R2/S3 event handlers. **App Runner:** less control over VPC, ALB and WebSockets. **PaaS (Render, Fly, Railway):** rejected for limited African regions, weaker enterprise controls and attestations for payments, and support/SLA concerns (inference; no 2026 SLA comparison was retrieved). **Cloud Run / GKE Autopilot:** the equivalent on the GCP runner-up cloud. **Fastify/Hono/NestJS/Go rewrite:** rejected pre-launch. Fastify is the planned per-route target if profiling shows framework overhead (`@fastify/express` eases incremental adoption). NestJS adds structure, not speed. Go is reserved for a future realtime hotspot at multi-million concurrency.

## Configuration baseline

| Area | `api` | `worker` |
|---|---|---|
| Task size | 1 vCPU / 2 GB, one Node process per task (no in-task cluster), `--max-old-space-size` ≈ 75% of memory | 1 vCPU / 2 GB general; 2 vCPU / 4 GB for media (`sharp`) and AI queues |
| Arch / OS | `ARM64`, Linux, Fargate platform version LATEST; read-only root filesystem; non-root user | same |
| Min / max tasks (steady) | 6 / 60 across 3 AZs (≥ 2 per AZ) | 3 / 40 |
| Launch day | Scheduled scaling to a pre-warmed floor set from the k6 results (model: 24+ tasks), max raised; Fargate vCPU quota increase requested weeks ahead | Floor set to drain OTP/email at 250–500/s |
| Scaling policy | Target tracking: `ALBRequestCountPerTarget` (target from load test) plus CPU 55%; scale-out cooldown 60 s, scale-in 300 s | Step scaling on queue depth and oldest-job age per queue (custom CloudWatch metric) |
| Load balancer | ALB, HTTP/2, host rules `api.` and `rt.`; deregistration delay 30 s for `api`; idle timeout 60 s for `api` (the realtime target group has its own, see [08](../08-realtime/README.md)); security group allows Cloudflare ranges only; mTLS / Authenticated Origin Pulls | no ingress |
| Health | ALB health check on readiness (DB + Valkey), container healthcheck on `/health`; ECS deployment circuit breaker with rollback | container healthcheck only |
| Deploy | CodeDeploy blue/green or ECS canary 10% → 100% with automatic rollback on 5xx/latency alarms ([16](../16-cicd-iac/README.md)) | rolling, with graceful job completion on SIGTERM (`stopTimeout` up to 120 s) |
| Secrets | ECS task secrets from Secrets Manager and SSM by name (`DATABASE_URL`, `JWT_SECRET`, `CHAPA_SECRET_KEY`, `STRIPE_SECRET_KEY`, ...); never baked into images | same |
| DB access | Through RDS Proxy; `DB_POOL_MAX` per task sized so tasks × pool fits the proxy budget (start 10); `statement_timeout` 10 s kept | Direct writer endpoint (session mode) for advisory-lock jobs and migrations |
| Trust and client IP | `trust proxy` set for Cloudflare → ALB (two hops); client IP from `CF-Connecting-IP`, accepted only when origin mTLS is verified | n/a |
| Rate limits | Valkey-backed store; global and auth limits keyed by account/token and IP; edge limits in Cloudflare for coarse abuse | n/a |
| Runtime | Node 22 LTS now; plan Node 24 LTS in one change across Dockerfile, `engines` and CI | same |
| Observability | OpenTelemetry SDK (traces, metrics) → Datadog; `pino` JSON logs to stdout → FireLens/Datadog; Sentry | same |

## What changes from the current empire-x app

The backend currently runs as one Render free web service at 0.1 CPU and 512 MB, sleeping after 15 minutes ([render.yaml](../../../render.yaml)). It is built from [backend/Dockerfile](../../../backend/Dockerfile) with `EXPOSE 10000` and in-container `pg_dump`. The concrete changes, all P0:

- Build multi-arch (ARM64) images in CI and push them to ECR. Drop `postgresql-client` from the runtime image once backups move to Aurora.
- Select the role per service with the existing flags (`ENABLE_QUEUE_WORKERS`, `*_SCHEDULE_ENABLED`) so `api` runs no timers or workers.
- Delete the keep-alive `SELECT 1` and the self-ping.
- Move the always-in-memory rate limiter to Valkey (TD-026, [backend/index.ts](../../../backend/index.ts)) and re-tune the 500 req/15 min per-IP global limit, which is unsafe behind carrier-grade NAT.
- Update `trust proxy` (currently 1 hop) and [backend/lib/trustedClientIp.ts](../../../backend/lib/trustedClientIp.ts) for the Cloudflare → ALB path.
- Make Redis-dependent security checks fail closed ([backend/lib/redis.ts](../../../backend/lib/redis.ts)).
- Stop serving `/uploads` from local disk ([backend/index.ts](../../../backend/index.ts)).

## Open decisions and risks

The primary region (OPEN decision 1) sets the Fargate region and unit price. Fargate prices for af-south-1 and eu-central-1, and the memory GB-hour price, were not retrieved; model them in the AWS Pricing Calculator. Risks: the account-level Fargate vCPU quota must be raised well before launch. ALB pre-warming for an extreme spike was historically arranged through an AWS support case; verify current guidance in the Enterprise Support launch event review. Per-task throughput (requests per vCPU on real routes) is unmeasured, so task counts here are starting points until the k6 campaign in [18](../18-capacity-launch-plan/README.md).

## Cost pointer

Indicative, us-east-1 Graviton vCPU only, before memory, Savings Plans and the +10–30% regional uplift (verify before budget approval). At 1M DAU, 24 `api` tasks × 1 vCPU ≈ **$567/month** and 16 `worker` vCPU ≈ **$378/month**. ALB costs **$0.0225/hour** (≈ $16/month base) plus LCUs at about **$0.008/LCU-hour**; LCUs will dominate at 1M DAU, likely hundreds of dollars a month ([AWS ELB pricing](https://aws.amazon.com/elasticloadbalancing/pricing/); [TechTarget](https://searchaws.techtarget.com/definition/application-load-balancer)). After 60–90 days of stable usage, cover 60–70% of baseline with Compute Savings Plans. Full budget: [20-infrastructure-budget](../20-infrastructure-budget/README.md).

## Sources

[Note 02, Q4, Q5 and Q8](../../../note/2026-12-01-production-infrastructure-research/02-topology-cloud-compute.md); [note 01 §5, §7](../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md); [note 06 §5](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md). Fargate and ALB prices are from third-party trackers (secondary); framework benchmarks are microbenchmarks with conflicting absolute numbers. Suggestions: [../../recommendation/README.md](../../recommendation/README.md).
