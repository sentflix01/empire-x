# Ship small, reversible changes every day

**Decision:** nodbusiness.com builds and releases through **GitHub Actions** (GitHub-hosted larger runners, OIDC to AWS). All infrastructure is declared in **Terraform/OpenTofu** across the multi-account AWS landing zone, Cloudflare and Datadog. Changes move from **preview environments** to **staging** and then to **canary or blue/green production deploys on ECS** (CodeDeploy), while the Next.js frontend ships through Vercel previews and rolling releases. **LaunchDarkly** holds release flags and kill switches. Schema changes follow **expand/contract with pgroll**. Scheduled jobs move **out of the GitHub Actions cron** into the platform's own scheduler. The quality goal is that any change can be rolled back in minutes without touching data. Today the pipeline deploys to a single sleeping instance after running migrations directly against production, and a free-tier GitHub cron wakes that instance to run business jobs ([.github/workflows/deploy.yml](../../../.github/workflows/deploy.yml), [.github/workflows/scheduled-jobs.yml](../../../.github/workflows/scheduled-jobs.yml)).

## Purpose

This section defines how code and infrastructure get from a pull request to production safely at launch cadence, and what replaces today's workflows.

## Decision: the pipeline, end to end

| Stage | Mechanism |
|---|---|
| PR | Existing [ci.yml](../../../.github/workflows/ci.yml) gates kept (backend typecheck, `npm run test:db` against service Postgres, Jest; frontend lint, tsc, build, `check:css`, Vitest, Playwright). Added: Socket and Snyk/Trivy, `tofu plan` with policy checks, OpenAPI diff, migration lint |
| Preview | Vercel preview for `web`; ephemeral ECS preview stack per PR for `api` (on demand, auto-destroyed) against an anonymised seed DB |
| Build | One multi-arch (arm64) image per backend service from [backend/Dockerfile](../../../backend/Dockerfile); CycloneDX SBOM; SLSA provenance; cosign signature; pushed to ECR with immutable tags |
| Staging | Auto-deploy on merge to `main`; synthetic suite and smoke load test (k6) must pass |
| Production | Manual promote of a signed digest; ECS CodeDeploy canary (10% for 10 min, then 100%) for `api` and `worker`; blue/green for `realtime` with connection draining; Vercel rolling release for `web`; automatic rollback on 5xx or latency alarms |
| Migrations | Expand step runs before deploy as a one-off ECS task on a direct (non-proxy) connection; contract step ships in a later release once no running version reads the old shape |
| Flags | LaunchDarkly server-side SDK in `api`/`worker` (business rules stay on the backend); Vercel Flags/Edge Config only for presentation gating |

## Why: release safety is a reliability feature

