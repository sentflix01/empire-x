# Nodbusiness — Backup Strategy

> **Last updated:** December 4, 2026
> **Database:** Supabase PostgreSQL (project `your-project-ref`)
> **Backup tool:** pg_dump (built into backend Docker image via `postgresql-client`)

---

## Backup Overview

| Type | Method | Frequency | Retention | Storage |
|---|---|---|---|---|
| Automated daily backup | `scripts/backup-database.js` | Daily (scheduled-jobs workflow; in-process hourly check as fallback) | 14 days (newest 3 always kept) | Private R2 bucket `BACKUP_R2_BUCKET_NAME` (local disk = not durable) |
| Manual backup | `npm run backup` | On demand | Manual cleanup | Local `backend/backups/` |
| Supabase managed | Supabase internal snapshots | Continuous (Pro) / Weekly (Free) | 7 days (Pro) | Supabase infrastructure |

---

## How Automated Backups Work

The backend host sleeps when idle, so an in-process timer alone can miss days (audit
NB-035). Two triggers run the same script:

1. **Scheduled-jobs workflow (primary).** `.github/workflows/scheduled-jobs.yml` calls
   `POST /api/internal/jobs/database-backup` daily at 01:23 UTC (and wakes the server).
   `runScheduledBackup()` skips when the last backup with status `ok` is under 23 hours old,
   so a second call the same day does nothing. A failure is recorded and answers `500`, which
   fails the workflow run.
2. **In-process fallback.** `startBackupSchedule()` in `index.ts` checks hourly while the
   server is awake and runs when the last recorded outcome is over 24 hours old.

Both are on in production, or elsewhere with `BACKUP_SCHEDULE_ENABLED=true`; the job answers
`{ skipped: "disabled" }` otherwise. The run claim (step 6) keeps them from overlapping, and
the job also holds its `job_leases` row for up to 3 hours.

**Script:** `backend/scripts/backup-database.js`

**What it does:**
1. Runs `pg_dump` against the database
2. Compresses the output with gzip (`.sql.gz`)
3. Uploads to a **separate private** Cloudflare R2 bucket (`BACKUP_R2_BUCKET_NAME`) and checks that the stored size matches the dump
4. Deletes backups older than `BACKUP_RETENTION_DAYS` (default 14 days) in R2 and on local disk, always keeping the newest 3
5. Records the outcome in `app_settings` (`last_database_backup`: `ok`, `not_durable`, `skipped` or `failed`) and a `backup_completed` telemetry event; the stale-backup alert counts only `ok`
6. Claims the run in `app_settings` (`database_backup_lock`), so with several backend instances only one dumps at a time

**Schedule:** Once per day from the workflow; the in-process fallback fires when `now() - last_backup > 24h`.

---

## Database Connection for Backups

`pg_dump` cannot use the Supabase transaction pooler (port 6543). It requires a **direct connection** (port 5432). The backup script automatically converts pooler URLs to direct connections.

**Automatic conversion (in `stripPgbouncerParam`):**
```text
postgresql://postgres.your-project-ref:PASS@aws-0-eu-west-1.pooler.supabase.com:6543/postgres
              ↓ automatically converted to ↓
postgresql://postgres:PASS@db.your-project-ref.supabase.co:5432/postgres
```

**Render env var `BACKUP_DATABASE_URL`:** Set to the same pooler URL as `DATABASE_URL`. The script handles conversion automatically.

**`BACKUP_FORCE_IPV4=true`:** Required on Render free tier which has no IPv6 outbound. Forces IPv4 DNS resolution for backup connections.

---

## Current Backup Status

On Render free tier, `pg_dump` is installed via the Dockerfile:
```dockerfile
RUN apk add --no-cache postgresql-client
```

**Where backups go (TD-022, fixed 2026-12-04):** a **separate private** R2 bucket. Local disk (`/app/backups/`) is lost on every Render redeploy, so a dump kept only there is recorded as `not_durable` and the stale-backup alert keeps firing.

**Never use the uploads bucket.** `R2_BUCKET_NAME` is served publicly through `R2_PUBLIC_URL`, so a dump stored there could be downloaded by anyone who guesses its file name (names are timestamps). The backup refuses to upload when `BACKUP_R2_BUCKET_NAME` equals `R2_BUCKET_NAME`. Before this fix, backups were written to `backups/` in the uploads bucket: if R2 was ever configured, check that bucket for `backups/` objects and delete them.

