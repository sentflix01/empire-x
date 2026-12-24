# Nodbusiness — Database Strategy

> How the database evolves from a single instance to a globally distributed system.
> **Last updated:** 2026-12-22
> **Status:** "Current State" and "Connection URL Strategy" describe production today; Stage 2+ sections are plans.
> **Provider:** Supabase (managed PostgreSQL; check the version in the dashboard — local Docker and CI use 16) — free tier with Supavisor pooler

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| DB | Database |
| SQL | Structured Query Language |
| PITR | Point-In-Time Recovery |
| WAL | Write-Ahead Log — PostgreSQL transaction log |
| RDS | Relational Database Service — AWS managed PostgreSQL |
| ORM | Object-Relational Mapping |
| JSONB | JSON Binary — PostgreSQL binary JSON type |
| FTS | Full-Text Search |
| UUID | Universally Unique Identifier |
| SLA | Service Level Agreement |
| API | Application Programming Interface |
| MAU | Monthly Active Users |
| RPO | Recovery Point Objective |
| RTO | Recovery Time Objective |
| GB | Gigabyte |
| TB | Terabyte |

---

## Current State

```text
Single PostgreSQL instance (Supabase)
├── All reads + writes on one node
├── 91 migration files (migrate.js … migrate92.js; no migrate52.js)
├── 50+ tables
├── Supavisor connection pooler (built-in, free)
│   ├── App connection: port 6543 (transaction mode)
│   ├── CI migrations: port 5432 session connection (GitHub secret DATABASE_URL)
│   └── pg_dump backups: BACKUP_DATABASE_URL if set, else DATABASE_URL (session pooler, 5432)
├── Free tier: 500 MB storage, 5 GB/month egress
└── Keep-alive: backend pings every 4 min + GitHub Actions cron every 5 days
```

---

## Connection URL Strategy (Critical)

Supabase provides two connection strings. Use the correct one for each context:

