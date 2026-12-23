# Nodbusiness — Monitoring

> **Last updated:** 2026-12-23 (backup failure reason); 2026-12-22 (alerts checked in Sentry, NB-350)
> **Current monitoring stack:** cron-job.org + UptimeRobot + Sentry + Render Logs

---

## Monitoring Stack Overview

| Tool | Purpose | Where |
|---|---|---|
| **cron-job.org** | Keep-alive ping (prevent Render sleep) | https://cron-job.org |
| **UptimeRobot** | Uptime monitoring + email alerts | https://uptimerobot.com |
| **Sentry** | Error tracking + stack traces | https://sentry.io |
| **Render Logs** | Live server logs, deploys | Render → nodbusiness-backend → Logs |
| **Vercel Logs** | Frontend function logs | Vercel → nodbusiness → Logs |
| **GitHub Actions** | CI/CD pipeline status | https://github.com/sentflix01/empire-x/actions |
| **Backend `/health`** | Status endpoint (uptime monitors) | https://nodbusiness-backend-9psf.onrender.com/health |
| **Backend `/livez`, `/readyz`** | Liveness (Render health check) / readiness | https://nodbusiness-backend-9psf.onrender.com/livez |

---

## 1. cron-job.org — Keep-Alive

**Purpose:** Render free tier spins down after 15 minutes of inactivity. This monitor pings the health endpoint every minute to prevent that.
`/livez` is enough for keep-alive and costs no database query; `/health` also works.

| Setting | Value |
|---|---|
| URL | `https://nodbusiness-backend-9psf.onrender.com/health` |
| Interval | Every 1 minute |
| Method | GET |
| Expected status | 200 |

**Dashboard:** https://cron-job.org → Jobs

**What to do if job fails:**
- Check Render logs for startup errors
- Verify `DATABASE_URL` is correct in Render environment

---

## 2. UptimeRobot — Uptime Monitoring

**Purpose:** Sends email alerts when the backend goes down or comes back up.

| Setting | Value |
|---|---|
| Monitor name | `Nodbusiness Backend` |
| URL | `https://nodbusiness-backend-9psf.onrender.com/health` |
| Type | HTTP(s) |
| Interval | Every 5 minutes |
| Alert | Email on down + email on recovery |

**Dashboard:** https://uptimerobot.com → Dashboard

**Alert email:** Sent to the account email on down/up events.

**Add more monitors when ready:**
- Frontend: `https://nodbusiness.vercel.app`
- API docs: `https://nodbusiness-backend-9psf.onrender.com/api/docs`

---

## 3. Backend Health Endpoints

| Path | Checks | Used by |
|---|---|---|
| `GET /livez` | The process answers HTTP. No database or Redis call. `200 {"status":"ok"}` | Render `healthCheckPath` (`render.yaml`), keep-alive pings |
| `GET /readyz` | Database `SELECT 1` (3 s limit) and Redis when `REDIS_URL` is set. `200`, or `503` with `{"status":"unavailable","checks":{...}}` | Readiness checks, deploy verification |
| `GET /health` | Database and Redis state, version; provider names for admins | UptimeRobot, CI `wait-on`, smoke test, Admin and DevOps dashboards |

Render restarts an instance whose health check fails. Using `/livez` there
means a short Supabase outage no longer restarts healthy instances (which
added to the outage); UptimeRobot on `/health` still alerts on it.

**URL:** `https://nodbusiness-backend-9psf.onrender.com/health`

**Response format:**
```json
{
  "status": "ok",
  "timestamp": "2026-09-22T02:19:07.734Z",
  "version": "1.0.0",
  "services": {
    "database": "connected",
    "redis": "connected",
    "ai": "gemini",
    "email": "resend",
    "storage": "supabase"
  }
}
```

**Status values:**

| Field | Possible values | Meaning |
|---|---|---|
| `status` | `ok` / `degraded` | `ok` = DB connected. `degraded` = DB error |
| `database` | `connected` / `error` / `disconnected` | PostgreSQL pool status |
| `redis` | `connected` / `error` / `not configured` | Upstash Redis status |
| `ai` | `gemini` / `openai` / `not configured` | Active AI provider (admins only) |
| `email` | `resend` / `smtp` / `misconfigured` / `console` | Email delivery method (admins only) |
| `storage` | `supabase` / `r2` / `local` | File storage provider (admins only) |