**Setup:**
1. Cloudflare dashboard → R2 → create a bucket, e.g. `nodbusiness-db-backups`. Leave public access **off** (no r2.dev URL, no custom domain).
2. Create an R2 API token with Object Read & Write on **that bucket only**.
3. Set on the backend service:
```bash
BACKUP_R2_BUCKET_NAME=nodbusiness-db-backups
BACKUP_R2_ACCESS_KEY_ID=<token access key>
BACKUP_R2_SECRET_ACCESS_KEY=<token secret>
```
`R2_ACCOUNT_ID` is reused (override with `BACKUP_R2_ACCOUNT_ID`). Without the two `BACKUP_R2_*` keys, the uploads keys are used, which works but gives that key wider reach.

Until a backup bucket is configured, use **manual backups** for important data preservation.

---

## Manual Backup (From Local Machine)

```bash
cd backend

# Create backup to local file
npm run backup

# Or run pg_dump directly
PGPASSWORD=your_password pg_dump \
  "postgresql://postgres.your-project-ref:PASS@db.your-project-ref.supabase.co:5432/postgres?sslmode=require" \
  --no-owner \
  --format=custom \
  | gzip > backup-$(date +%Y%m%d-%H%M%S).sql.gz
```

Backup files are saved to `backend/backups/`.

---

## Restore From Backup

**Restore a `.sql.gz` backup:**

```bash
# Decompress and restore
gunzip -c backup-file.sql.gz | pg_restore \
  --no-owner \
  --dbname="postgresql://postgres.your-project-ref:PASS@db.your-project-ref.supabase.co:5432/postgres?sslmode=require"
```

**Or use the export/restore script:**

```powershell
# Windows PowerShell
.\scripts\export_and_restore_to_supabase.ps1
```

**Warning:** Restore overwrites existing data. Always backup the target database before restoring.

---

## Supabase Built-in Backups (Free Tier)

Supabase free tier does **not** include automated daily backups or Point-in-Time Recovery. It has:
- Daily snapshots (kept for a limited period — not guaranteed)
- No PITR (Point-in-Time Recovery)

**Supabase Pro ($25/mo) adds:**
- Daily backups with 7-day retention
- Point-in-Time Recovery (PITR)
- Manual backup downloads from dashboard

For a production app with real users, upgrade to Supabase Pro before launch.

---

## Backup Verification

To verify a backup is valid:

```bash
# List contents without restoring
pg_restore --list backup-file.sql.gz | head -50

# Test restore to a temporary database
createdb nodbusiness_restore_test
pg_restore --dbname=nodbusiness_restore_test backup-file.sql.gz
psql nodbusiness_restore_test -c "SELECT COUNT(*) FROM users;"
dropdb nodbusiness_restore_test
```

Or use the automated verification script:
```bash
npm run backup:verify
```

---

## Backup Files in Repository

The `backend/backups/` directory contains some historical backup files:
```text
backend/backups/
  nodbusiness-2026-08-23-06-36-26.sql.gz
  nodbusiness-2026-08-23-06-37-35.sql.gz
  nodbusiness-2026-08-23-06-37-48.sql.gz
  nodbusiness-2026-08-23-06-38-56.sql.gz
```

These are from the development phase and contain seed/test data only.

---

## What's Backed Up

The `pg_dump` backup includes:
- All 38 migration tables (users, posts, products, orders, showrooms, etc.)
- All user data, business data, order history
- Schema definitions (tables, indexes, constraints)

**Not included in pg_dump:**
- Supabase Storage files (uploaded images/documents) — backed up separately via Supabase
- Redis data — ephemeral by design, not backed up
- Environment variables — documented in `ENVIRONMENT_VARIABLES.md`

---

## Backup Checklist

Before going live with real users:

- [ ] Create a private R2 backup bucket and set `BACKUP_R2_BUCKET_NAME` (+ a token for that bucket only)
- [ ] If R2 uploads were ever configured, delete any `backups/` objects from the public uploads bucket
- [ ] Verify backup script runs successfully: `app_settings` key `last_database_backup` has `status: "ok"` and an `r2:` destination
- [ ] Test restore from a backup to confirm integrity
- [ ] Consider upgrading to Supabase Pro for daily automated backups + PITR
- [ ] Set `BACKUP_RETENTION_DAYS` appropriately (default 14 is fine for dev)

---

## Retention Policy

| Backup type | Retention |
|---|---|
| Automated daily backups | 14 days (configurable via `BACKUP_RETENTION_DAYS`) |
| Manual backups | Until manually deleted |
| Supabase snapshots (free) | Best-effort, not guaranteed |
| Supabase daily backups (Pro) | 7 days |
