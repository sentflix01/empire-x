# Database: Aurora PostgreSQL I/O-Optimized, Multi-AZ

## Purpose

This section chooses the system of record for users, catalogue, orders, payments state, messaging and audit: the existing PostgreSQL schema of about 97 tables and 92 migrations. It sets how that database survives a 1M sign-up spike, grows to 1M+ DAU, and keeps a path to horizontal scale.

## Decision

**Amazon Aurora PostgreSQL, I/O-Optimized storage, Multi-AZ.** Use **Serverless v2** instances through the launch spike, then move to **provisioned Graviton instances with Reserved Instances** once load is steady. Put **RDS Proxy** in front for connection pooling, serve read-heavy routes from **read replicas**, design **`merchant_id` as the future shard key now**, and add **Aurora Global Database** with a secondary cluster in the DR region. Runner-up: **PlanetScale Postgres (Metal)**. **Aurora DSQL is rejected** because it implements a Postgres subset.

## Why

**Full Postgres compatibility keeps the app's investment intact.** The app uses raw parameterised SQL with `pg` (ADR-003), `pg_trgm`, `pgcrypto`, generated `tsvector` columns, advisory locks and 228 index statements ([backend/db/migrate-all.js](../../../backend/db/migrate-all.js); [backend/db/migrate32.js](../../../backend/db/migrate32.js)). Aurora PostgreSQL runs this unchanged. Aurora DSQL, the distributed active-active option, is described in the sources reviewed as lacking foreign keys, triggers and sequences. It added PL/pgSQL and cross-continent clusters in November 2026, but it would still force schema and app rewrites ([Cloudvisor](https://cloudvisor.co/amazon-aurora-dsql/); [DEV, Nov 2026](https://dev.to/damogallagher/aurora-dsql-november-2026-cross-continent-clusters-plpgsql-faster-writes-j5m)).