`ai`, `email` and `storage` are returned only when the request carries the
access token of an admin (the Admin and DevOps dashboards send it). Anonymous
callers see `status`, `timestamp`, `version`, `database` and `redis`.

**HTTP status codes:**
- `200` — database connected (even if Redis/AI/email degraded)
- `503` — database error (app cannot serve requests)

---

## 4. Sentry — Error Tracking

**Backend DSN:** Set in Render env var `SENTRY_DSN`
**Frontend DSN:** Set in Vercel env var `NEXT_PUBLIC_SENTRY_DSN`

**Dashboard:** https://sentry.io → your organization

**What Sentry captures:**
- Unhandled exceptions in Express routes
- Unhandled Promise rejections
- JavaScript errors in the browser: uncaught errors, rejected promises, the
  route and root error pages (`app/error.tsx`, `app/global-error.tsx`) and
  `components/ErrorBoundary.tsx`
- Errors in Next.js server rendering, route handlers and the proxy
  (`instrumentation.ts`, `onRequestError`)
- Performance traces (API response times) on the backend; frontend tracing
  only when built with `SENTRY_ENABLE_TRACING=true`

**Frontend set-up (TD-011):** `frontend-next/lib/sentry.ts` holds the shared
options. The browser SDK is loaded after the page is idle
(`instrumentation-client.ts`), so it adds about 2 KB to the first load; errors
before that are buffered and sent once it starts. Privacy: the user is
identified by id only, `sendDefaultPii` is off, and automatic IP address,
cookie, request-body and local-variable collection is turned off
(`dataCollection`). Session Replay is not used. In the Sentry project settings
also turn on **Security & Privacy → Prevent Storing of IP Addresses**.
Source maps are uploaded only when `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and
`SENTRY_PROJECT` are set on Vercel, and are removed from the deployed build.

**Alert configuration:** Set up in Sentry → Alerts → Create Alert Rule
- Recommend: alert on >10 new errors in 1 hour

---

## 5. Render Logs

**Access:** Render → nodbusiness-backend → Logs

**Log format:** JSON (Pino logger)

```json
{
  "level": 30,
  "time": 1790039607058,
  "service": "nodbusiness-backend",
  "env": "production",
  "method": "GET",
  "url": "/api/products",
  "statusCode": 200,
  "responseTimeMs": 245,
  "requestId": "3f2b6c1e-0d2a-4b8e-9f57-1a2b3c4d5e6f",
  "msg": "http"
}
```

Every log line written while a request is handled (route and library
`logger.error`/`warn` calls included, not only the `http` access line) carries
the same `requestId`, so you can filter one request end to end. The id is the
caller's `X-Request-ID` when it is 8–64 letters, digits, `_` or `-`; otherwise
the backend generates a UUID. It is returned in the `X-Request-ID` response
header and as `request_id` in error bodies, and tagged `request_id` in Sentry.

**Log levels:**
- `10` = trace
- `20` = debug
- `30` = info
- `40` = warn
- `50` = error
- `60` = fatal

**Key log patterns to watch:**

| Log message | Meaning | Action |
|---|---|---|
| `Redis connected` | Redis working | Good ✅ |
| `Redis quota exceeded` | Upstash free quota used up (500K commands/month per the code comments; confirm in the console) | Upgrade to pay-as-you-go or wait for the reset |
| `ioredis unavailable — using no-op stub` | REDIS_URL wrong or Redis down | Check REDIS_URL env var |
| `☁️ Supabase Storage bucket "uploads" ready` | Storage working | Good ✅ |
| `backup: FAILED` | pg_dump failed | The Scheduled jobs log shows a `reason` code. Read `last_database_backup` in `app_settings` for the error. The URL must be the Supabase pooler (the script uses its session mode, port 5432), not the IPv6-only direct host |
| `Database connected` | DB working | Good ✅ |
| `Startup cache warm complete` | App fully ready | Good ✅ |

**Filter logs by level in Render:**
- Use the search box in Render Logs tab
- Filter: `"level":50` for errors only
- Filter: `"msg":"http"` for HTTP requests only

---

## 6. Vercel Logs

**Access:** Vercel → nodbusiness → Logs

Shows:
- Next.js server-side rendering errors
- API route errors (if any Next.js API routes exist — currently none)
- Build errors

---

## 7. GitHub Actions — CI/CD Status

**Access:** https://github.com/sentflix01/empire-x/actions

**Workflows:**
- `Nodbusiness CI` — runs on every push to `main`
- `Nodbusiness Deploy` — runs after CI passes
- `DB migrate → PostgreSQL (manual)` — manual trigger only
- `Supabase Keep-Alive` — runs every 6 hours to prevent Supabase free tier pausing

**Expected CI duration:** ~3-4 minutes
**Expected Deploy duration:** ~5-8 minutes

**If CI fails:**
1. Click the failed workflow run
2. Expand the failed job
3. Read the error — usually typecheck, test failure, or lint error

---

## 8. Admin DevOps Panel

The app has a built-in admin operations board accessible to `admin` role users.

**Route:** `/admin` (after logging in as admin)

Features:
- Error event tracking (`error_events` table)
- Feature flag management
- System health summary
- Recent deploy history

### Alert checks (every 15 minutes)

**Since 2026-12-21 (audit NB-069):** `alert-checks` also runs inside the backend every 15 minutes
(`backend/lib/inProcessJobs.ts`, behind its job lease), because GitHub delays scheduled workflows by hours. A new
`jobs_late` alert lists the 15-minute jobs (and hourly stories cleanup) whose last finished run in `job_leases` is
over 2 hours old (SEV3) or over 6 hours old (SEV2). It shows on the DevOps page; like other SEV2/SEV3 alerts it is not
paged.

**Since 2026-12-21 (audit NB-086):** order emails go through the `email_outbox` table (`backend/lib/emailOutbox.ts`).
The `email_outbox_failed` alert counts emails that failed all 6 tries in the last 24 hours: SEV3 from 1, SEV2 from 10.
It usually means the mail provider (Resend or SMTP) is down or rejecting mail. To look:
`SELECT kind, status, attempts, last_error, created_at FROM email_outbox WHERE status <> 'sent' ORDER BY created_at DESC LIMIT 50;`
To send a failed email again once the provider works: `UPDATE email_outbox SET status='pending', attempts=0, next_attempt_at=NOW() WHERE id = '…';`
(the next `email-outbox` run sends it). `email-outbox` is also watched by `jobs_late`.

**Since 2026-12-21 (audit NB-351):** the `jobs_failed` alert (SEV3) lists every job, daily ones included, whose
latest run in `job_leases` failed in the last 25 hours. A failed job answers `500 { reason }` with a short code
(never a message); the scheduled-jobs annotation shows it, e.g. `database-backup answered HTTP 500 (reason:
auth_failure)`. To look: `SELECT name, last_status, last_finished_at FROM job_leases WHERE last_status = 'failed';`

The thresholds in `backend/lib/alerts.ts` (error spike, payment success rate, backup age,
Redis; the error spike counts every captured error in the last 60 minutes from
`error_counts_minute`, not distinct fingerprints, audit NB-304, migrate123) are evaluated by the `alert-checks` scheduled job every 15 minutes
(`.github/workflows/scheduled-jobs.yml` → `POST /api/internal/jobs/alert-checks`), not only
when an admin opens the DevOps page (audit NB-055). Each **SEV1** alert, and a backup older
than 50 hours or missing (`backup_stale` / `backup_missing` at SEV2, DECISIONS 2026-12-09
decision 10), is sent to **every admin**: on Telegram when the admin linked a chat and kept
notifications on, otherwise (or when Telegram fails) by email (`notifyAllAdmins`). A warning
`alert: no admin has Telegram linked` is logged when nobody has Telegram. Each page is logged
at `error` level and recorded as an `alert_dispatched` telemetry event. De-duplication: one
`app_settings` row per alert key (`alert_dispatch:<key>`), claimed with a conditional upsert,
so a SEV1 alert is sent at most once per 60 minutes (`ALERT_REPEAT_MINUTES`) and a backup
alert at most once a day (`DAILY_REPEAT_MINUTES`) while it stays active, whether the job or
the DevOps page saw it first. Other SEV2 and all SEV3 alerts show on the DevOps health summary
only. Urgent child-safety reports use the same channels and claim rows
(`alert_dispatch:urgent_report:<type>:<id>`, once per item per 24 hours; no content in the text).

This still depends on GitHub Actions running the schedule and on the backend answering; keep
the external uptime monitor (UptimeRobot, section 2) as the check that does not.

**Checked in Sentry on 2026-12-22 (read-only):** the rule "Send a notification for high priority issues" is on in both
projects and last fired on 9 and 10 December; one uptime monitor checks the backend's `/health` every 5 minutes. There are
no metric alerts, for example on the error rate; the free plan includes 20 metric monitors.

---

## Metrics Endpoint (Admin Only)

```http
GET /metrics
Authorization: Bearer <admin-token>
```

Returns:
```json
{
  "db": {
    "totalCount": 3,
    "idleCount": 2,
    "waitingCount": 0
  },
  "web_vitals": [
    { "metric": "LCP", "route": "/feed", "samples": 120, "p75": 2300 }
  ],
  "requests": {
    "window_minutes": 60, "uptime_seconds": 86400, "requests": 1200,
    "errors_5xx": 2, "too_many_requests": 5, "success_rate": 0.9983,
    "p50_ms": 100, "p95_ms": 500, "p99_ms": 1500
  }
}
```

`requests` (audit NB-191) covers the last hour on this instance, without health checks, and starts again after a restart.
Targets and how to read it: [SLO.md](../infrastructure/SLO.md).

### Core Web Vitals (NB-334)

A sample of real page loads (`NEXT_PUBLIC_WEB_VITALS_SAMPLE_RATE`, default 10% in production) sends LCP, INP, CLS,
FCP and TTFB to `POST /api/vitals` when the page is hidden (`frontend-next/components/WebVitals.tsx`). The backend
writes one log line per metric (`event: "web_vital"`, with `metric`, `value`, `rating`, `route`) and keeps the last 200
values per metric and route in memory (`web_vitals` above: p75 per instance, reset on restart; at most 100 routes per
metric). No personal data: routes are patterns (`/profile/:id`), with no query, user id or IP.

- **Read p75:** `GET /api/metrics` as an admin, or search Render logs for `web_vital` and the route.
- **Targets (p75, Google):** LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1; FCP ≤ 1.8 s and TTFB ≤ 0.8 s are diagnostics.
- **Long-term trends** need the log drain (or a paid tool such as Vercel Speed Insights); see DECISIONS 2026-12-21
  (batch 21).

---

## Alerting Checklist

Set these up before real users arrive:

- [ ] UptimeRobot email alert configured ✅
- [ ] A **second person or address** on both alerts (NB-350, owner step): with one inbox, one missed email means nobody knows.
      UptimeRobot Free also sends to Google Chat, Discord or Pushover. Sentry's free plan has one user and email only,
      so forward its emails to a second address.
- [ ] Sentry alert rule: >10 new errors/hour
- [ ] Telegram bot set up (`TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`) for deploy failure alerts
- [ ] cron-job.org keep-alive job running ✅

---

## Production Readiness Notes

- **No structured log aggregation yet** — logs live in Render's built-in log viewer (7 day retention on free tier). When ready for production, add Render Log Drain → Papertrail or Logtail.
- **No APM yet** — Sentry performance monitoring is configured but not fully instrumented. Add `@sentry/profiling-node` for production APM.
- **Upstash free tier quota** — when Redis stops answering, BullMQ jobs run in-process, the sensitive auth rate limiters fall back to per-instance memory counts (the global limiter already counts in memory), token revocation falls back to Postgres (`auth_security_state`) and the Socket.IO adapter stops sharing rooms across instances. A Redis command that takes longer than 2 s fails rather than waiting (audit NB-083), so a slow Redis shows up as these fallbacks, not as slow requests. Monitor the Upstash dashboard and upgrade if needed.
