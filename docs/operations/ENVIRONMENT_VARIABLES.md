# Nodbusiness — Environment Variables Reference

> **Last updated:** 2026-12-22 (`ALLOW_OLDER_DEPLOY`); 2026-12-22 (`BACKUP_R2_READ_*`); 2026-12-22 (`IMAGE_CHECK`); 2026-12-21 (`NEXT_PUBLIC_WEB_VITALS_SAMPLE_RATE`, `IN_PROCESS_JOBS`, `ALLOW_MIGRATE_WITHOUT_BACKUP`); 2026-12-18 (`API_PROXY_SECRET` required in production; not yet set in Vercel); 2026-12-11
> **The single reference** for every environment variable the backend, the
> frontend and the scripts read, and every GitHub Actions secret the
> workflows use (audit NB-159). Other pages link here instead of copying it.
> Never commit real values: this page documents names and formats only.

`node scripts/check-env-reference.cjs` (also a backend Jest test and a CI
step) fails when code reads a variable that is not in a table here, when a
table lists one no code reads, when a workflow uses a secret missing from the
[GitHub Actions secrets](#github-actions-secrets) table (or the table lists an
unused one), or when an `.env*.example` template or `render.yaml` names a
variable not listed here. Only backticked names in the **first column** of a
table count. When you add or remove a variable, update this page and the
matching template in the same change.