**I/O-Optimized makes a chat- and feed-heavy write workload predictable.** Aurora Standard bills **$0.20 per million I/O requests** on top of compute. I/O-Optimized folds I/O into a higher storage rate (**$0.225/GB-month**) and compute rate: **$0.156–0.16 per ACU-hour** on Serverless v2, vs $0.12 on Standard ([Cloudburn](https://cloudburn.io/blog/amazon-aurora-pricing); [ClickHouse, competitor source](https://clickhouse.com/resources/engineering/aurora-io-costs-flat-pricing-managed-postgres)). Messaging has 95 query sites in one route file ([backend/routes/messages.ts](../../../backend/routes/messages.ts)), and I/O is the line that surprises budgets at scale.

**Serverless v2 absorbs an unknown spike; provisioned + RIs is cheaper once load is known.** Serverless v2 scales in 0.5-ACU steps up to **256 ACU** per instance ([Encore](https://encore.dev/articles/aurora-serverless-v2)). That fits a launch whose peak shape is a model estimate: about **2.5k writes/s** at the 250 sign-ups/s design target ([18](../18-capacity-launch-plan/README.md)). After 60–90 days of measured load, provisioned Graviton instances on Reserved Instances or Database Savings Plans cost less for a steady baseline.

**A single writer goes far, and the shard path is proven.** The repository's own strategy expects one well-indexed Postgres primary with caching to reach about 1M users ([docs/infrastructure/DATABASE_STRATEGY.md](../../../docs/infrastructure/DATABASE_STRATEGY.md)). When the writer saturates, Notion's pattern applies: tenant-keyed logical shards (480 schemas across 32 instances, later 96), with application-level routing and PgBouncer. Notion sharded because of VACUUM stalls and transaction-ID wraparound risk ([Notion engineering](https://www.notion.com/blog/sharding-postgres-at-notion)). Shopify's pods follow the same idea ([Shopify pods](https://shopify.engineering/a-pods-architecture-to-allow-shopify-to-scale)). Putting `merchant_id` on tenant tables now keeps that move cheap.

## Alternatives considered and why rejected

**PlanetScale Postgres (runner-up):** strong price/performance on local NVMe ("Metal", from $50/month; the largest listed HA tier is $4,529/month on arm64), with a clear HA tier. It is younger on Postgres and outside the AWS private network and IAM. Prices are third-party captures ([Actual Database](https://actualdatabase.com/planetscale-postgres-pricing-per-month/)). Choose it if Aurora I/O cost or AWS lock-in becomes the dominant concern. **Aurora DSQL:** rejected as the primary store (subset). It could later suit a narrow, globally written table set such as sessions or carts. **RDS for PostgreSQL Multi-AZ:** viable and simpler, but with slower failover and replica lag, and no Global Database storage replication. **Neon and Supabase** (today's prototype hosts), **CockroachDB, Spanner, AlloyDB/Cloud SQL:** no 2026 pricing or validation was gathered. Spanner and CockroachDB carry PG-compatibility gaps, and AlloyDB/Cloud SQL belong to the GCP runner-up path. None beats Aurora for this schema on AWS.

## Configuration baseline

| Area | Baseline |
|---|---|
| Engine | Aurora PostgreSQL, latest major supported by Aurora at build time (≥ 16; verify), I/O-Optimized cluster storage configuration |
| Topology (launch) | 1 writer + 2 readers across 3 AZs, all Serverless v2; reader promotion tiers 0/1; writer min ACU raised to the k6-derived floor the day before launch (model: 16 average, peak headroom to 64–128); readers min 8, max 64 |
| Topology (steady) | After 60–90 days: provisioned Graviton (db.r8g/r7g class, sized from Database Insights), RIs/Savings Plans for 60–70% of baseline; keep one Serverless v2 reader for bursts if mixed configuration fits |
| Pooling | RDS Proxy in front of the writer and reader endpoints; app pool `DB_POOL_MAX` ≈ 10 per task; avoid session state in app queries (no `SET`, no session advisory locks, no long-lived prepared statements) to prevent proxy pinning; migrations and advisory-lock jobs use the direct cluster endpoint |
| Read routing | Reader endpoint for feed, product and showroom lists, search fallback, trending and analytics-lite queries; read-your-writes paths (checkout, chat send) stay on the writer |
| Parameters | `pg_stat_statements` on; `log_min_duration_statement` = 500 ms; `idle_in_transaction_session_timeout` = 60 s; `statement_timeout` 10 s set by the app (existing); autovacuum tuned for high-churn tables (messages, notifications, sessions) |
| Extensions | `pg_trgm`, `pgcrypto` (existing), `pgvector` for AI retrieval ([09](../09-search/README.md)); evaluate PostGIS for "near me" |
| Keys and IDs | `bigint` or UUIDv7 primary keys; `merchant_id` on every merchant-owned table; no cross-merchant FK joins on hot paths |
| Security | KMS CMK encryption, TLS required with CA verification (`DB_SSL_CA_FILE` pointing at the AWS RDS CA bundle), IAM auth for humans via Teleport/SSM; no public endpoint; security group limited to ECS tasks and the proxy |
| Backups / DR | Continuous backup with PITR retention 35 days; AWS Backup plan with cross-region copy; Aurora Global Database secondary in the DR region (headless or with one small reader) ([17](../17-backup-dr/README.md)) |
| Migrations | Existing ledger + advisory-lock runner kept; expand/contract rule with pgroll for zero-downtime changes ([16](../16-cicd-iac/README.md)); run from CI over the direct endpoint |
| Monitoring | Database Insights / Performance Insights, CloudWatch alarms on CPU, ACU utilisation, replica lag, `DatabaseConnections`, deadlocks, freeable memory; Datadog DBM |
| Demo isolation | The Demo database (`DEMO_DATABASE_URL`) does not live in the production cluster; it stays with the prototype/staging environment |

### Growth path

The first step is a single writer plus up to 15 readers, with hot reads cached in Valkey. Next, chat and messages move into their own Aurora cluster, sharded by conversation, because messaging is the highest-churn domain. After that come tenant-keyed logical shards by `merchant_id` for commerce data, with application routing. A narrow DSQL table set comes last, and only if global writes become a requirement.

## What changes from the current empire-x app

The prototype uses free Supabase (pooler port 6543, with the Supabase CA file) according to most documents, and Neon according to SLO S5 and the backup scripts. That conflict must be resolved before the data migration ([render.yaml](../../../render.yaml); [docs/infrastructure/SLO.md](../../../docs/infrastructure/SLO.md); [backend/scripts/backup-database.js](../../../backend/scripts/backup-database.js)). The changes:

- Swap the CA bundle and the TLS logic in [backend/db/pool.ts](../../../backend/db/pool.ts), which currently auto-requires TLS only for Supabase URLs.
- Raise the pool size and point it at RDS Proxy.
- Replace the hourly-tick daily `pg_dump` to container disk (TD-022) with PITR.
- Add `merchant_id` where it is missing on tenant tables, through an expand/contract migration.
- Fix the English-only FTS configuration ([09](../09-search/README.md)).

The migration itself is in [19](../19-migration-from-prototype/README.md).

## Open decisions and risks

The primary region (OPEN decision 1) sets where the writer lives. Ethiopian residency (OPEN decision 2) may require Ethiopian personal data to sit in an in-country store, with only minimised data in Aurora. The `merchant_id` design and the jurisdiction-cell topology in [02](../02-deployment-topology/README.md) keep that option open. Risks:

- The Serverless v2 minimum floor (0.5 ACU, or a reported scale-to-zero) and the max-ACU ceiling must be confirmed in AWS docs. A writer capped too low will throttle the spike.
- RDS Proxy pinning from session features can silently destroy pooling.
- Provisioned instance-hour, RDS Proxy and backup-storage prices were not retrieved.
- No production row counts or `pg_stat_statements` data exist yet, so the sizing is modelled.

## Cost pointer

Indicative (verify before budget approval). These figures use Serverless v2 I/O-Optimized at **$0.16/ACU-hour** over 730 hours ([ClickHouse, competitor source](https://clickhouse.com/resources/engineering/aurora-io-costs-flat-pricing-managed-postgres)):

| Stage | Sizing | Compute | Storage |
|---|---|---|---|
| Launch spike | 32 ACU average (writer 16 + 2 readers at 8) | ≈ **$3,740/month** | 500 GB ≈ **$113/month** |
| 1M+ DAU | 160 ACU average (writer 64 + 3 readers at 32) | ≈ **$18,700/month** before moving to reserved provisioned instances | not modelled here |

Additional lines that must be modelled in the calculator: RDS Proxy, backup storage, the Global Database secondary, and cross-region replication I/O. Full budget: [20-infrastructure-budget](../20-infrastructure-budget/README.md).

## Sources

[Note 03 §1](../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md); [note 01 §3](../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md); [note 06 §3](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md). Aurora prices are from third-party guides and a competitor's analysis of the AWS bulk price list (secondary); PlanetScale prices are third-party captures; DSQL limitations are unverified against AWS docs. Suggestions: [../../recommendation/README.md](../../recommendation/README.md).
