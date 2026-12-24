# Nodbusiness — Incident Response Playbook

> Step-by-step procedures for when things go wrong.
> The goal is consistent, calm, fast recovery — not heroics.
> Severity definitions, SLAs, and escalation live in **`operations/SEVERITY_LEVELS.md`** (canonical).
> Last updated: 2026-12-21 (secrets to rotate, audit log, two-step sign-in; audit NB-161)

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| SEV | Severity level (see `SEVERITY_LEVELS.md`) |
| IC | Incident Commander |
| RCA | Root Cause Analysis |
| MTTR | Mean Time To Resolve |
| JWT | JSON Web Token |
| API | Application Programming Interface |
| DB | Database |
| UTC | Coordinated Universal Time |

---

## SEV-1 Response: Platform Down

### Step 1: Detect (< 5 min)
- **Sentry** — error spike alert
- **UptimeRobot** — `GET /health` returns non-200 → email/Telegram alert fires within 1 minute
- **User reports** — Telegram/WhatsApp from users

### Step 2: Communicate (< 10 min)
```text
Post to team Telegram ("Nodbusiness Incidents"):
"🔴 SEV-1 INCIDENT — [service] is down as of [time].
Investigating. Will update in 30 min."
```

### Step 3: Diagnose (< 15 min)
```bash
# Check Render service logs
# Render → your backend service → Logs tab (live tail available)

# Check database
psql "$DATABASE_URL" -c "SELECT 1"

# Check health endpoint
curl -s https://your-app.onrender.com/health | jq

# Check recent deployments
git log --oneline -10
```