This deployment is the **pre-launch reference on free tiers**; the
production clone copies it. What the clone must change is listed in
[DEPLOYMENT.md § Production clone checklist](DEPLOYMENT.md#production-clone-checklist).

## Where each value is set

| Place | What goes there | How |
|---|---|---|
| Render → `nodbusiness-backend` → Environment | Backend runtime (sections below up to [Frontend](#frontend-vercel)) | `render.yaml` declares the non-secret ones; secrets are typed in the dashboard (`sync: false`). Changes apply on the next deploy; pick **Save and deploy** (restart with new values) or **Save, rebuild, and deploy**. **Save only** applies nothing until the next deploy. |
| Vercel → `nodbusiness` → Settings → Environment Variables | Frontend | `NEXT_PUBLIC_*` values are built into the JavaScript: redeploy after a change. |
| GitHub → Settings → Secrets and variables → Actions | [Workflow secrets](#github-actions-secrets) | Repository secrets, or `production` environment secrets for the deploy jobs. |
| `backend/.env`, `frontend-next/.env.local` | Local development | Copy `backend/.env.example` and `frontend-next/.env.example`. |
| `backend/.env.production.example` | A production-shaped template to fill a secret manager or Render from | Never fill it with real values in the repository. |

---

## Backend (Render)

### Server

| Variable | Value | Required | Notes |
|---|---|---|---|
| `NODE_ENV` | `production` | ✅ Yes | Production mode: strict start-up checks, no console email fallback, no dev OTP logging. Staging uses `production` too. |
| `PORT` | *(do not set on Render)* | ❌ Don't set | Render injects it; the Dockerfile defaults to 10000. Local: `3001`. |
| `LOG_LEVEL` | `info` | No | `trace`, `debug`, `info`, `warn`, `error`. Default `debug` in development, `info` otherwise. |
| `API_URL` | `https://nodbusiness-backend-9psf.onrender.com` | No | The backend's own public URL: Chapa callback URLs and the self-ping. |
| `BACKEND_URL` | same | No | Alias of `API_URL` for the self-ping. Also a GitHub secret. |
| `ADMIN_ONLY_MODE` | `true` / unset | No | `true` = only admins can sign in (maintenance lock). |
| `ENABLE_STARTUP_CACHE_WARM` | `false` | No | `true` warms caches after start (one Redis GET, maybe one SETEX). |
| `GIT_COMMIT` | *(do not set)* | ❌ Don't set | The commit SHA shown as `commit` on `/health`, which the deploy workflow waits for ([CI_CD_PIPELINE.md § deploy-backend](../infrastructure/CI_CD_PIPELINE.md#4-deploy-backend)). `/health` reads the platform-injected Render commit variable first; the Dockerfile copies that same build argument into `GIT_COMMIT` as a fallback. Not a hex SHA → `null`. |

### Database

Which URL goes where (audit NB-016). The runtime and the migration runner need
**different** Supabase connection modes:

| Who | Secret / variable | Use | Why |
|---|---|---|---|
| Render (live app) | `DATABASE_URL` in Render | **Transaction pooler**, port **6543**: `postgresql://postgres.REF:PASS@aws-0-REGION.pooler.supabase.com:6543/postgres?sslmode=require` | Many short connections, IPv4. `db/pool.ts` adds `pgbouncer=true` for pooler hosts. |
| GitHub Actions (migrations, keep-alive, manual migrate) | `DATABASE_URL` GitHub secret | **Session pooler**, port **5432**: `postgresql://postgres.REF:PASS@aws-0-REGION.pooler.supabase.com:5432/postgres?sslmode=require` | `db/migrate-all.js` holds a session-level `pg_advisory_lock`, which a transaction pooler cannot keep. The direct host `db.REF.supabase.co` is IPv6-only and GitHub runners have no IPv6. |
| Backup (`pg_dump`) | `BACKUP_DATABASE_URL` or `DATABASE_URL` | Any of the above | `scripts/backup-database.js` switches a pooler URL to session mode (port 5432) itself. Not the direct host from Render: it is IPv6 only on the free plan. |

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `DATABASE_URL` | see the table above | ✅ Yes | App exits without it. |
| `DATABASE_SCHEMA` | `public` | No | Schema for the Real database. |
| `DATABASE_URL_REQUIRE_TLS` | `true` / `false` | No | Forces TLS on or off; default on in production and for hosted URLs. |
| `DB_SSL_CA_FILE` | `certs/prod-ca-2021.crt` locally; `/app/certs/prod-ca-2021.crt` on Render | Yes for Supabase | Supabase root CA (in the image); verifies certificate and host name. |
| `DB_POOL_MAX` | `5` | No | Max connections per pool. Default 5. |
| `DB_CONNECTION_TIMEOUT_MS` | `15000` | No | Default 15000. |
| `BACKUP_DATABASE_URL` | pooler or direct URL | No | Database to dump, when different from `DATABASE_URL`. |
| `BACKUP_FORCE_IPV4` | `true` | No | Not needed: use a pooler URL, which is IPv4. It does not force IPv4 by itself. |

### Authentication and encryption

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `JWT_SECRET` | 128 hex chars | ✅ Yes | `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`. App exits without it. Rotating it signs everyone out. Purpose-bound keys derived from it also sign local-storage private-file links and derive direct-order links made with an `Idempotency-Key` (decision 2026-12-09, decision 9): after a rotation, a replay of such an order within its 24 hours answers without the link, but links already sent keep working (only their hash is stored). |
| `AGE_REFUSAL_HOLD_SECONDS` | `0` (off) | No | Optional. Seconds a refused (under-18) date of birth keeps the same answer for that hashed email or Google account, so an instant retry with another date does not work. Off by default so a mistyped year can be corrected at once (owner, 9 Dec 2026). `86400` = 24 hours; capped at 30 days. Needs Redis or the `auth_security_state` store the auth limits use. |
| `OTP_SALT` | 64 hex chars | **Yes in production** (32+ chars) | Server refuses to start without it (audit F-017). `render.yaml` generates it. |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | No | Refresh token lifetime (`30d`, `12h`, `45m`, `60s` or seconds). A refresh token never outlives 30 days after sign-in, however often it is refreshed (audit NB-079). Access tokens are always 15 min. |
| `GOOGLE_CLIENT_ID` | `<number>-….apps.googleusercontent.com` | ✅ Yes (production) | Active Web OAuth client; must equal `NEXT_PUBLIC_GOOGLE_CLIENT_ID`. The backend never needs the client secret. |
| `GOOGLE_NONCE_REQUIRED` | `true` (unset) | No | Google sign-in must carry a one-time nonce from `POST /api/auth/google/nonce` (audit NB-330). Set `false` only for a short time while an older frontend that sends no nonce is still deployed; a sent nonce is always checked. |
| `MFA_ENCRYPTION_KEY` | 32+ random chars | No | Encrypts TOTP secrets and hashes recovery codes; falls back to `JWT_SECRET`. Changing it, or changing `JWT_SECRET` while this is unset, makes existing authenticator setups **and recovery codes** unusable and locks those people out. Before rotating `JWT_SECRET`, set this to the old `JWT_SECRET` value ([INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md#sev-1-response-security-breach)). |
| `ADMIN_MFA_REQUIRED` | `true` / `false` | No | Admins need two-factor sign-in for admin routes. Default on in production. |
| `EXTERNAL_API_ENCRYPTION_KEY` | 64 hex chars | No | AES-256-GCM key for external API credentials at rest. |
| `API_PROXY_SECRET` | 32+ chars | **Yes in production** (start-up warning if missing; `render.yaml` lists it with `sync: false`; admins see `client_ip_forwarding` on `/health`, NB-039) | Shared with the frontend: lets the Next.js proxy pass the visitor's IP (`lib/trustedClientIp.ts`). Without it the header is ignored and every visitor counts as Vercel's outbound address, so all of them share one rate-limit bucket (500 API calls per 15 minutes for the whole site, 10 Demo starts). As of 18 Dec 2026 it is **not set in Vercel**: owner to set the same value in both. |
| `JOBS_SECRET` | 32+ chars | Yes for scheduled jobs | Bearer secret for `POST /api/internal/jobs/:name`; same value as the GitHub secret. Unset disables the endpoint. |
| `IN_PROCESS_JOBS` | `on` / `off` | No | Runs `alert-checks` and `auth-state-cleanup` every 15 minutes inside the backend (`lib/inProcessJobs.ts`, NB-069). On in production unless `off`; elsewhere only with `on`. |

### CORS / frontend origins

| Variable | Value | Required | Notes |
|---|---|---|---|
| `FRONTEND_URL` | `https://nodbusiness.vercel.app` | ✅ Yes | **The only origins trusted with credentials** (CORS, Socket.IO, the origin check on `/api/auth/refresh`). Comma-separated; `*` matches inside one host label only. Avoid wildcards on shared hosts like `vercel.app` outside staging. The first plain URL is used in email links. Also a GitHub secret. |

### Email

Provider order (`backend/utils/mailer.ts`):
1. `RESEND_API_KEY` set → Resend; if it fails and all three SMTP variables are set, retry over SMTP.
2. Otherwise all three of `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` → SMTP.
3. SMTP only partly set → error.
4. Nothing set → **only when `NODE_ENV` is not `production`**: printed to the console.
   With `NODE_ENV=production` (production **and staging**) the send fails and
   sign-up returns 503 `OTP_DELIVERY_FAILED`. Staging therefore needs a real
   provider: see [STAGING_PREVIEWS.md](STAGING_PREVIEWS.md#email-on-staging).

Production sends over **SMTP** (`/health` → `services.email: "smtp"`, checked 2026-12-04).

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `RESEND_API_KEY` | `re_...` | One provider required in production | A placeholder makes every send fail. |
| `EMAIL_FROM` | `Nodbusiness <no-reply@your-domain>` | No | Must be allowed by the live provider. |
| `SMTP_HOST` | `smtp.gmail.com` | One provider required in production | |
| `SMTP_PORT` | `587` | No | |
| `SMTP_SECURE` | `false` | No | `true` for port 465. |
| `SMTP_USER` | mailbox address | No | Gmail needs an App Password (2-step verification on). |
| `SMTP_PASS` | App Password | No | |

### Redis

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `REDIS_URL` | `rediss://default:TOKEN@<db>.upstash.io:6379` | No | Without Redis: per-instance rate limits, token revocation in Postgres (`auth_security_state`), BullMQ jobs in-process, no Socket.IO adapter. |
| `RATE_LIMIT_STORE` | `auth` | No | `auth` (default), `all` (also the global `/api` limiter), `memory`. |
| `REDIS_TLS_REJECT_UNAUTHORIZED` | unset | No | Only `false` turns certificate checks off, for a self-signed server you cannot replace. Leave unset. |
| `ENABLE_QUEUE_PRODUCERS` | `false` | No | Turn BullMQ producers on (needs Redis). |
| `ENABLE_QUEUE_WORKERS` | `false` | No | Turn BullMQ workers on; only on a dedicated worker service. |
| `ENABLE_SOCKET_REDIS_ADAPTER` | `false` | No | Socket.IO Redis adapter for several instances. |

### File storage

Production uses **Supabase Storage**. The app exits in production if neither
Supabase nor R2 is configured. Storage files are **not** in Supabase's
database backups; see [BACKUPS.md § Storage files](BACKUPS.md#storage-files).

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `SUPABASE_URL` | `https://REF.supabase.co` | ✅ Yes (cloud storage) | Also a GitHub secret for the storage backup. |
| `SUPABASE_API_URL` | same | No | Alias, checked first. |
| `NEXT_PUBLIC_SUPABASE_URL` | same | No | Accepted by the backend as a further alias. |
| `SUPABASE_STORAGE_KEY` | `sb_secret_...` (or legacy service-role JWT) | ✅ Yes | Server-only Secret API key (Supabase → Settings → API Keys). Never the publishable/anon key. |
| `SUPABASE_BUCKET` | `uploads` | ✅ Yes | Public bucket; created at start-up if missing. |
| `PRIVATE_SUPABASE_BUCKET` | `private-documents` | ✅ Yes, in every environment (identity verification and chat photos) | Private bucket (public access off, different from `SUPABASE_BUCKET`) for ID documents (5-minute signed links) and chat photos (links signed on read: 1 hour for members, 60 seconds in moderator/admin views). Without it, production refuses those uploads with 503 `PRIVATE_STORAGE_UNAVAILABLE` and logs which variable to set. After first setting it run `npm run migrate:verification-docs -- --apply` (audit F-013) and `npm run migrate:chat-photos` (dry run), then `-- --apply` once (NB-077). |
| `RECEIPTS_SUPABASE_BUCKET` | `payment-receipts` | No | Private bucket for direct-payment receipts; also the fallback for `PRIVATE_SUPABASE_BUCKET`. Unset disables receipt uploads. |
| `PRIVATE_UPLOAD_DIR` | `private-uploads` | No | Local development only: private files when no private bucket is set. |
| `VERIFICATION_DOC_RETENTION_DAYS` | `30` | No | Days after approval or rejection before the daily `verification-cleanup` job deletes a request's selfie and ID document (audit NB-472, owner decision 2026-12-18). Whole days, at least 1; anything else means 30. Changing it changes what the Privacy Policy promises: update `docs/legal/PRIVACY_POLICY.md` §9 and the in-app notice too. |
| `UPLOAD_DIR` | `uploads` | No | Local disk fallback. |
| `MAX_FILE_SIZE_MB` | `10` | No | Default 10. |
| `R2_ACCOUNT_ID` | Cloudflare account ID | No | R2 as the uploads store instead of Supabase (not used today). Also the fallback credentials for backups. |
| `R2_ACCESS_KEY_ID` | R2 access key | No | |
| `R2_SECRET_ACCESS_KEY` | R2 secret key | No | |
| `R2_BUCKET_NAME` | `nodbusiness-uploads` | No | Public uploads bucket; backups refuse to use it. |
| `R2_PUBLIC_URL` | `https://pub-xxx.r2.dev` | No | |

### Backups

| Variable | Value | Required | Notes |
|---|---|---|---|
| `BACKUP_R2_BUCKET_NAME` | `nodbusiness-db-backups` | Yes in production | **Separate private** R2 bucket for dumps and the storage copy. Must not be `R2_BUCKET_NAME`. Without it dumps stay on local disk (`not_durable`). Also a GitHub secret. |
| `BACKUP_R2_ACCOUNT_ID` | Cloudflare account ID | No | Defaults to `R2_ACCOUNT_ID`. |
| `BACKUP_R2_ACCESS_KEY_ID` | R2 key | No | A token limited to the backup bucket; defaults to `R2_ACCESS_KEY_ID`. |
| `BACKUP_R2_SECRET_ACCESS_KEY` | R2 secret | No | Defaults to `R2_SECRET_ACCESS_KEY`. |
| `BACKUP_RETENTION_DAYS` | `14` | No | Days of dumps and of soft-deleted storage copies to keep (newest 3 dumps always kept). |
| `BACKUP_SCHEDULE_ENABLED` | `true` | No | Runs the backup schedule outside production. |

### AI

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `AI_PROVIDER` | `gemini` | No | `openai` (default), `gemini`, `anthropic`. |
| `AI_FALLBACK_PROVIDER` | `gemini` | No | Backup provider for busy/unreachable/slow; needs its key. Each switch is reported to Sentry. |
| `AI_REQUEST_TIMEOUT_MS` | `45000` | No | Limit for one answer, retries included. |
| `AI_GENERATE_LIMIT_PER_HOUR` | `30` | No | Per-user hourly description generations. |
| `AI_CHAT_LIMIT_PER_HOUR` | `50` | No | Per-user hourly chat questions. |
| `GEMINI_API_KEY` | `AIza...` | If Gemini | |
| `GEMINI_MODEL` | `gemini-flash-latest` | No | Gemini 3.x asks for the `low` thinking level. |
| `GEMINI_FALLBACK_MODEL` | `gemini-flash-lite-latest` | No | `none` turns it off. |
| `GEMINI_RETRY_DELAY_MS` | `700` | No | Pause before retrying Gemini. |
| `OPENAI_API_KEY` | `sk-...` | If OpenAI | |
| `OPENAI_MODEL` | `gpt-3.5-turbo` | No | |
| `ANTHROPIC_API_KEY` | `sk-ant-...` | If Anthropic | |
| `ANTHROPIC_MODEL` | `claude-haiku-5-5` | No | |
| `CLOUDFLARE_ACCOUNT_ID` | account ID | No | Workers AI for the optional Clef content classifier (fails open). |
| `CLOUDFLARE_AI_TOKEN` | API token | No | |
| `IMAGE_CHECK` | `on` | No | Off when unset. Also sends a small copy of uploaded photos to the same model; a high score makes a report for a person to review (NB-093). Turn on only after the owner decision and the Privacy Policy change. |

### Payments

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `CHAPA_SECRET_KEY` | `CHASECK_test_...` / `CHASECK_live_...` | No | ETB **plan billing** only. `SANDBOX` locally fakes checkout (never in production). |
| `CHAPA_WEBHOOK_SECRET` | dashboard secret hash | With Chapa | HMAC key for `/api/subscriptions/webhook/chapa`; without it every webhook gets 401. |
| `STRIPE_SECRET_KEY` | `sk_test_...` / `sk_live_...` | No | USD **plan billing**. Without a key USD plans show as unavailable. |
| `STRIPE_SUBSCRIPTION_WEBHOOK_SECRET` | `whsec_...` | With Stripe | Endpoint `/api/subscriptions/webhook`. |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` | No | **Retired use:** only the order-checkout webhook, which answers 410 since 2026-10-16. |
| `STRIPE_CURRENCY` | `usd` | No | **Retired use:** retired order checkout and wallet top-up. |
| `STRIPE_ETB_TO_USD_RATE` | `0.008` | No | **Retired use:** same. |
| `STRIPE_TEST_SECRET_KEY` | `sk_test_...` | No | Demo workspace / non-production checkout; fails closed without it. |
| `STRIPE_TEST_WEBHOOK_SECRET` | `whsec_...` | No | |
| `STRIPE_TEST_SUBSCRIPTION_WEBHOOK_SECRET` | `whsec_...` | No | |
| `STRIPE_PRICE_NORMAL_MONTHLY_ETB` | `price_...` | No | Monthly Normal (ETB 100). The six price IDs are checked for currency, amount and interval before checkout; without them USD checkout uses the published price. |
| `STRIPE_PRICE_NORMAL_MONTHLY_USD` | `price_...` | No | Normal (USD 1). |
| `STRIPE_PRICE_PREMIUM_MONTHLY_ETB` | `price_...` | No | Premium (ETB 500). |
| `STRIPE_PRICE_PREMIUM_MONTHLY_USD` | `price_...` | No | Premium (USD 5). |
| `STRIPE_PRICE_PRO_MONTHLY_ETB` | `price_...` | No | Pro (ETB 1,000). |
| `STRIPE_PRICE_PRO_MONTHLY_USD` | `price_...` | No | Pro (USD 10). |

### Notifications

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `VAPID_PUBLIC_KEY` | base64url | No | Web push. Generate once, keep forever. The frontend fetches it from the API. |
| `VAPID_PRIVATE_KEY` | base64url | No | Secret. |
| `VAPID_SUBJECT` | `mailto:support@nodbusiness.app` | No | Contact sent to push services (default shown). |
| `PUSH_EXTRA_HOSTS` | (empty) | No | Extra push service hosts a browser subscription may use, comma-separated exact hosts. Chrome/Edge/Opera (`fcm.googleapis.com`), Firefox (`updates.push.services.mozilla.com`), Safari (`*.push.apple.com`) and Windows (`*.notify.windows.com`) are always allowed (audit NB-529). |
| `TELEGRAM_BOT_TOKEN` | `123456789:ABC...` | No | Per-user Telegram notifications (`routes/telegram.ts`). Also a GitHub secret for alerts. |
| `TELEGRAM_BOT_USERNAME` | `example_bot` | No | The bot's public username (without @), used for the one-time `t.me/<bot>?start=…` link (audit NB-530). Linking is off unless this, the token and the webhook secret are all set. |
| `TELEGRAM_WEBHOOK_SECRET` | 16–256 characters `A-Za-z0-9_-` | No (secret) | Shared secret Telegram sends in `X-Telegram-Bot-Api-Secret-Token`; must equal the `secret_token` given to `setWebhook`. `POST /api/telegram/webhook` answers 401 without it. Generate with `openssl rand -hex 32`. |

### Observability

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `SENTRY_DSN` | `https://xxx@o123.ingest.sentry.io/456` | No | Backend errors. (The frontend reads its own `SENTRY_DSN`; see below.) |

### Feature flags

Every flag in `DEFAULT_FLAGS` (`backend/lib/featureFlags.ts`) can be forced
with `FF_<FLAG_NAME>=true|false`. Priority: env var → admin override `ff:<flag>` in `app_settings` (admin
panel, no redeploy, kept until changed; NB-310) → hardcoded default. The ones operators set:

| Variable | Value | Default | Notes |
|---|---|---|---|
| `FF_CHAPA_PAYMENTS` | `true` / `false` | `false` | `render.yaml` sets `true`. |
| `FF_STRIPE_PAYMENTS` | `true` / `false` | `true` | `render.yaml` sets `true`; safe without keys. |
| `FF_PERSONALIZED_FEED` | `true` / `false` | `false` | |
| `FF_VIDEO_POSTS` | `true` / `false` | `false` | |
| `FF_COMMUNITY_GROUPS` | `true` / `false` | `false` | |
| `FF_LIVE_STREAMING` | `true` / `false` | `false` | |
| `FF_STORIES` | `true` / `false` | `true` | `false`: lists empty, story actions 503, bar hidden; data kept (DECISIONS 2026-11-24). |

### Scheduled work (outside production)

These jobs always run in production; set `true` to run them elsewhere.

| Variable | Where | Notes |
|---|---|---|
| `DIRECT_ORDER_EXPIRY_ENABLED` | `lib/directOrderExpiry.ts` | 7-day direct-order expiry. |
| `BUSINESS_DELETION_JOB_ENABLED` | `lib/businessDeletion.ts` | Deletes businesses whose closing period ended. |
| `BUSINESS_SUBSCRIPTION_SCHEDULE_ENABLED` | `scripts/business-subscription-lifecycle.js` | Draft/grace/expiry processing. |
| `DIGEST_SCHEDULE_ENABLED` | `scripts/showroom-digests.js` | Showroom digests. |

### Demo workspace

Isolated demo environment ([DEMO_WORKSPACE_DEPLOYMENT.md](DEMO_WORKSPACE_DEPLOYMENT.md)).
Every value belongs to a **separate** Supabase project.

| Variable | Value format | Notes |
|---|---|---|
| `DEMO_ENABLED` | `false` | Turns the demo workspace on. |
| `DEMO_SESSION_SECRET` | long random | Different from `JWT_SECRET`. |
| `DEMO_DATABASE_URL` | demo pooler URL | Also a GitHub secret (deploy migrates it). |
| `DEMO_DATABASE_URL_REQUIRE_TLS` | `true` / `false` | As `DATABASE_URL_REQUIRE_TLS`. |
| `DEMO_DB_SCHEMA` | `public` | |
| `DEMO_DB_SSL_CA_FILE` | path to PEM | |
| `DEMO_DB_POOL_MAX` | `5` | Max connections in the demo pool (`db/pool.ts`). |
| `DEMO_SUPABASE_URL` | `https://DEMO_REF.supabase.co` | Must differ from the Real project. |
| `DEMO_SUPABASE_STORAGE_KEY` | `sb_secret_...` | From the demo project. |
| `DEMO_SUPABASE_BUCKET` | `demo-uploads` | Public access **disabled**; checked at start-up. |

---

## Frontend (Vercel)

| Variable | Value | Environment | Required | Notes |
|---|---|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `https://nodbusiness-backend-9psf.onrender.com` | All (Preview → staging, see [STAGING_PREVIEWS.md](STAGING_PREVIEWS.md)) | ✅ Yes | Built into the bundle; redeploy after a change. |
| `NEXT_PUBLIC_APP_URL` | `https://nodbusiness.vercel.app` | Production | ✅ Yes | SEO metadata. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | `<number>-….apps.googleusercontent.com` | All | ✅ Yes | Same client as backend `GOOGLE_CLIENT_ID`. |
| `NEXT_PUBLIC_IMAGE_HOSTS` | `media.example.com` | All | No | Extra https hosts for the image optimizer; `*.r2.dev`, Supabase public objects and the API host are built in (`lib/imageHosts.ts`). |
| `API_PROXY_SECRET` | same as backend | All | **Yes in production** | **Server-only, never `NEXT_PUBLIC_`; mark it Sensitive.** Lets the proxy forward the visitor IP (`lib/clientIpForwarding.ts`); the proxy logs one warning per instance when it is missing. |
| `NEXT_PUBLIC_SENTRY_DSN` | `https://xxx@sentry.io/...` | All | No | Frontend Sentry DSN. Without it nothing is sent and the browser SDK is never downloaded. Embedded at build time. Must be a full DSN (`https://<key>@<host>/<project id>`); a malformed value now turns error tracking off instead of logging "Invalid Sentry Dsn". Surrounding quotes are removed. The DSN is public (it is in every visitor's JavaScript). A Vercel "Sensitive" variable cannot be read back, so check the value by searching the live site's JavaScript for `ingest`; until December 2026 production held the literal text `[SENSITIVE]`. After changing it, start a fresh build: a redeploy that reuses the build cache keeps the old value. |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | `production` | All | No | Defaults to `NODE_ENV`. |
| `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE` | `0.1` | All | No | Needs `SENTRY_ENABLE_TRACING=true` at build. |
| `NEXT_PUBLIC_WEB_VITALS_SAMPLE_RATE` | `0.1` | All | No | Share of page loads (0–1) that send Core Web Vitals to `POST /api/vitals` (NB-334). Default 0.1 in production, 0 elsewhere; invalid values use the default. Embedded at build time. See MONITORING.md. |
| `SENTRY_DSN` | DSN | All | No | Server/edge DSN; falls back to the public one. |
| `SENTRY_ENVIRONMENT` / `SENTRY_TRACES_SAMPLE_RATE` | `production` / `0.1` | All | No | Server-side overrides; environment falls back to `VERCEL_ENV`. |
| `SENTRY_ENABLE_TRACING` | `true` | Build | No | Keeps tracing in the browser bundle (~20 KB gz). |
| `SENTRY_AUTH_TOKEN` | *(secret)* | Build | No | Source-map upload; Vercel only. |
| `SENTRY_ORG` / `SENTRY_PROJECT` | slugs | Build | No | For the source-map upload. |

---

## Scripts, tests and CI only

Read by one-off scripts, seeds and the test suites, **never by the running
server**. Never point them at a hosted database.

| Variable | Read by | Notes |
|---|---|---|
| `ALLOW_DEV_SEED`, `ALLOW_SEED_CLEANUP`, `ALLOW_E2E_SEED` | `db/seed.js`, `db/clean-seed-data.js`, `db/seed-e2e*.js`, `frontend-next/e2e/messaging.spec.ts` | `1` = explicit opt-in for local seed/cleanup scripts. |
| `ALLOW_DEMO_MIGRATIONS`, `ALLOW_DEMO_SEED`, `ALLOW_DEMO_CLEANUP` | demo scripts | Opt-in guards for the demo database. |
| `ADMIN_EMAIL`, `ADMIN_NEW_PASSWORD`, `ALLOW_DEV_ACCOUNT_BOOTSTRAP`, `ALLOW_LOCAL_ADMIN_RESET`, `TEST_ACCOUNT_PASSWORD` | `db/create-admin.js`, `scripts/reset-admin.js`, `db/seed.js` | Local accounts only. |
| `BACKUP_FILE`, `BACKUP_VERIFY_DATABASE_URL` | `scripts/verify-backup.js` | Restore-test input dump and a **localhost** scratch database. |
| `BACKUP_VERIFY_MIN_TABLES`, `BACKUP_VERIFY_MIN_USERS`, `BACKUP_VERIFY_STRICT` | `scripts/verify-backup.js` | Thresholds (defaults 5 and 0); `STRICT=true` fails on any `pg_restore` error. |
| `DOTENV_CONFIG_QUIET` | `db/migrate-all.js` | Silences dotenv. |
| `MIGRATION_LOCK_TIMEOUT` | `db/migrationSafety.cjs` (used by `db/migrate-all.js`) | Lock timeout for each migration connection, e.g. `5s` (default), `500ms`, or `0` to wait without limit. An invalid value means `5s` (audit NB-307). |
| `PER_USER_LIMITS_IN_TESTS` | `backend/lib/perUserLimit.ts`, `test/db/auditMediumBatch13.db.test.js` | `1` keeps the per-person post, comment, reaction and follow limits on under `NODE_ENV=test` (they are off in tests otherwise). Has no effect outside tests. |
| `E2E_TEST_EMAIL`, `E2E_TEST_PASSWORD`, `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`, `E2E_MESSAGING_PASSWORD` | `db/seed-e2e*.js`, Playwright specs | Test accounts; CI generates one-off passwords. |
| `E2E_BACKEND_URL`, `E2E_FRONTEND_URL`, `E2E_SKIP_BACKEND`, `E2E_SKIP_FRONTEND`, `E2E_CHROME_PATH` | `frontend-next/playwright.config.ts`, `e2e/` | Targets and browser for Playwright (local only, `e2e/target-guard.ts`). |
| `E2E_ALLOW_API_MOCKS` | `frontend-next/proxy.ts` | `1` lets E2E tests mock the API with a cookie; never set on Vercel. |
| `SMOKE_ADMIN_TOKEN` | `scripts/smoke-test.js` | Admin token to see admin-only `/health` fields. |
| `PROMO_CHROMIUM` | `frontend-next/scripts/promo/render.mjs` | Chromium binary for promo renders. |
| `PROMO_DEBUG` | `frontend-next/scripts/promo/real/capture-guide.mjs` | Optional local folder; a capture step that fails saves a screenshot there. |

### Set by the platform (do not set)

The code also reads values the platforms inject, kept out of the tables on
purpose (allow-list in `scripts/check-env-reference.cjs`): `RENDER_GIT_COMMIT`
(Render; Sentry release and `commit` on `/health`), `VERCEL_ENV`, `VERCEL_GIT_COMMIT_SHA` and
`NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` (Vercel), `NEXT_RUNTIME` (Next.js) and
`CI` (GitHub Actions).

---

## GitHub Actions secrets

Set at GitHub → `sentflix01/empire-x` → Settings → Secrets and variables →
Actions. Workflows that are missing optional secrets skip that step with a
warning.

One **variable** (same page, Variables tab), normally absent:
`ALLOW_OLDER_DEPLOY`, the full SHA of an older commit that `deploy.yml` may
publish over a newer frontend. Delete it after use
([DEPLOYMENT.md § 5b](DEPLOYMENT.md#5b-frontend--vercel-instant-rollback)).

| Secret | Value | Used by | Notes |
|---|---|---|---|
| `DATABASE_URL` | Supabase **session pooler**, port **5432** (see [Database](#database)) | `deploy.yml` (migrations), `supabase-keepalive.yml`, `db-migrate-to-supabase.yml` | Not the 6543 transaction pooler: migrations hold a session advisory lock (audit NB-016). |
| `DEMO_DATABASE_URL` | demo session pooler URL | `deploy.yml` | Optional; unset skips demo migrations. |
| `RENDER_DEPLOY_HOOK_URL` | `https://api.render.com/deploy/srv-...?key=...` | `deploy.yml` | Render → service → Settings → Deploy Hook. |
| `VERCEL_TOKEN` | Vercel access token | `deploy.yml` | |
| `BACKEND_URL` | Render URL | `deploy.yml`, `scheduled-jobs.yml` | Health check and job calls. |
| `FRONTEND_URL` | Vercel URL | `deploy.yml` | Health check. |
| `JOBS_SECRET` | same as backend | `scheduled-jobs.yml`, `deploy.yml` (backup before migrations, NB-344) | |
| `TELEGRAM_BOT_TOKEN` | bot token | `deploy.yml`, `restore-drill.yml`, `storage-backup.yml` | Optional failure alerts. |
| `TELEGRAM_CHAT_ID` | numeric | same | Optional; GitHub only (the backend stores chat IDs per user). |
| `BACKUP_R2_BUCKET_NAME` | private backup bucket | `restore-drill.yml`, `storage-backup.yml` | |
| `BACKUP_R2_ACCOUNT_ID` | Cloudflare account ID | same | Falls back to `R2_ACCOUNT_ID`. |
| `BACKUP_R2_ACCESS_KEY_ID` | R2 key | same | Falls back to `R2_ACCESS_KEY_ID`. Read-only is enough for the drill; the storage backup needs write. |
| `BACKUP_R2_SECRET_ACCESS_KEY` | R2 secret | same | Falls back to `R2_SECRET_ACCESS_KEY`. |
| `BACKUP_R2_READ_ACCESS_KEY_ID`, `BACKUP_R2_READ_SECRET_ACCESS_KEY` | R2 read-only token | `restore-drill.yml` | Optional, used only when both are set, so the drill cannot delete backups (NB-346). |
| `R2_ACCOUNT_ID` | Cloudflare account ID | same | Fallback only. |
| `R2_ACCESS_KEY_ID` | R2 key | same | Fallback only. |
| `R2_SECRET_ACCESS_KEY` | R2 secret | same | Fallback only. |
| `SUPABASE_URL` | `https://REF.supabase.co` | `storage-backup.yml` | Storage backup source. |
| `SUPABASE_STORAGE_KEY` | `sb_secret_...` | `storage-backup.yml` | Server-only key (same as Render). |
| `SUPABASE_BUCKET` | `uploads` | `storage-backup.yml` | |
| `PRIVATE_SUPABASE_BUCKET` | `private-documents` | `storage-backup.yml` | |
| `RECEIPTS_SUPABASE_BUCKET` | `payment-receipts` | `storage-backup.yml` | Optional. |

## GitHub Actions variables

Same page, **Variables** tab. These are not secret.

| Variable | Value | Used by | Notes |
|---|---|---|---|
| `ALLOW_UNCONFIGURED_SAFETY_JOBS` | `true` or unset | `restore-drill.yml`, `storage-backup.yml`, `scheduled-jobs.yml` | Makes the safety jobs warn instead of fail while their backup secrets are missing (audit NB-301, DECISIONS 2026-12-18, Proposed). |
| `ALLOW_MIGRATE_WITHOUT_BACKUP` | `true` or unset | `deploy.yml` | Emergency only: migrations run even when the pre-migration backup fails (a warning is shown). Leave unset (audit NB-344). |
| `ALLOW_OLDER_DEPLOY` | full commit SHA or unset | `deploy.yml` | Lets that one older commit replace a newer live website on purpose. Leave unset; remove it after use ([DEPLOYMENT.md § 5b](DEPLOYMENT.md#5b-frontend--vercel-instant-rollback)). |

---

## Local development

```bash
cp backend/.env.example backend/.env                 # then fill DATABASE_URL, JWT_SECRET
cp frontend-next/.env.example frontend-next/.env.local
```

Minimum backend values: `NODE_ENV=development`, `PORT=3001`, a local
`DATABASE_URL`, any long `JWT_SECRET`, `FRONTEND_URL=http://localhost:3002`.
With no email provider the OTP is printed to the backend terminal.

## Security notes

- Never put `STRIPE_SECRET_KEY`, `JWT_SECRET`, `SUPABASE_STORAGE_KEY` or `API_PROXY_SECRET` in a `NEXT_PUBLIC_*` variable: those are public.
- `SUPABASE_STORAGE_KEY` bypasses row-level security; server-side only.
- Google OAuth: list each exact frontend origin under Authorized JavaScript origins and `<origin>/auth/google/callback` under Authorized redirect URIs. `401 invalid_client` means the client ID itself is wrong or deleted.
- Rotating `JWT_SECRET` signs every user out.

## Removed: variables no code reads

Nothing reads these; remove them from Render, Vercel and local files if
present: `DB_POOL_MIN`, `GOOGLE_CLIENT_SECRET`, `JWT_EXPIRES_IN`,
`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `STORAGE_SUPABASE_URL`,
`COMMISSION_RATE`, `VAPID_EMAIL` (use `VAPID_SUBJECT`),
`STRIPE_MEWACHO_WEBHOOK_SECRET`, `STRIPE_TEST_MEWACHO_WEBHOOK_SECRET`,
`STRIPE_PRICE_PREMIUM_MONTHLY`, `STRIPE_PRICE_PRO_MONTHLY`,
`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `NEXT_PUBLIC_APP_VERSION`,
`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_FF_CHAPA_PAYMENTS`,
`NEXT_PUBLIC_CHAPA_PUBLIC_KEY`.

Old GitHub secrets from earlier stacks, safe to delete: `COOLIFY_WEBHOOK_URL`,
`COOLIFY_TOKEN`, `SUPABASE_DATABASE_URL` (now `DATABASE_URL`),
`SOURCE_DATABASE_URL`.
