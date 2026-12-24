# Nodbusiness — Disaster Recovery

> **Last updated:** 2026-12-22
> **Status:** Current procedures for the live stack; RPO depends on the backup settings below.
> **RTO target:** < 30 minutes for full recovery
> **RPO target:** < 24 hours for the database — **only if** the daily backup is durable.
> The backup runs daily in production (`scheduled-jobs.yml` → `database-backup`, plus an
> in-process fallback), but it reaches durable storage only with the private R2 bucket set in
> Render (`BACKUP_R2_BUCKET_NAME`, `BACKUP_R2_ACCESS_KEY_ID`, `BACKUP_R2_SECRET_ACCESS_KEY`).
> Without them a dump stays on the instance disk (`/app/backups`, lost on redeploy) and is
> recorded as `not_durable` (`backend/scripts/backup-database.js`, TD-022). The Supabase free
> plan has no point-in-time recovery.
> **Storage files** (uploads, identity documents, receipts) are **not** in any database backup.
> `storage-backup.yml` copies them to R2 once its secrets exist; until then they have no
> backup (open risk, audit NB-017; [BACKUPS.md § Storage files](../operations/BACKUPS.md#storage-files)).
> **Restore proof:** `.github/workflows/restore-drill.yml` restores the newest R2 backup weekly
> and verifies it (`docs/operations/BACKUPS.md`). It fails (red run, audit NB-301) until its R2 secrets
> are set in GitHub Actions, so the RPO is unproven until a run reports "Restore drill passed".

---

## Key Principle

All data lives in **external managed services** — not on the Render server. This means:
- Render container can be deleted and recreated with zero data loss
- Vercel deployment can be redeployed from GitHub with zero data loss
- The only data that can be lost is files uploaded to local disk (not cloud storage)

---

## Scenario 1 — Backend Service Down (Render)

**Symptoms:** `/health` returns 503 or times out. UptimeRobot alert fires.

**Recovery steps:**

```text
1. Check Render dashboard
   → https://dashboard.render.com → nodbusiness-backend → Events
   → Look for crash logs or OOM (out of memory)

2. Check Render logs
   → Render → nodbusiness-backend → Logs
   → Look for startup errors (missing env vars, DB connection failure)

3. If bad deployment:
   → Render → Rollback to the last good deploy (free plan: the two previous deploys)
   → Procedure and limits: ../operations/DEPLOYMENT.md § 5

4. If env var issue:
   → Render → Environment → fix the variable → Save and deploy

5. If Render service deleted or corrupted:
   → Create new Web Service from scratch (see ../operations/DEPLOYMENT.md § 7 First-time setup)
   → All env vars documented in ENVIRONMENT_VARIABLES.md
   → Data is safe in Supabase — nothing lost
   → Expected recovery: ~15 minutes
```

**Verification:** `curl https://nodbusiness-backend-9psf.onrender.com/health` returns `{"status":"ok"}`

---

## Scenario 2 — Frontend Down (Vercel)

**Symptoms:** `nodbusiness.vercel.app` returns error or blank page.

**Recovery steps:**

```text
1. Check Vercel deployment status
   → https://vercel.com → nodbusiness → Deployments
   → Look for failed deployment

2. Instant Rollback to the previous production deployment (Hobby: that one only)
   → Takes seconds; afterwards "Undo Rollback" once the fix is live
   → Procedure: ../operations/DEPLOYMENT.md § 5b

3. If all deployments broken:
   → Merge a fix or revert PR (expedited review); deploy.yml deploys it,
     or re-run the last good "Nodbusiness Deploy" run in GitHub Actions: the deploy
     guard refuses an older commit until ALLOW_OLDER_DEPLOY names it
     (../operations/DEPLOYMENT.md § 5b)
   → Never push to main directly (an empty or docs-only commit does not even start CI)
   → Takes ~8 minutes
```

---

## Scenario 3 — Database Issues (Supabase)

**Symptoms:** `/health` returns `"database": "error"`. All API endpoints return 500.

**Sub-scenario A: Supabase project paused (free tier)**

Free tier projects pause after 1 week of no activity.

```text
1. Go to https://supabase.com → your project
2. Click "Restore project" button
3. Wait 2-3 minutes for project to resume
4. Verify: curl /health shows "database": "connected"
```

Prevention: `supabase-keepalive.yml` GitHub Actions workflow runs every 5 days (`0 8 */5 * *`), and the backend's own traffic keeps the project active.

**Sub-scenario B: Wrong DATABASE_URL**

```text
1. Go to Supabase → Settings → Database → Connection string
2. Select "Transaction mode" (pooler, port 6543) — for Render. The GitHub
   DATABASE_URL secret is the session pooler (port 5432) instead; see
   ../operations/ENVIRONMENT_VARIABLES.md § Database
3. Copy the URL and replace [YOUR-PASSWORD] with your actual password
4. Update in Render → Environment → DATABASE_URL
5. Save and deploy
```

**Sub-scenario C: Database data loss (unlikely — Supabase manages durability)**

Supabase Pro includes Point-in-Time Recovery. On free tier:
```text
1. Supabase's own daily backups (Database → Backups) exist only on paid plans
   (Pro: 7 days); the free plan has none you can restore, and no PITR
2. Restore the newest dump from the private R2 backup bucket
   (`backups/nodbusiness-*.sql.gz`, gzip of pg_dump custom format) into a new
   database: ../operations/BACKUPS.md § Restore. The weekly restore drill
   (`restore-drill.yml`) proves the newest one restores.
3. Re-run migrations: node db/migrate-all.js (applies anything newer than the dump)
4. Restore only from a verified backup. Provision administrator access through the hosting provider's secure procedure; never run local account bootstrap scripts against the recovered hosted database.
```

---

## Scenario 4 — Redis Down (Upstash)

**Symptoms:** Logs show `Redis quota exceeded` or `ioredis unavailable`. App continues working (graceful degradation).

**Impact when Redis is down:**
- Rate limiting falls back to in-memory (per-instance, not shared)
- Token revocation falls back to Postgres (`auth_security_state`, migrate60); still enforced
- BullMQ queues fall back to synchronous execution
- Socket.IO runs in single-instance mode (no Redis adapter)
- User auth cache disabled (more DB queries)

**Recovery steps:**

```text
Option A — Wait for daily reset
   → Upstash free tier resets at midnight UTC (500K/day limit)
   → No action needed

Option B — Create new database
   → console.upstash.com → Delete old database → Create Database
   → Region: eu-central-1 (Frankfurt)
   → Copy new rediss:// URL
   → Render → Environment → REDIS_URL → update → Save and deploy

Option C — Flush the database (resets quota immediately)
   → console.upstash.com → your database → Data Browser → Flush DB
   → Warning: this deletes all cached data (safe — it's all ephemeral)
```

---

## Scenario 5 — Email Service Down (SMTP or Resend)

Production sends over **SMTP** today (`/health` → `services.email: "smtp"`).
Resend is used instead only when `RESEND_API_KEY` is set, with SMTP as the
fallback (`backend/utils/mailer.ts`). Check `/health` first to know which one is live.

**Symptoms:** OTP emails not delivered. Users can't register or log in.

**Impact:** Registration and email-verified login broken. Google OAuth still works.

**Recovery steps:**

```text
1. SMTP (current): check the mail provider's status and the SMTP_* credentials
   in Render; app passwords are often revoked after a password change
2. Resend (if configured): check https://status.resend.com. If quota exceeded (3K/month limit):
   → Wait until next month reset
   → Or upgrade to Resend Pro
3. If API key revoked:
   → resend.com → API Keys → Create new key
   → Render → Environment → RESEND_API_KEY → update → redeploy
4. Switch provider: with SMTP down, add RESEND_API_KEY (Resend takes priority);
   with Resend down, remove RESEND_API_KEY so SMTP is used
```

---

## Scenario 6 — File Uploads Broken (Supabase Storage)

**Symptoms:** Image uploads fail. Uploaded images show broken links.

**Recovery steps:**

```text
1. Check Supabase Storage bucket
   → supabase.com → your project → Storage
   → Verify "uploads" bucket exists and is public

2. If bucket deleted:
   → The public `uploads` bucket is re-created (empty) at backend startup;
     private buckets must be re-created by hand with public access off
   → The files are gone unless the storage backup ran: restore them from
     `storage/<bucket>/` in the R2 backup bucket (../operations/BACKUPS.md § Storage files)

3. If SUPABASE_STORAGE_KEY wrong:
   → Must be a server-only Secret API key (`sb_secret_…`; a legacy service-role JWT still works), NOT the publishable/anon key
   → Supabase → Settings → API Keys → Secret keys → create/copy
   → Render → Environment → SUPABASE_STORAGE_KEY → update → redeploy

4. If Supabase storage quota exceeded (1GB free):
   → Delete old/unused files via Supabase Storage dashboard
   → Or upgrade to Supabase Pro ($25/mo) for 100GB
   → Or configure Cloudflare R2 (R2_* env vars)
```

---

## Scenario 7 — Google OAuth Broken

**Symptoms:** "Sign in with Google" button fails. Error in browser console.

**Recovery steps:**

```text
1. Check OAuth client in Google Cloud Console
   → console.cloud.google.com → APIs → Credentials → your client

2. Verify authorized redirect URIs include (frontend page, not the backend):
   → https://nodbusiness.vercel.app/auth/google/callback
   → http://localhost:3002/auth/google/callback

3. Verify authorized JavaScript origins include:
   → https://nodbusiness.vercel.app

4. If Render URL changed:
   → Update the redirect URI in Google Cloud Console
   → Update GOOGLE_CLIENT_ID in Render (should be unchanged)
   → Update NEXT_PUBLIC_GOOGLE_CLIENT_ID in Vercel

5. If OAuth client deleted:
   → Create new OAuth 2.0 Web application client
   → Add all required URIs
   → Update GOOGLE_CLIENT_ID in both Render and Vercel
   → Redeploy both services
```

---

## Scenario 8 — Full Stack Recovery (Nuclear Option)

If everything is broken and needs to be rebuilt from scratch:

**Time estimate: ~30 minutes**

```text
Step 1 (5 min): Create new Render service
   → dashboard.render.com → New → Web Service
   → Connect sentflix01/empire-x
   → Docker, backend/Dockerfile, backend context, Frankfurt, Free
   → Add all env vars from ENVIRONMENT_VARIABLES.md

Step 2 (5 min): Run migrations
   → Local: cd backend && node db/migrate-all.js (keep TLS certificate verification enabled)
   → Applies every `backend/db/migrateNN.js` in order (ledger table `migration_ledger`); use the session pooler URL (port 5432)

Step 3: Provision admin account securely
   → Use the hosting provider's secure procedure; do not run local dev bootstrap on hosted data.

Step 4 (3 min): Create new Upstash Redis
   → console.upstash.com → Create Database → eu-central-1
   → Update REDIS_URL in Render

Step 5 (2 min): Verify Supabase Storage
   → The public bucket auto-creates on first backend startup; re-create private
     buckets and restore files from the R2 storage copy if the project was lost

Step 6 (5 min): Redeploy frontend
   → Vercel → Deployments → current production → Redeploy,
     or re-run the newest "Nodbusiness Deploy" run (never push to main to force it)

Step 7 (2 min): Update Google OAuth if URL changed
   → Add new Render URL to redirect URIs

Step 8 (2 min): Set up keep-alive
   → cron-job.org → update URL if changed
   → UptimeRobot → update URL if changed

Step 9 (2 min): Verify
   → curl /health → all services connected
   → Log in with the admin account provisioned in Step 3 and open the admin dashboard
```

---

## Data Safety Summary

| Data | Location | Durability | Recovery |
|---|---|---|---|
| User accounts | Supabase PostgreSQL | Managed by Supabase; daily dumps to R2 when configured | The R2 dump (Supabase free has no restorable backups or PITR); see BACKUPS.md |
| Posts, products, orders | Supabase PostgreSQL | Same | Same |
| Uploaded files, identity documents, receipts | Supabase Storage | Managed by Supabase; **not** in Supabase database backups | Lost if a bucket or file is deleted, **unless** `storage-backup.yml` is configured (R2 copy, 14-day soft-delete). Open risk until then (NB-017) |
| Redis cache | Upstash | Ephemeral — by design | Safe to lose — all regenerated |
| Source code | GitHub | Permanent | Never lost |
| Environment variables | Render + Vercel dashboards | Managed by providers | Document in ENVIRONMENT_VARIABLES.md |
| Local disk uploads | `/app/uploads` on Render | **LOST on every redeploy** | Configure Supabase Storage to avoid this |

---

## Emergency Contacts

| Service | Status page | Support |
|---|---|---|
| Render | https://status.render.com | https://community.render.com |
| Vercel | https://vercel-status.com | https://vercel.com/support |
| Supabase | https://status.supabase.com | https://supabase.com/support |
| Upstash | https://status.upstash.com | https://upstash.com/support |
| Resend | https://status.resend.com | https://resend.com/support |
