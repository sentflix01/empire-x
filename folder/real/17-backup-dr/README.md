# Lose five minutes, recover in one hour

**Decision:** at launch, nodbusiness.com commits to **RPO ≤ 5 minutes and RTO ≤ 1 hour**. Three layers deliver that. **Aurora PostgreSQL continuous backup with point-in-time recovery** covers in-region data loss. **AWS Backup with cross-region copies** provides immutable, isolated snapshots. **Aurora Global Database** keeps a warm standby in a second region, giving seconds-level replication for a regional failure. Recovery is **proven, not assumed**: quarterly restore drills and game days record measured RTO, and a backup that has not been restored does not count. The immediate repair is **TD-022**. Today the only backups are `pg_dump` files written to `/app/backups/` on a Render free instance with no persistent disk, so they are **lost on every redeploy** ([TECHNICAL_DEBT.md](../../../docs/operations/TECHNICAL_DEBT.md); [backend/scripts/backup-database.js](../../../backend/scripts/backup-database.js)). The documented DR targets are RTO < 30 min and RPO < 24 h, relying on provider durability ([DISASTER_RECOVERY.md](../../../docs/infrastructure/DISASTER_RECOVERY.md)). For a commerce platform taking payments, a day of lost orders is not acceptable.

## Purpose

This section sets recovery objectives by data tier, the mechanisms that meet them, and the drills that prove them.

## Decision: tiered recovery mapped to AWS primitives

| Tier | Data | Mechanism | RPO / RTO target |
|---|---|---|---|
| 0 | Users, merchants, orders, payment events/ledger, subscriptions | Aurora Multi-AZ; continuous backup with 35-day PITR; Aurora Global Database to the DR region; AWS Backup daily + monthly snapshots copied cross-region into a separate backup account with vault lock | In-region ≤ 5 min / ≤ 1 h; regional loss: seconds / ≤ 1 h |
| 1 | Chat history, notifications, media metadata, audit logs | Same cluster (same mechanisms); separate retention policy | Same as Tier 0 while co-located |
| 1 | Media objects (R2) | Versioning, lifecycle rules; replication of private documents to S3 in the DR region | ≤ 24 h / ≤ 4 h |
| 2 | Search index (Typesense), caches, Valkey queues | **Rebuildable**: search re-indexed from Postgres via the outbox; Valkey is never the system of record. In-flight jobs re-driven from the outbox or Temporal history | Rebuild ≤ 4 h |
| 2 | Temporal workflow state | Temporal Cloud managed durability; multi-region namespace option evaluated at stage C | Per Temporal SLA |
| — | Infrastructure | OpenTofu state + modules; DR region stack deployed and kept warm by the same pipeline ([16-cicd-iac](../16-cicd-iac/README.md)) | Recreate ≤ 1 h |

## Why: AWS's own numbers set the architecture

