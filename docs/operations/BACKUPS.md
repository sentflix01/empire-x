# Nodbusiness — Backup Strategy

> **Last updated:** December 23, 2026
> **Database:** Supabase PostgreSQL (project `your-project-ref`)
> **Backup tool:** pg_dump 17 (built into the backend Docker image via `postgresql17-client`)

---

## Backup Overview

| Type | Method | Frequency | Retention | Storage |
|---|---|---|---|---|
| Automated daily backup | `scripts/backup-database.js` | Daily (scheduled-jobs workflow; in-process hourly check as fallback) | 14 days (newest 3 always kept) | Private R2 bucket `BACKUP_R2_BUCKET_NAME` (local disk = not durable) |
| Manual backup | `npm run backup` | On demand | Same retention as above | R2 backup bucket if configured, else local `/app/backups/` |
| Restore drill | `.github/workflows/restore-drill.yml` | Weekly (Mon 04:23 UTC) | Nothing kept | Restores the newest R2 dump into a throwaway Postgres and verifies it |
| Storage files | `scripts/backup-storage.js` via `.github/workflows/storage-backup.yml` | Daily 02:47 UTC — **off until its secrets exist** | Deleted files kept 14 days (soft delete) | `storage/` and `storage-deleted/` in the same private R2 bucket |
| Supabase managed | Supabase daily backups | Daily on **paid plans only** (Pro: 7 days); none restorable on Free | — | Supabase infrastructure |

---

## How Automated Backups Work

The backend host sleeps when idle, so an in-process timer alone can miss days (audit
NB-035). Two triggers run the same script:

1. **Scheduled-jobs workflow (primary).** `.github/workflows/scheduled-jobs.yml` calls
   `POST /api/internal/jobs/database-backup` daily at 01:23 UTC (and wakes the server).
   `runScheduledBackup()` skips when the last backup with status `ok` is under 23 hours old,
   so a second call the same day does nothing. A failure, or a run that stored no copy in the
   private bucket (`no_backup_bucket`, `auth_failure`, `network_failure`, …), answers `500`, which
   fails the workflow run: a green run means a permanent backup exists. The bucket and file names
   stay out of the answer, because the workflow log is public.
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

`pg_dump` cannot use the Supabase transaction pooler (port 6543). It needs a **session connection** (port 5432). The backup script automatically switches a pooler URL to the same host's session mode.

**Automatic conversion (in `stripPgbouncerParam`):**
```text
postgresql://postgres.your-project-ref:PASS@aws-0-eu-west-1.pooler.supabase.com:6543/postgres
              ↓ automatically converted to ↓
postgresql://postgres.your-project-ref:PASS@aws-0-eu-west-1.pooler.supabase.com:5432/postgres
```