| Context | URL Type | Port | Notes |
|---|---|---|---|
| **Live application** (Render env var `DATABASE_URL`) | Supavisor pooler | **6543** | Transaction mode — efficient connection reuse |
| **Migrations** (`db/migrate-all.js`, `deploy.yml`) | `DATABASE_URL` set to a session connection (direct `db.<ref>.supabase.co:5432` or the pooler's session mode on 5432): `db/migrate-all.js` holds a session-level `pg_advisory_lock`, which the 6543 transaction pooler does not keep. **Owner action:** confirm the GitHub `DATABASE_URL` secret uses port 5432 | **5432** | No code reads `DATABASE_DIRECT_URL`; pass the 5432 URL as `DATABASE_URL` when running migrations |
| **pg_dump backups** (`scripts/backup-database.js`) | `BACKUP_DATABASE_URL`, falling back to `DATABASE_URL` | **5432** recommended | The script switches a Supabase pooler URL to session mode (port 5432) itself; the direct host is IPv6 only on the free plan, which Render cannot reach |

Both URLs available at: **Supabase → Project Settings → Database → Connection string**

```bash
# Application (pooler) — add ?pgbouncer=true for prepared statements compatibility
DATABASE_URL=postgresql://postgres.REF:[PASS]@aws-0-REGION.pooler.supabase.com:6543/postgres?sslmode=require

# Backups (direct) — read by scripts/backup-database.js
BACKUP_DATABASE_URL=postgresql://postgres.REF:[PASS]@db.REF.supabase.co:5432/postgres?sslmode=require&channel_binding=require
```

---

## Migration History

The full, per-file table lives in [backend/DATABASE.md](../backend/DATABASE.md#migration-files)
(91 files; subscription tiers, business webhooks and API keys have shipped).
Rather than keep a second copy here, read that table or the header comment of
each `backend/db/migrateN.js`.

---

## Stage 0–1: Single Node (Current)

```sql
-- All traffic on one connection string (Supavisor pooler for app)
-- DB_POOL_MAX=5 in Render environment variables (safe for Supabase free tier)

-- Immediate optimizations:
-- Check for missing indexes:
SELECT schemaname, tablename, attname, n_distinct, correlation
FROM pg_stats
WHERE tablename IN ('posts', 'products', 'orders', 'notifications', 'messages')
ORDER BY tablename, attname;

-- Check slow queries (enable pg_stat_statements in Supabase):
SELECT query, calls, total_exec_time, mean_exec_time, rows
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 20;

-- Check table sizes:
SELECT relname AS table,
       pg_size_pretty(pg_total_relation_size(relid)) AS total_size
FROM pg_catalog.pg_statio_user_tables
ORDER BY pg_total_relation_size(relid) DESC;
```

**Supabase free tier capacity check (run weekly):**
```sql
-- Check current database size vs 500 MB limit
SELECT pg_size_pretty(pg_database_size(current_database())) AS db_size;
```

---

## Stage 2: Read Replicas (10,000–100,000 users)

**Trigger:** Database CPU > 60% sustained; OR read queries > 70% of total

Supabase Pro supports read replicas on paid plans.

```javascript
// backend/db/pool.ts — add read pool when ready

const writePool = new Pool({
  connectionString: process.env.DATABASE_URL,   // Supavisor pooler port 6543
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

const readPool = new Pool({
  connectionString: process.env.DATABASE_READ_URL || process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});
```

---

## Stage 3: Caching Layer (Reduces DB Load 60–80%)

**Already built — just needs `REDIS_URL` activated in Render environment variables.**

```javascript
// backend/lib/redis.ts — already integrated
// Caches: trending, feed, profiles, products

const data = await cached('trending:global', 300, async () => {
  return await pool.query('SELECT ... complex trending query ...');
});
```

**Cache TTL guidelines:**

| Data | Cache key | TTL | Reason |
|---|---|---|---|
| Trending posts | `trending:global` | 5 min | Expensive query, changes slowly |
| User profile | `profile:{userId}` | 60 sec | Frequently accessed, rarely changes |
| Product list | `products:list` | 90 sec | Category browsing |
| Showroom | `showroom:{id}` | 5 min | Published showrooms are stable |
| Session token | `session:{jti}` | Token TTL | Fast auth check |
| Presence | `presence:{userId}` | 15 min | Online/offline status |

---

## Stage 4: Full-Text Search Extraction (100,000+ users)

**Trigger:** Search response time p95 > 500ms consistently

PostgreSQL `ILIKE` doesn't scale past ~1M rows. Switch to **Meilisearch** (self-hosted on a Hetzner VM).

```javascript
// backend/lib/search.ts (new file when needed)
const { MeiliSearch } = require('meilisearch');

const client = new MeiliSearch({
  host: process.env.MEILISEARCH_URL || 'http://localhost:7700',
  apiKey: process.env.MEILISEARCH_KEY,
});
```

**Sync strategy:** BullMQ job after every product/showroom/user write.

---

## Stage 5: Sharding (1,000,000+ users)

**Trigger:** Single PostgreSQL instance cannot handle write throughput

By that stage, migrate from Supabase to self-managed PostgreSQL on AWS RDS Aurora or GCP Cloud SQL. Supabase will not be the right tool at 1M+ MAU.

**Don't plan for this now.** At 1M users with good indexing and caching, PostgreSQL can handle it on a single large instance.

---

## Database Backup Strategy

### Supabase Managed (Automatic)

> **Corrected 2026-12-20 (audit NB-319).** The lines below were wrong for the plan in
> use: Supabase **Free has no restorable backups and no point-in-time recovery**; daily
> backups start on Pro, and PITR is a paid add-on (https://supabase.com/docs/guides/platform/backups,
> see `docs/operations/BACKUPS.md`). On this free deployment the application-level dumps
> below are the only database backup. Kept here, struck through:

- ~~Continuous WAL archiving~~
- ~~Point-in-time recovery: 7 days (free tier), 30 days (Pro)~~
- ~~No action needed — Supabase handles it~~

### Application-Level Backups (via `backend/scripts/backup-database.js`)

Daily `pg_dump` → gzip → upload to Cloudflare R2 `backups/` prefix:
- Uses direct connection (port 5432, not pooler)
- Requires `postgresql-client` in the Docker image (already in `backend/Dockerfile`)
- Retention: `BACKUP_RETENTION_DAYS` env var (default 14 days)
- Records last backup timestamp to `app_settings`

```bash
# Manual run:
cd backend && npm run backup

# Verify a backup is restorable:
BACKUP_FILE=<dump.sql.gz> BACKUP_VERIFY_DATABASE_URL=postgresql://localhost/<scratch-db> npm run backup:verify
# Runs weekly in .github/workflows/restore-drill.yml; see docs/operations/BACKUPS.md
```

---

## Performance Targets by Stage

| Stage | Users | Query p50 | Query p95 | Connection pool |
|---|---|---|---|---|
| 0 | < 1K | < 20ms | < 100ms | 5 connections (Supabase free) |
| 1 | 1K–10K | < 15ms | < 80ms | 10 connections |
| 2 | 10K–100K | < 10ms | < 50ms | 20 connections + pooler |
| 3 | 100K–1M | < 5ms | < 20ms | 50 connections + read replicas |
| 4 | 1M+ | < 3ms | < 10ms | Sharded, dedicated PgBouncer |

**Monitoring query (run weekly):**
```sql
SELECT query, calls, round(mean_exec_time::numeric, 2) AS avg_ms,
       round(stddev_exec_time::numeric, 2) AS stddev_ms,
       round(total_exec_time::numeric, 2) AS total_ms
FROM pg_stat_statements
WHERE calls > 100
ORDER BY mean_exec_time DESC
LIMIT 30;
```