### Step 4: Mitigate
**If bad deployment:**
Follow [DEPLOYMENT.md § 5 Rollback](DEPLOYMENT.md#5-rollback): (a) Render →
**Rollback** to the previous deploy, (b) Vercel **Instant Rollback**, then
(c) a revert PR with an expedited review. Never push to `main` directly.
Neither rollback undoes database migrations.

**If database issue:**
- Supabase console → check if project is paused → Resume
- Check Supabase status: https://status.supabase.com
- Kill long-running queries:

```sql
-- Longest-running queries right now
SELECT pid, now() - query_start AS runtime, state, left(query, 80) AS query
FROM pg_stat_activity
WHERE state <> 'idle'
ORDER BY runtime DESC;

-- Terminate a specific runaway query
SELECT pg_terminate_backend(<pid>);

-- Kill idle connections holding pool slots
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE state = 'idle'
  AND state_change < NOW() - INTERVAL '10 minutes';
```

**If Render service is unreachable (worst case):**
- See DISASTER_RECOVERY.md — redeploy from GitHub, all data is in external services (Supabase database and Storage; Upstash Redis when configured)
- No data loss from losing the instance — all durable storage is external
- Expected recovery: merge a fix PR into `main` → CI passes → GitHub Actions `deploy.yml` runs migrations and calls the Render deploy hook (~10–15 minutes in all). Render auto-deploy is off: a push alone does not deploy. To redeploy the current commit without a push, re-run `deploy.yml` or use Render → Manual Deploy

### Step 5: Resolve & Document
```text
Post to team Telegram:
"✅ SEV-1 RESOLVED — [service] restored at [time].
Root cause: [cause].
Fix: [what was done].
Postmortem within 72h using operations/POSTMORTEM_TEMPLATE.md."
```

---

## SEV-1 Response: Security Breach

**Signs:** Unexpected admin actions, data accessed by unknown IPs, user reports of account takeover.

### Immediate actions (< 15 min)
1. **Protect two-step sign-in, then invalidate every session.** Rotating `JWT_SECRET` signs everyone out at once (it signs all access *and* refresh tokens), but read this first:
   - If `MFA_ENCRYPTION_KEY` is **not** set in Render, authenticator secrets and recovery codes are protected with a key derived from `JWT_SECRET`. Rotating it alone makes **both** unusable: everyone with two-step sign-in, admins included, is locked out.
   - So in **one** save in Render → Environment: set `MFA_ENCRYPTION_KEY` to the **old** `JWT_SECRET` value, and `JWT_SECRET` to a new random value (command in [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md)). If `MFA_ENCRYPTION_KEY` is already set, change only `JWT_SECRET`.
   - If the old `JWT_SECRET` leaked **together with** the database, the authenticator secrets are exposed too: ask people to turn two-step sign-in off and on again after they sign in.
   - If it was already rotated alone: put the old value in `MFA_ENCRYPTION_KEY` and everything works again. Only if the old value is lost, remove one account's setup (`DELETE FROM user_mfa WHERE user_id = '<user id>'`) after checking who the person is.
   - For one account, revoke only that person's sessions: a password reset, a ban or "Sign out everywhere" does it (`revokeAllSessions`, stored in Postgres and mirrored to Redis).
2. **Force password reset for affected accounts:** clear `password_hash` or mark accounts and trigger the forgot-password flow.
3. **Rotate the other secrets that may have leaked** (full list: [SECURITY.md § Secrets Management](../backend/SECURITY.md#secrets-management)):
   - Database password: `DATABASE_URL` in Render **and** in the GitHub Actions secrets
   - `SUPABASE_STORAGE_KEY` (Render and GitHub), `R2_*` / `BACKUP_R2_*` keys (Render and GitHub)
   - Plan billing: `STRIPE_SECRET_KEY`, `STRIPE_SUBSCRIPTION_WEBHOOK_SECRET`, `CHAPA_SECRET_KEY`, `CHAPA_WEBHOOK_SECRET`. ~~`STRIPE_WEBHOOK_SECRET`~~ is retired (the order-checkout webhook answers 410)
   - `JOBS_SECRET` (Render and GitHub, same value), `API_PROXY_SECRET` (Render and Vercel, same value)
   - Email (`RESEND_API_KEY` or `SMTP_PASS`), `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` (then register the webhook again), AI keys
   - Deploy access: `RENDER_DEPLOY_HOOK_URL`, `VERCEL_TOKEN`
   - Do **not** simply replace `MFA_ENCRYPTION_KEY` (see step 1) or `EXTERNAL_API_ENCRYPTION_KEY`: data encrypted with the old value becomes unreadable
4. **Preserve evidence first where possible:** download Render logs before they rotate (retention is limited on free tier) and snapshot suspicious rows.
5. **Block attacker infrastructure:** Render → Settings → IP Allow List (paid feature) or place Cloudflare WAF in front of the backend if configured.

### Investigation
~~There is no dedicated audit-log table yet.~~ Start with `audit_logs`
(`migrate36.js`, written by `backend/lib/auditLogger.ts`): admin, moderation,
appeal, identity-check and feature-flag actions, and a reused refresh token
(`auth.refresh_token_reused`, a sign of a stolen session). Ordinary sign-ins, a
seller confirming a payment and plan payments are **not** in it: use the tables
and logs below for those.
It is not append-only yet (TD-012 in `operations/TECHNICAL_DEBT.md`), so
someone with database access could have changed it: compare it with the Render
logs. It holds personal data: share extracts only with the people handling the
incident.

```sql
-- What happened in the last 24 hours, newest first
SELECT created_at, actor_id, action, entity_type, entity_id, ip_address
FROM audit_logs
WHERE created_at > NOW() - INTERVAL '24 hours'
ORDER BY created_at DESC
LIMIT 200;

-- Everything one account did
SELECT created_at, action, entity_type, entity_id, ip_address, metadata
FROM audit_logs
WHERE actor_id = '<user id>'
ORDER BY created_at DESC
LIMIT 200;

-- Auth-related error spikes by fingerprint (error_events table, migrate30)
SELECT fingerprint, any_value(path) AS path, max(last_seen_at) AS last_seen,
       sum(occurrence) AS hits
FROM error_events
WHERE last_seen_at > NOW() - INTERVAL '24 hours'
GROUP BY fingerprint
ORDER BY hits DESC
LIMIT 50;
```

- **Render logs** (JSON/Pino): grep for `auth`, `/api/admin`, `login`, `reset-password` in the Render → Logs tab.
- **Stripe/Chapa dashboards**: unexpected transfers, webhook failures, new bank accounts.
- Application data: check `orders`, `subscription_payments`, `business_payment_accounts` (a changed bank or mobile-money number sends buyers' money to someone else) and `profile_owner_payouts` for rows created or changed outside normal patterns. `wallet_transactions` and `commissions` belong to the retired platform-collection model (2026-10-16): any newer row there is itself suspicious.

> Do not run speculative SQL against tables that may not exist. Anything you cannot verify,
> capture from logs instead.

### Notification
- Notify affected users within 72 hours (GDPR requirement).
- Notify Ethiopia's Information Network Security Agency (INSA) per legal review if personal data of >1,000 users is affected. Thresholds harmonized with `compliance/DATA_GOVERNANCE.md §6`.
- Post breach notice on platform. Templates: `support/CRISIS_COMMUNICATION.md`.

---

## SEV-2 Response: Payment Processing Degraded

```bash
# Check Stripe status
curl https://status.stripe.com/api/v2/status.json

# Check Chapa status
# (No public status API — contact Chapa support / dashboard)

# If Stripe webhook failing:
# Check STRIPE_SUBSCRIPTION_WEBHOOK_SECRET is correct (endpoint /api/subscriptions/webhook)
# If Chapa webhook failing: check CHAPA_WEBHOOK_SECRET (/api/subscriptions/webhook/chapa)
# Verify webhook endpoint is accessible
# Check Render logs for webhook route errors in Render → service → Logs tab
```

**Mitigation — disable a payment rail (Render env var + deploy):**

```text
Render → backend service → Environment
  FF_STRIPE_PAYMENTS=false   (Stripe USD plan billing)
  FF_CHAPA_PAYMENTS=false    (Chapa ETB plan billing)
→ save and deploy; the switch is live when the new instance is (minutes, not instant)
```

`render.yaml` pins `FF_STRIPE_PAYMENTS` and `FF_CHAPA_PAYMENTS` to `"true"`, and an env var beats the admin flag panel (`backend/lib/featureFlags.ts`: env var first). While those env vars are set, the admin override (`ff:<name>` in `app_settings`) **does nothing** for these two flags (audit NB-015). Set the value back to `true` and deploy to re-enable; change `render.yaml`
as well if the rail stays off, or a Blueprint sync turns it back on.
~~Buyers on the disabled rail fall back to COD/Chapa per checkout logic.~~ Shoppers are not affected: orders are paid
to the seller directly. Only business owners who want to buy or renew a plan are: they can use the other rail.

---

## SEV-2 Response: Database Connection Exhausted

```sql
-- Check current connections vs limit
SELECT count(*) AS used,
       (SELECT setting::int FROM pg_settings WHERE name='max_connections') AS max_conn
FROM pg_stat_activity;

-- Who is connected?
SELECT client_addr, state, count(*)
FROM pg_stat_activity GROUP BY 1,2 ORDER BY 3 DESC;

-- Kill idle connections
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE state = 'idle' AND state_change < NOW() - INTERVAL '10 minutes';
```

**Fix:** Increase `DB_POOL_MAX` env var in Render → your service → Environment (default 5), or ensure Supavisor pooler URL (port 6543) is used for the app connection instead of the direct connection (port 5432).

---

## On-Call Responsibilities

Rotation, escalation contacts, and duties: see **`operations/ON_CALL.md`**.
Response SLAs per severity: see **`operations/SEVERITY_LEVELS.md`**.

## Postmortems

Use **`operations/POSTMORTEM_TEMPLATE.md`** — required for every SEV-1/SEV-2, due within
72 hours of mitigation. Action items land in `operations/TECHNICAL_DEBT.md`.

## Status Page

**Not set up yet (checked 2026-12-21): there is no public status page to update.** Until there is one, tell users through
the channels in [CRISIS_COMMUNICATION.md](../support/CRISIS_COMMUNICATION.md).

Plan: a public status page at `status.nodbusiness.app` (needs the domain; the free UptimeRobot subdomain does not) using **UptimeRobot** (free, no card required). Create monitors for `/health` on the Render backend and the Vercel frontend URL. UptimeRobot provides a hosted status page — point DNS to it or use the UptimeRobot subdomain.

Once it exists: update it within 5 minutes of detecting a SEV-1 or SEV-2 incident.