An **AWS Backup cross-region snapshot copy "can take hours"** depending on the region pair and data size, so it suits RPOs of an hour or more ([AWS Database Blog](https://aws.amazon.com/blogs/database/cost-effective-disaster-recovery-for-amazon-aurora-databases-using-aws-backup)). It cannot meet a five-minute RPO for a regional failure on its own. **Aurora Global Database** replicates storage asynchronously. An unplanned cross-region failover typically has a non-zero RPO measured in seconds and an RTO in minutes, and a managed planned switchover has zero RPO ([AWS Aurora docs](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database-disaster-recovery.html)). AWS documents a financial customer that runs Aurora PostgreSQL cross-region with an RTO of 5 minutes and an RPO of 15 minutes using Global Database and RDS Proxy ([AWS DB blog](https://aws.amazon.com/blogs/database/how-a-large-financial-aws-customer-implemented-ha-and-dr-for-amazon-aurora-postgresql-using-global-database-and-amazon-rds-proxy)). Global Database answers the regional case, PITR answers bad deploys and bad data, and isolated AWS Backup copies answer account compromise and ransomware. Together they cover every failure class. **Multi-region active-active is not recommended at launch**: a warm standby meets these targets without multi-primary write complexity ([research note 06](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md)).

## Alternatives considered

**Backup-only DR** (PITR plus cross-region snapshot copies, no Global Database) is the cheaper option. It saves about $0.9–2.7k/month but leaves a regional-failure RPO of hours, so it was rejected for Tier 0. **Pilot-light** (infrastructure defined but not running in the DR region) lengthens RTO beyond one hour once DNS, cache warm-up and scale-out are counted. **Self-managed `pg_dump`** to object storage stays only as a portability export (a monthly logical dump to the backup account), never as the recovery path.

## Configuration baseline

Aurora: backup retention 35 days, deletion protection on, final snapshot required, and Global Database secondary in the DR region (e.g. EU pair or Cape Town, decided with the primary region in [03-cloud-and-regions](../03-cloud-and-regions/README.md)). AWS Backup: a plan per tier with daily snapshots retained 35 days, monthly snapshots retained 12 months, and cross-region **and cross-account** copy into a backup vault with vault lock (compliance mode) and its own KMS key. R2 media has versioning on, a 30-day noncurrent-version lifecycle, and private-document replication to the DR region. DNS failover uses Cloudflare load balancing with health checks on `api` and `rt` origins in both regions, with manual promotion of the Aurora secondary (no automatic cross-region write failover). Runbooks in incident.io cover region failover, PITR restore, bad-migration rollback, Valkey loss and Cognito pool recovery. The **drill cadence** is a quarterly restore of a production-size snapshot into the staging account with measured RTO recorded in [docs/operations/BACKUPS.md](../../../docs/operations/BACKUPS.md), plus a semi-annual regional failover game day in staging and an annual one in production during low traffic. **Residency**: the DR region must satisfy the same residency rules as the primary. If Ethiopian data must stay in-country, its backups must too ([14-compliance-data-residency](../14-compliance-data-residency/README.md)).

## What changes from the current empire-x app

The in-process daily `pg_dump` schedule (`startBackupSchedule()` in [backend/index.ts](../../../backend/index.ts)) and its `BACKUP_*` settings are removed, and the container stops shipping `postgresql-client` for backups ([backend/Dockerfile](../../../backend/Dockerfile)). TD-022 closes at cut-over. Until then, the interim fix is to write the dumps to durable object storage. [DISASTER_RECOVERY.md](../../../docs/infrastructure/DISASTER_RECOVERY.md), [BACKUPS.md](../../../docs/operations/BACKUPS.md) and SLO S5 in [SLO.md](../../../docs/infrastructure/SLO.md) are rewritten. S5 currently references "Neon PITR", one of the signs that the live database host is ambiguous ([19-migration-from-prototype](../19-migration-from-prototype/README.md)). Redis is already treated as a degradable cache ([backend/lib/redis.ts](../../../backend/lib/redis.ts)). The change is that queue state becomes durable (non-evicting, AOF, replicas), with payment-critical state in Postgres or Temporal.

## Open decisions and risks

The DR region depends on the open **primary-region decision** and the **Ethiopian residency decision**. AWS Backup restore times and PITR granularity were not re-verified during research ([research note 06](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md)), so the first drill's measured RTO replaces the target in the docs. A regional failover also needs Cognito, Temporal and Cloudflare configuration to work in the DR region. Rehearse the whole path, not just the database.

## Cost pointer

Aurora Global Database secondary is $0–2.65k/month, backup storage and copies $30–600/month, and restore-drill clusters fall inside non-prod databases ($400–800/month). See [20-infrastructure-budget](../20-infrastructure-budget/README.md).

## Sources

[AWS Aurora Global Database DR](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database-disaster-recovery.html), [AWS Database Blog: cost-effective DR with AWS Backup](https://aws.amazon.com/blogs/database/cost-effective-disaster-recovery-for-amazon-aurora-databases-using-aws-backup), [AWS DB blog: financial customer HA/DR](https://aws.amazon.com/blogs/database/how-a-large-financial-aws-customer-implemented-ha-and-dr-for-amazon-aurora-postgresql-using-global-database-and-amazon-rds-proxy), [AWS Prescriptive Guidance: database DR](https://docs.aws.amazon.com/prescriptive-guidance/latest/strategy-database-disaster-recovery/choosing-database.html). Research notes [01](../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md), [03](../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md), [06](../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md).