Separately deployed `web`, `api`, `realtime` and `worker` services ([02-deployment-topology](../02-deployment-topology/README.md)) only pay off if each can ship and roll back independently. ECS's native CodeDeploy canaries avoid running Argo CD on Kubernetes, which research note 06 says adds operational load a small SRE team should not carry ([research note 06](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md)). pgroll makes migrations reversible. It applies additive changes first, serves old and new schema versions at once through versioned views, and then completes or rolls back instantly ([pgroll](https://github.com/xataio/pgroll); [Xata](https://xata.io/blog/pgroll-expand-contract)). That fits the repo's raw-SQL migration model ([docs/architecture/ADR.md](../../../docs/architecture/ADR.md), ADR-003). The CI line is a small budget item: GitHub cut hosted-runner prices by up to 39% on 2026-01-01, and standard Linux now costs $0.006/min ([GitHub](https://resources.github.com/actions/2026-pricing-changes-for-github-actions/)). Even 20 engineers on 4-core runners cost only about $790/month.

## Alternatives considered

**Pulumi** is the IaC runner-up. It offers TypeScript-native infrastructure, but Terraform/OpenTofu wins on module ecosystem maturity. No sourced 2026 comparison was gathered, so this is a judgement call. **Statsig or self-hosted Unleash** are the flag runners-up. LaunchDarkly's price data comes only from competitors and aggregators, at about $10–12 per service connection plus $8.33–10 per 1k client MAU, with a Vendr median of about **$64k/yr** ([StackScored](https://www.stackscored.com/pricing/feature-flags/compare/launchdarkly-vs-unleash/); [Tech Insider](https://tech-insider.org/launchdarkly-vs-unleash-vs-growthbook-2026)). Unleash's open-source core is free to self-host. **Atlas** is the migration runner-up for schema-as-code and linting. **Self-hosted runners** were deferred: GitHub has postponed, not cancelled, a $0.002/min platform fee on them ([GitHub changelog](https://github.blog/changelog/2025-12-16-coming-soon-simpler-pricing-and-a-better-experience-for-github-actions/)).

## Configuration baseline

Repository settings: branch protection with required reviews and status checks, signed commits for infra, CODEOWNERS for `backend/db/`, payments and auth, and pinned third-party action SHAs. AWS access uses GitHub OIDC with per-environment roles, and **no long-lived cloud keys in GitHub secrets**. The production `DATABASE_URL` secret is removed from GitHub: migrations run inside the VPC as an ECS task. OpenTofu state lives in S3 with locking, one state per account/region/stack. Modules cover the network, the ECS service, Aurora, Valkey, the Cloudflare zone and Datadog monitors. `plan` runs on PR and `apply` only from `main` with a manual approval for prod. Drift detection runs nightly. Environments are preview (ephemeral), staging (production-shaped and smaller, synthetic data only), production, and DR (warm standby, same modules). A deploy freeze is enforced through a GitHub environment rule during launch week. Scheduled jobs (subscription lifecycle, direct-order expiry, stories cleanup, auth-state cleanup, digests) become Temporal schedules or EventBridge Scheduler → `worker` tasks, each with a single-runner lock.

## What changes from the current empire-x app

[deploy.yml](../../../.github/workflows/deploy.yml) today verifies the DB and runs `migrate-all.js` against the Real and Demo databases from a GitHub runner, then calls a Render deploy hook and runs `vercel deploy --prebuilt`. That sequence is replaced by the staged pipeline above. [scheduled-jobs.yml](../../../.github/workflows/scheduled-jobs.yml), which calls `POST /api/internal/jobs/:name` every 15 minutes after waking the instance ([backend/routes/internalJobs.ts](../../../backend/routes/internalJobs.ts)), and [supabase-keepalive.yml](../../../.github/workflows/supabase-keepalive.yml) are deleted. The migration runner in [backend/db/migrate-all.js](../../../backend/db/migrate-all.js) keeps its checksummed ledger and advisory lock. It gains an expand/contract rule (never drop or rename in the same release as the code change), and new migrations are authored as pgroll operations where they touch hot tables. The in-process schedulers in [backend/index.ts](../../../backend/index.ts) are disabled on `api` replicas through the existing `*_SCHEDULE_ENABLED` and `ENABLE_QUEUE_WORKERS` switches, then deleted once `worker` owns them.

## Open decisions and risks

LaunchDarkly versus Unleash is a cost/quality trade the owner may revisit. The quality pick stands, but the price needs a quote. Whether pgroll's versioned-view approach works with RDS Proxy and the app's per-request schema selection for the Demo pool ([backend/db/pool.ts](../../../backend/db/pool.ts)) needs a spike before adoption. OpenNext/self-hosted `web` would need its own pipeline if the Vercel quote is rejected ([04-frontend-platform](../04-frontend-platform/README.md)).

## Cost pointer

GitHub is $450–1.2k/month, IaC tooling $100–400 and LaunchDarkly $500–5.3k (quote). See [20-infrastructure-budget](../20-infrastructure-budget/README.md).

## Sources

[GitHub 2026 Actions pricing](https://resources.github.com/actions/2026-pricing-changes-for-github-actions/), [GitHub changelog 2025-12-16](https://github.blog/changelog/2025-12-16-coming-soon-simpler-pricing-and-a-better-experience-for-github-actions/), [dev.to larger runners](https://dev.to/kalemi/github-actions-larger-runners-pricing-4ghg) (secondary), [pgroll](https://github.com/xataio/pgroll), [Xata expand/contract](https://xata.io/blog/pgroll-expand-contract), [Xata zero-downtime migrations](https://xata.io/blog/zero-downtime-schema-migrations-postgresql), [StackScored feature flags](https://www.stackscored.com/pricing/feature-flags/) (aggregator), [Statsig comparison](https://statsig.com/comparison/affordable-alternative-statsig) (competitor). Research notes [01](../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md), [06](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md).
