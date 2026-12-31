# Nodbusiness — Runbooks

> Step-by-step response procedures for common incidents.
> The goal is consistent, calm, fast recovery — not heroics.
> When something goes wrong, open this document first.
> **Last updated:** 2026-12-18 (Runbook 9: 429s from the edge challenge or our own limiter); 2026-12-09 (rewritten for the deployed stack)
> **Stack:** Render (backend, Docker) · Vercel (frontend) · Supabase (PostgreSQL + Storage) ·
> Upstash Redis (optional) · UptimeRobot + Sentry + Render/Vercel logs
> (see [DEPLOYMENT.md](DEPLOYMENT.md) and [MONITORING.md](MONITORING.md))

> An earlier version of this file was written for an Oracle Cloud + Coolify +
> Cloudflare Pages + R2 plan that was never deployed. Those steps were removed.

In the commands below, `$API_URL` is the production backend URL on Render
(Render → backend service → URL; also in [DEPLOYMENT.md](DEPLOYMENT.md#8-health-check)).
There is no `api.nodbusiness.app` host.

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| P0/P1/P2/P3 | Priority 0/1/2/3 — incident severity levels |
| API | Application Programming Interface |
| DB | Database |
| OOM | Out of Memory |
| RCA | Root Cause Analysis |
| PITR | Point-In-Time Recovery |
| DNS | Domain Name System |
| SSL | Secure Sockets Layer |
| TLS | Transport Layer Security |
| CDN | Content Delivery Network |
| CPU | Central Processing Unit |
| RAM | Random Access Memory |

---

## Incident Severity Levels

> **Canonical matrix: [`operations/SEVERITY_LEVELS.md`](SEVERITY_LEVELS.md).** Summary:
> SEV-1 platform down / money or data at risk (immediate) · SEV-2 core feature degraded
> (<15 min) · SEV-3 limited impact (<4 business hours) · SEV-4 cosmetic (backlog).

---

## Runbook 1: Backend is Down

**Symptoms:** API returns 502/503 or times out, `/health` fails, UptimeRobot alert, frontend shows network errors

**Step 1 — Verify the problem**
```bash
curl -sS "$API_URL/health"
# Expected: {"status":"ok", ... "services":{"database":"connected", ...}}
```
A first request after idle can take ~30–60 s on the Render free plan (cold start).
If it then answers, check that the cron-job.org keep-alive is still running (MONITORING.md §1).

**Step 2 — Check Render**
- Render → backend service → **Events / Deploys**: is the latest deploy live or failed?
- Render → **Logs**: look for crash errors, `Missing required env vars`, or out-of-memory
- https://status.render.com for a provider incident

**Step 3 — Common causes and fixes**

| Cause | How to identify | Fix |
|---|---|---|
| Bad deploy | Logs show `SyntaxError`, `Cannot find module`, or the deploy failed | Roll back (Step 4) |
| Database connection refused | Logs show `ECONNREFUSED` or connection errors; `/health` database not `connected` | Runbook 2 |
| Out of memory | Logs show `JavaScript heap out of memory` or Render restarts the instance | Roll back if new; otherwise investigate the leak; consider a larger Render instance |
| Environment variable missing | Logs show `Missing required env vars` | Render → Environment → add it → **Save and deploy** |
| Render incident | status.render.com shows an incident | Wait; post a status update (Step 5) |

**Step 4 — Roll back**
Follow [DEPLOYMENT.md § 5 Rollback](DEPLOYMENT.md#5-rollback): Render → **Rollback**
to the last good deploy (~60 s, free plan keeps the two previous deploys), then a revert
PR with an expedited review. Never push to `main` directly.
The deploy workflow only sends a Telegram alert when the post-deploy health check fails
(`.github/workflows/deploy.yml`); it does **not** roll back automatically.

**Step 5 — Notify users if SEV-1 (> 5 min outage)**
- Post a status update in the Telegram channel

**Step 6 — Post-incident**
- Write an incident report (template at the end of this file)
- Add a TECHNICAL_DEBT.md item if a code change is needed

---

## Runbook 2: Database (Supabase) is Down

**Symptoms:** Most API calls return 500; logs show database connection errors; `/health` database not `connected`

**Step 1 — Check Supabase status**
- https://status.supabase.com — if there is an incident, monitor it

**Step 2 — Check whether the free project paused**
- Supabase dashboard → project. If it shows "Paused", click **Restore/Resume**
- **Prevention:** `.github/workflows/supabase-keepalive.yml` pings the project on a schedule

**Step 3 — Verify the connection string**
- Render → Environment → `DATABASE_URL`: the Supavisor pooler URL (port 6543) with `?sslmode=require`
- Test from a trusted machine: `psql "$DATABASE_URL" -c "SELECT 1"`

**Step 4 — Check connection count**
- Supabase → Database → connections; the pooler should absorb spikes

**Step 5 — Restore (data loss or corruption)**
- Follow [BACKUPS.md](BACKUPS.md): the daily `pg_dump` in the private R2 backup bucket,
  or Supabase-managed backups where the plan includes them. Restore into a new
  project first, verify, then switch `DATABASE_URL`.

---

## Runbook 3: Subscription Payments are Failing

Customer orders do **not** go through a payment provider (buyers pay sellers directly,
`/api/direct-orders`). Only business **subscription** payments use Chapa (ETB) or Stripe (USD).
See [PAYMENT_INTEGRATION.md](../backend/PAYMENT_INTEGRATION.md).

**Symptoms:** Owners report plan payments failing or a paid plan not activating

**Step 1 — Identify the provider**
- ETB → Chapa dashboard; USD → Stripe dashboard → Payments / Webhooks

**Step 2 — Verify environment variables (Render → Environment)**
```text
CHAPA_SECRET_KEY, CHAPA_WEBHOOK_SECRET   — Chapa counts as unconfigured without the webhook secret
STRIPE_SECRET_KEY, STRIPE_SUBSCRIPTION_WEBHOOK_SECRET, plan price IDs
```

**Step 3 — Check the webhooks**
- Chapa dashboard webhook → `$API_URL/api/subscriptions/webhook/chapa`
- Stripe webhook endpoint → `$API_URL/api/subscriptions/webhook`
- Check Render logs for incoming webhook requests and signature errors

**Step 4 — Check the records**
- Supabase SQL editor: recent rows in the subscription payment tables and `business_subscriptions`
- Owners can see payment status in Billing history (`GET /api/subscriptions/payments`)

**Step 5 — Disable Stripe subscription checkout temporarily**
- Render → backend service → **Environment** → set `FF_STRIPE_PAYMENTS=false` → save and deploy.
  The backend reads the value at start-up of the new instance, so the switch takes effect once
  that deploy is live (a few minutes), not instantly. Same for Chapa with `FF_CHAPA_PAYMENTS=false`.
- Do **not** rely on Redis (`ff:stripe_payments`) or the admin flag panel: `render.yaml` pins `FF_STRIPE_PAYMENTS` and `FF_CHAPA_PAYMENTS` to `"true"`, and an env var beats Redis and the admin flag panel (`backend/lib/featureFlags.ts`: env var first). While those env vars are set, `ff:<name>` in Redis and the admin panel **do nothing** for these two flags (audit NB-015).
- To re-enable, set the value back to `true` and deploy again. A Render Blueprint sync re-applies
  `render.yaml` (`"true"`), so a longer outage needs the change in `render.yaml` too.

---

## Runbook 4: High Error Rate (Sentry Alert)

**Symptoms:** Sentry alert fires; many errors of the same type in a short window

**Step 1 — Open Sentry** → Nodbusiness project → Issues; sort by First Seen or Events

**Step 2 — Identify the error** → stack trace, endpoint, release

**Step 3 — Common errors and fixes**

| Error | Cause | Fix |
|---|---|---|
| `Cannot read properties of null` | A query result was not checked | Add a null guard and return 404 |
| `Invalid table name` | `utils/crud.ts` rejected a table | Add the table to `ALLOWED_TABLES` if intended |
| `JWT expired` | Old access token | Expected; the client refreshes. Check the refresh flow works |
| `ECONNREFUSED` | Database or Redis unreachable | Runbook 2 or Runbook 6 |
| Webhook signature invalid | Wrong `STRIPE_SUBSCRIPTION_WEBHOOK_SECRET` or `CHAPA_WEBHOOK_SECRET` | Fix the env var in Render |

**Step 4 — Ship a fix**
```text
Fix → PR → CI → merge to main → deploy workflow → verify in Sentry
```
If the error started with a deploy, roll back first (Runbook 1, Step 4).

---

## Runbook 5: Frontend is Down (Vercel)

**Symptoms:** Blank page, 404/500 on every route, or a failed build

**Step 1 — Check Vercel** → project → **Deployments**: is the production deployment "Ready"? Open the build log of a failed one. Also https://www.vercel-status.com

**Step 2 — Common build failures**

| Error | Fix |
|---|---|
| `Module not found` | Dependency missing from `frontend-next/package.json`; run `npm ci && npm run build` locally |
| TypeScript error | Fix and push |
| Missing `NEXT_PUBLIC_*` variable | Vercel → Settings → Environment Variables, then **redeploy** (they are baked in at build time) |
| API calls fail with CORS | `NEXT_PUBLIC_API_BASE_URL` wrong, or the backend `FRONTEND_URL` list lacks the domain |

**Step 3 — Roll back**
```text
Vercel → Deployments → last good deployment → three-dot menu → Promote to Production (~10 s)
```

**Step 4 — Verify**
```bash
curl -I https://<production-domain>
# Expected: 200 or 307
```

---

## Runbook 6: Redis (Upstash) is Down / Limit Hit

Redis is optional. **Symptoms:** `/health` redis not `connected`; feature-flag changes made in Redis not taking effect

**Step 1 — Check Upstash** → database active? Monthly command limit reached?

**Step 2 — Impact** (the app falls back to a no-op client, `backend/lib/redis.ts`)
- Feature flags fall back to `FF_*` env vars and code defaults
- Queue producers are off by default; jobs run in-process
- Rate limiting is always in-memory per instance (`backend/index.ts`), so it is unaffected
- Token revocation falls back to Postgres

**Conclusion:** Redis down is SEV-3 — degraded, not broken.

**Step 3 — Limit hit:** the code switches to the no-op client and retries later; upgrade the plan or wait for the reset

**Step 4 — Connection error:** `REDIS_URL` must start with `rediss://`; check the Upstash database is active; redeploy on Render

---

## Runbook 7: File Uploads Not Working

**Symptoms:** Images do not upload; products or profiles show broken images; `/health` storage is `local` (admin token needed to see it)

**Step 1 — Check storage configuration (Render → Environment)**
```text
SUPABASE_URL (or SUPABASE_API_URL), SUPABASE_STORAGE_KEY, SUPABASE_BUCKET   — primary
R2_* variables                                                              — fallback only
```
`backend/middleware/upload.ts` uses Supabase Storage first, then R2, then local disk
(local disk is not durable on Render).

**Step 2 — Check Supabase** → Storage → the bucket exists and the policy allows uploads with the service key

**Step 3 — Test**
```bash
curl -X POST "$API_URL/api/upload" -H "Authorization: Bearer <token>" -F "file=@test.jpg"
# A returned /uploads/ path means no cloud storage is configured
```

---

## Runbook 8: Emails Not Sending

**Symptoms:** Users do not receive sign-up codes or password-reset links; sign-up returns 503 `OTP_DELIVERY_FAILED`

**Step 1 — Which provider is active?** `/health` with an admin access token → `services.email`: `gmail` when all `GMAIL_*` variables are set, else `resend` when `RESEND_API_KEY` is set, `smtp` when all SMTP variables are set, `misconfigured` when only some are, `console` when none (no email is sent)

**Step 2 — Check Render logs** for `OTP email delivery failed`, `Email provider failed`, `Gmail error`, `Resend error`, SMTP errors

**`Connection timeout` on SMTP?** Render's free plan blocks ports 25, 465 and 587; no SMTP setting can fix that. Use the
Gmail API ([setup](ENVIRONMENT_VARIABLES.md#gmail-over-https); TD-031 in [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md)). The daily `showroom-digests` job answering
`digests_not_sent` is the same problem.

**Step 3 — Gmail API**

| Log text | Do this |
|---|---|
| `Gmail permission has ended` | The account's password changed, access was removed, or the Google app is in "Testing". Repeat steps 6 to 9 of the [setup](ENVIRONMENT_VARIABLES.md#gmail-over-https) |
| `Gmail sign-in failed: invalid_client` | `GMAIL_CLIENT_ID` or `GMAIL_CLIENT_SECRET` is wrong |
| `Gmail error: Gmail API has not been used…` | Enable the Gmail API in that Google project |
| `Gmail error` about a limit | About 500 emails a day; sending starts again within 24 hours |

**Step 3b — SMTP (Gmail)**: `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` (an app password) all set; Gmail daily sending limits not exceeded

**Step 4 — Resend (if used)**: the key is valid; https://resend.com/emails shows recent sends; plan limits not exceeded.
If a provider fails, the mailer tries the next one that is fully set up (`backend/utils/mailer.ts`).

**Step 5 — Test** by registering a test account and watching the Render logs

---

## Runbook 9: API calls fail with 429 "Just a moment..." (edge challenge) or our own 429

**Symptom**: the app shows "The service is busy right now. Please try again in a moment." or, before 18 Dec 2026, an HTML page as an error. The browser console lists many `429 (Too Many Requests)` calls.

**Step 1 — Which 429 is it?** Run `curl -s -D - -o /dev/null https://nodbusiness-backend-9psf.onrender.com/livez`.
- `cf-mitigated: challenge` with an HTML "Just a moment..." body: **Cloudflare at Render's edge** is challenging requests. Our code is not involved; scripts cannot pass a challenge. It came and went every few minutes on 18 Dec 2026 and hit even `/health`.
- JSON `{"error":"Too many requests, try again later"}` with `ratelimit-*` headers: **our own limiter** (`backend/index.ts`, 500 calls per 15 minutes per address; stricter on sign-in, Demo and similar routes).

**Step 2 — Edge challenge:** check https://status.render.com. If there is no incident and it keeps happening, open a Render support ticket from the dashboard with the service name, a few `cf-ray` values from the responses and the times (UTC). The app already copes: GET requests are retried once after 1.5–3 seconds, people see the busy message instead of HTML, and error reports pause for 30 seconds (`frontend-next/lib/api/client.ts`, `components/GlobalErrorReporter.tsx`).

**Step 3 — Our own limiter:** check that `API_PROXY_SECRET` is set to the same 32+ character value in Render and in Vercel (Production and Preview). Without it every visitor counts as Vercel's address and they share one bucket; the backend warns at start-up and the Vercel proxy logs `[api-proxy] API_PROXY_SECRET is not set`. After setting it, redeploy both.

---

## Post-Incident Template

After every SEV-1 or SEV-2, write a brief report:

```markdown
## Incident Report — [Date]

**Severity:** SEV-1 / SEV-2 / SEV-3
**Duration:** X minutes
**Users affected:** estimated N users

**Timeline:**
- HH:MM — Issue first noticed (UptimeRobot alert, Sentry alert or user report)
- HH:MM — Investigation started
- HH:MM — Root cause identified
- HH:MM — Fix deployed (Render/Vercel rollback / code fix / env var change)
- HH:MM — Confirmed resolved

**Root cause:**
[What went wrong?]

**Fix:**
[What was changed? Render/Vercel rollback? Code fix? Env var change?]

**Prevention:**
[What will we do to prevent this happening again?]
- [ ] Action item 1
- [ ] Action item 2
```
