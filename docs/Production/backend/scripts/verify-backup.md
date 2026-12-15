# scripts/verify-backup.js - Backup Restorability Proof

## 1. What is this?

**Operational script.** Restores a database backup into a throwaway database and checks that it worked.

## 2. Why does it exist?

A backup nobody has restored is a hope, not a plan. This script proves a dump can be restored. It is run weekly by `.github/workflows/restore-drill.yml` against the newest R2 backup (audit NB-066), and by hand with `npm run backup:verify`.

## 3. What does it do?

- Takes `BACKUP_FILE`, or the newest `nodbusiness-*.sql.gz` in `/app/backups/` or `backend/backups/`.
- Refuses the target (`BACKUP_VERIFY_DATABASE_URL`) when it is the same database as `DATABASE_URL` / `BACKUP_DATABASE_URL`, looks like production, or is not on `localhost` / `127.0.0.1` / `::1`; a remote host (Supabase, `pooler.`, Render named explicitly) needs `--allow-remote-target` (audit NB-067).
- Unzips the dump, drops and recreates the target's `public` schema, and runs `pg_restore --no-owner --no-privileges`.
- Fails unless every public table in the dump exists after the restore, there are at least `BACKUP_VERIFY_MIN_TABLES` (default 5) tables and at least `BACKUP_VERIFY_MIN_USERS` (default 0) users. `BACKUP_VERIFY_STRICT=true` also fails on any `pg_restore` error.
- Exit 0 = proven restorable. Tests: `backend/test/verifyBackup.test.js`.

## 4. What does it touch?

- `psql`, `pg_restore` (must be the dump's major version or newer)
- The scratch database named by `BACKUP_VERIFY_DATABASE_URL` (its `public` schema is destroyed)
- Related: `scripts/backup-database.js`, `docs/operations/BACKUPS.md`