It does not use the direct host `db.<ref>.supabase.co`: on the Supabase free plan that host is
[IPv6 only](https://supabase.com/docs/guides/database/connecting-to-postgres), and Render has no outbound IPv6. Until
2026-12-22 the script rewrote every pooler URL to that host, `BACKUP_DATABASE_URL` included.

**Render env var `BACKUP_DATABASE_URL`:** Leave it unset, unless the backup needs another address than `DATABASE_URL`. The
script converts either one. A value that is blank or not a valid `postgres://` URL is ignored with a warning in the log, and
`DATABASE_URL` is used (since 2026-12-23; before, it stopped every backup).

**Password characters.** The script reads the URL with the same parser as the app and passes it to `pg_dump` as `PG*`
environment variables. Until 2026-12-23 it passed the URL itself, which `pg_dump` reads more strictly: an unencoded `%`,
`@` or space in the password worked for the app but broke every backup, and part of the password was written to the log
and to `last_database_backup`.

**`BACKUP_FORCE_IPV4`:** No longer read. The session pooler address already is IPv4.

**When it fails:** the job answers `500` with a fixed `reason` (`permission_denied`, `version_mismatch`, `auth_failure`,
`too_many_connections`, `connection`, `invalid_database_url`, `r2_upload`, …; the list is `FAILURE_REASONS` in the script), shown in
the Scheduled jobs log. The full message is in `last_database_backup`.

---

## Current Backup Status

On Render free tier, `pg_dump` is installed via the Dockerfile:
```dockerfile
RUN apk add --no-cache postgresql17-client
```

The version is pinned to 17, the version `restore-drill.yml` restores with. Alpine 3.25 no longer ships it, so the image is
pinned to `node:22-alpine3.24`. Move both files to a newer major together.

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
  | gzip > nodbusiness-$(date +%Y-%m-%d-%H-%M-%S).sql.gz
```

`npm run backup` uploads to the R2 backup bucket when it is configured, and
always writes its local copy to `/app/backups/` (an absolute path: inside the
container on Render, and on your own machine if you run it there).
There is no `backend/backups/` directory in the repository.

**File format:** every backup is a `pg_dump --format=custom` archive that was
then gzipped (`nodbusiness-<timestamp>.sql.gz`). Despite the `.sql` in the
name it is **not** plain SQL: `psql` cannot read it, and `pg_restore` cannot
read the `.gz` file directly. Always unzip first (`gunzip -c`).

**Getting a dump from R2:**
```bash
aws s3api list-objects-v2 --endpoint-url "https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com" \
  --bucket "$BACKUP_R2_BUCKET_NAME" --prefix backups/nodbusiness- --query 'sort_by(Contents,&LastModified)[-1].Key'
aws s3api get-object --endpoint-url "https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com" \
  --bucket "$BACKUP_R2_BUCKET_NAME" --key backups/nodbusiness-<timestamp>.sql.gz nodbusiness-<timestamp>.sql.gz
```
(`AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` = the R2 token, `AWS_DEFAULT_REGION=auto`.)

---

## Restore From Backup

**Restore a `.sql.gz` backup:**

```bash
# Unzip first: the file is a gzipped pg_dump custom-format archive
gunzip -c nodbusiness-<timestamp>.sql.gz > nodbusiness-<timestamp>.dump

# Restore (pg_restore must be the same major version as pg_dump, or newer)
pg_restore \
  --no-owner \
  --dbname="postgresql://postgres.your-project-ref:PASS@db.your-project-ref.supabase.co:5432/postgres?sslmode=require" \
  nodbusiness-<timestamp>.dump
```

Restore into a **new** database (or Supabase project) first, check it, then
switch `DATABASE_URL`; this keeps the damaged database for investigation.

**Or use the export/restore script:**

```powershell
# Windows PowerShell
.\scripts\export_and_restore_to_supabase.ps1
```

**Warning:** Restore overwrites existing data. Always backup the target database before restoring.

---

## Supabase Built-in Backups (Free Tier)

Supabase backs up **Pro, Team and Enterprise** projects daily; the free plan
has **no backups you can restore or download** and no Point-in-Time Recovery
(https://supabase.com/docs/guides/platform/backups, checked 2026-12-09). On
this free reference deployment the R2 dumps above are the only database
backup. Supabase backups never include Storage files.

**Supabase Pro ($25/mo) adds:**
- Daily backups with 7-day retention
- Point-in-Time Recovery (PITR)
- Manual backup downloads from dashboard

For a production app with real users, upgrade to Supabase Pro before launch.

---

## Backup Verification

To verify a backup is valid:

```bash
# Unzip, then list contents without restoring
gunzip -c nodbusiness-<timestamp>.sql.gz > nodbusiness-<timestamp>.dump
pg_restore --list nodbusiness-<timestamp>.dump | head -50

# Test restore to a temporary database
createdb nodbusiness_restore_test
pg_restore --no-owner --no-privileges --dbname=nodbusiness_restore_test nodbusiness-<timestamp>.dump
psql nodbusiness_restore_test -c "SELECT COUNT(*) FROM users;"
dropdb nodbusiness_restore_test
```

Or use the automated verification script (it unzips for you):
```bash
cd backend
BACKUP_FILE=/path/to/nodbusiness-<timestamp>.sql.gz \
BACKUP_VERIFY_DATABASE_URL=postgresql://localhost/nodbusiness_restore_test \
npm run backup:verify
```

`verify-backup.js` drops and recreates the `public` schema of its target, so
it refuses (audit NB-067):
- a target that is the same database as `DATABASE_URL` or `BACKUP_DATABASE_URL`;
- a URL that looks like production;
- any host other than `localhost` / `127.0.0.1` / `::1` (Supabase,
  `pooler.` and Render hosts are named in the error) unless you pass
  `--allow-remote-target` (`npm run backup:verify -- --allow-remote-target`).

It checks that every public table in the dump exists after the restore, at
least `BACKUP_VERIFY_MIN_TABLES` (default 5) tables, and at least
`BACKUP_VERIFY_MIN_USERS` (default 0) users. `BACKUP_VERIFY_STRICT=true`
also fails on any `pg_restore` error (a Supabase dump restored into plain
Postgres usually logs a few harmless errors for Supabase-only extensions).

### Weekly restore drill (automated)

`.github/workflows/restore-drill.yml` runs every Monday at 04:23 UTC (and on
demand from the Actions tab). It downloads the newest
`backups/nodbusiness-*.sql.gz` from the R2 backup bucket, fails if it is older
than 48 hours, restores it into a Postgres 17 service container on the runner,
and runs `verify-backup.js` with `BACKUP_VERIFY_MIN_USERS=1`. A failure turns
the run red (GitHub e-mails the workflow owner) and sends a Telegram alert when
`TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` are set. The dump is deleted at the
end of the job and is never uploaded as an artifact.

It needs these GitHub Actions secrets (the same names the backend uses):
`BACKUP_R2_BUCKET_NAME`, and `BACKUP_R2_ACCOUNT_ID`, `BACKUP_R2_ACCESS_KEY_ID`,
`BACKUP_R2_SECRET_ACCESS_KEY` (or the `R2_*` uploads equivalents). A read-only
token for the backup bucket is enough. **Without them the drill is skipped
with a warning annotation** — a green run then proves nothing; check the run
summary for "Restore drill passed".

---

## Storage files

**Open risk (audit NB-017):** Supabase Storage objects — public uploads,
identity-verification documents (`PRIVATE_SUPABASE_BUCKET`) and payment
receipts (`RECEIPTS_SUPABASE_BUCKET`) — are in **no** backup until the
storage backup below is switched on. A deleted bucket or file is gone.

**Free mitigation (proposed, off by default; DECISIONS 2026-12-09
"Storage backup"):** `backend/scripts/backup-storage.js`, run daily by
`.github/workflows/storage-backup.yml`.

- Lists every object in each configured bucket through the Storage API and
  copies new or changed ones (by size) to `storage/<bucket>/<path>` in the
  **private** R2 backup bucket (`BACKUP_R2_BUCKET_NAME`, never the uploads
  bucket). Cloudflare R2's free tier covers 10 GB-month of storage.
- A file deleted in Supabase is moved to `storage-deleted/<date>/<bucket>/<path>`
  and purged after `BACKUP_RETENTION_DAYS` (14) days: a mistaken delete can be
  undone for two weeks, and erased personal data (for example a deleted
  account's ID documents) leaves the backup within the same window as the
  database dumps.
- Refuses to soft-delete more than half of a bucket's copies in one run (a
  wrong key that lists nothing must not empty the backup); the run fails and
  alerts instead.
- Without its secrets the workflow prints a warning and does nothing.

**Turn it on (owner):** in GitHub → Settings → Secrets and variables →
Actions add `SUPABASE_URL`, `SUPABASE_STORAGE_KEY`, `SUPABASE_BUCKET`,
`PRIVATE_SUPABASE_BUCKET` (and `RECEIPTS_SUPABASE_BUCKET` if used), plus the
`BACKUP_R2_*` secrets with an R2 token that can **write** the backup bucket.
Then Actions → *Daily Storage Backup* → **Run workflow** with *dry run* on,
check the listed counts, and run it again without dry run.

**Restore files:**
```bash
# All files of one bucket back into Supabase Storage (S3-compatible endpoint
# needs Storage S3 keys), or download and re-upload with the dashboard/CLI:
aws s3 sync "s3://$BACKUP_R2_BUCKET_NAME/storage/uploads/" ./restore-uploads/ \
  --endpoint-url "https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com"
# A file deleted by mistake: copy it back from storage-deleted/<date>/<bucket>/<path>
```
Database rows reference files by path, so restoring the same paths into a
bucket with the same name makes the links work again.

---

## Backup Files in Repository

None. The repository has no `backend/backups/` directory, and backups must
never be committed: they contain personal data.

---

## What's Backed Up

The `pg_dump` backup includes:
- Every table created by `backend/db/migrateNN.js` (users, posts, products, orders, showrooms, …)
- All user data, business data, order history
- Schema definitions (tables, indexes, constraints)

**Not included in pg_dump:**
- Supabase Storage files (uploaded images, identity documents, receipts). Supabase does **not** back them up either; see [Storage files](#storage-files)
- Redis data — ephemeral by design, not backed up
- Environment variables — documented in `ENVIRONMENT_VARIABLES.md`

---

## Backup Checklist

Before going live with real users:

- [ ] Create a private R2 backup bucket and set `BACKUP_R2_BUCKET_NAME` (+ a token for that bucket only)
- [ ] If R2 uploads were ever configured, delete any `backups/` objects from the public uploads bucket
- [ ] Verify backup script runs successfully: `app_settings` key `last_database_backup` has `status: "ok"` and an `r2:` destination
- [ ] Add the restore-drill secrets to GitHub Actions and confirm a run of `restore-drill.yml` shows "Restore drill passed"
- [ ] Add the storage-backup secrets ([Storage files](#storage-files)) and confirm a `storage-backup.yml` run copies files
- [ ] Consider upgrading to Supabase Pro for daily automated backups + PITR
- [ ] Set `BACKUP_RETENTION_DAYS` appropriately (default 14 is fine for dev)

---

## Retention Policy

| Backup type | Retention |
|---|---|
| Automated daily backups | 14 days (configurable via `BACKUP_RETENTION_DAYS`) |
| Manual backups | Until manually deleted |
| Storage copies (`storage/`) | As long as the file exists in Supabase |
| Deleted storage copies (`storage-deleted/<date>/`) | `BACKUP_RETENTION_DAYS` (14) days |
| Supabase backups (free) | None |
| Supabase daily backups (Pro) | 7 days |
