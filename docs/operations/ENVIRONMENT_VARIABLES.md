# Nodbusiness — Environment Variables Reference

> **Last updated:** 2026-12-05
> All variables listed here are set in **Render** (backend) or **Vercel** (frontend).
> Never commit real secret values to git. This file documents keys and formats only.

---

## Backend Environment Variables (Render)

Set at: Render → nodbusiness-backend → Environment

### Server

| Variable | Value | Required | Notes |
|---|---|---|---|
| `NODE_ENV` | `production` | ✅ Yes | Enables production mode, strict checks |
| `PORT` | *(not set — Render assigns dynamically)* | ❌ Don't set | Render injects PORT automatically. Do NOT set manually. |
| `LOG_LEVEL` | `info` | No | Options: `trace`, `debug`, `info`, `warn`, `error` |

### Database

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `DATABASE_URL` | `postgresql://postgres.REF:PASS@aws-0-eu-west-1.pooler.supabase.com:6543/postgres?sslmode=require` | ✅ Yes | Supabase **pooler** URL (port 6543, transaction mode). App will not start without this. |
| `BACKUP_DATABASE_URL` | Same pooler URL | No | Used by backup script for `pg_dump`. Script converts pooler → direct automatically. |
| `DB_POOL_MAX` | `5` | No | Max DB connections in pool. Default 5. |
| `DB_CONNECTION_TIMEOUT_MS` | `15000` | No | Connection timeout in ms. Default 15000. |
| `DB_SSL_CA_FILE` | `certs/prod-ca-2021.crt` locally; `/app/certs/prod-ca-2021.crt` on Render | Yes for Supabase | Supabase root CA is included in the backend image and used to verify the database certificate and hostname. |
| `BACKUP_FORCE_IPV4` | `true` | No | Forces IPv4 for backup connections. Required on Render free tier. |

### Authentication

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `JWT_SECRET` | 128-char hex string | ✅ Yes | Generate: `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`. App exits if missing. |
| `OTP_SALT` | 64-char hex string | **Yes in production** (32+ characters; the server refuses to start without it, audit F-017) | Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Prevents rainbow-table attacks on OTP hashes. |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | No | Refresh token lifetime (default `7d`, `backend/routes/auth.ts`). Access token is always 15 min (hardcoded). `JWT_EXPIRES_IN` is **not read** by the code. |

### Google OAuth

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `GOOGLE_CLIENT_ID` | `<project-number>-...apps.googleusercontent.com` | ✅ Yes (production) | Must be the active Web application OAuth client ID and exactly match `NEXT_PUBLIC_GOOGLE_CLIENT_ID`. |

### CORS / Frontend

| Variable | Value | Required | Notes |
|---|---|---|---|
| `FRONTEND_URL` | `https://nodbusiness.vercel.app` | ✅ Yes | **The only origins trusted with credentials** (CORS, Socket.IO, and the origin check on `/api/auth/refresh`); there is no built-in fallback. Separate multiple URLs with commas. A `*` matches inside one host label only (`https://nodbusiness-*.vercel.app`); avoid wildcards on shared hosts such as `vercel.app`, where anyone can create a matching project. The first plain URL is used for links in emails. |
| `API_URL` | `https://nodbusiness-backend-9psf.onrender.com` | No | Used as self-reference in Chapa callback URLs and self-ping. |
| `BACKEND_URL` | `https://nodbusiness-backend-9psf.onrender.com` | No | Alias for API_URL. Used in health check self-ping. |

### Email

Provider order (`backend/utils/mailer.ts`, one rule for every email):
1. `RESEND_API_KEY` set → send with Resend; if Resend fails and all three
   `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` are set, retry over SMTP.
2. Otherwise, all three SMTP variables set → send over SMTP.
3. SMTP only partly set → error.
4. Nothing set → **development only**: the message is printed to the console.
   In production the send fails, and sign-up returns 503 `OTP_DELIVERY_FAILED`.

Production currently sends over **SMTP** (`/health` reports `services.email: "smtp"`,
checked 2026-12-04). Check `/health` rather than this page for the live value.

#### Resend

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `RESEND_API_KEY` | `re_...` | No* | *One of Resend or SMTP is required in production. A placeholder value makes every send fail. |
| `EMAIL_FROM` | `Nodbusiness <no-reply@your-domain>` | No | Sender address; must be allowed by the live provider (SMTP account or a Resend-verified domain). |

#### SMTP (live provider in production)

| Variable | Value | Required | Notes |
|---|---|---|---|
| `SMTP_HOST` | `smtp.gmail.com` | No* | Used when `RESEND_API_KEY` is not set, and as the fallback when Resend fails. |
| `SMTP_PORT` | `587` | No | |
| `SMTP_SECURE` | `false` | No | `true` for port 465 |
| `SMTP_USER` | Gmail address | No | Gmail App Password required (not regular password) |
| `SMTP_PASS` | Gmail App Password | No | |

### Redis

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `REDIS_URL` | `rediss://default:TOKEN@<your-db>.upstash.io:6379` | No* | *Optional. Without Redis the app still works: rate limiters count in memory per instance; token revocation falls back to Postgres (`auth_security_state`, migrate60); BullMQ jobs run synchronously in-process; Socket.IO has no cross-instance adapter; feature-flag overrides and the user cache are per instance. |
| `RATE_LIMIT_STORE` | `auth` | No | Which rate limiters share counts through Redis across instances: `auth` (default: sign-in, sign-up, password, MFA, coupon limiters), `all` (also the global `/api` limiter; one Redis command per API request), `memory` (none). Without Redis every limiter counts per instance. |
| `REDIS_TLS_REJECT_UNAUTHORIZED` | `false` (or unset) | No | For `rediss://` URLs, the main Redis client and the Socket.IO adapter verify the server certificate unless this is exactly `false` (`redisTlsOptions` in `lib/redis.ts`). Leave it unset in production: Upstash has valid certificates. Set `false` only for a server with a self-signed certificate you cannot replace. |

### File Storage

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `SUPABASE_URL` | `https://your-project-ref.supabase.co` | ✅ Yes* | *Required for cloud storage. App **exits with process.exit(1)** in production if neither Supabase nor R2 is configured. |
| `SUPABASE_API_URL` | Same as `SUPABASE_URL` | No | Alias. |
| `SUPABASE_STORAGE_KEY` | `sb_secret_...` (recommended) or legacy `eyJ...` service_role JWT | ✅ Yes* | Use a server-only Secret API key from Supabase → Settings → API Keys. The backend supports the new `sb_secret_...` format and legacy service_role JWT during migration. Never use the publishable/anon key here. |
| `SUPABASE_BUCKET` | `uploads` | ✅ Yes* | Storage bucket name. Auto-created at startup if missing. |
| `DEMO_SUPABASE_URL` | `https://<demo-project-ref>.supabase.co` | Required when Demo is enabled | Supabase project URL for the separate Demo Storage project. Must differ from the Real project's URL. |
| `DEMO_SUPABASE_STORAGE_KEY` | `sb_secret_...` | Required when Demo is enabled | Server-only Secret API key from the Demo Supabase project. Never use a publishable/anon key or the Real project's key. |
| `DEMO_SUPABASE_BUCKET` | `demo-uploads` | Required when Demo is enabled | Bucket in the Demo Storage project with **public access disabled**. The backend checks project separation and verifies that the bucket is private. Demo assets use temporary signed URLs. |
| `PRIVATE_SUPABASE_BUCKET` | `private-documents` | ✅ Yes, for identity verification in production | Bucket with **public access disabled**, different from `SUPABASE_BUCKET`, for identity-verification selfies and IDs. Falls back to `RECEIPTS_SUPABASE_BUCKET`. Files are only viewable through 5-minute signed links issued to the owner or an admin. Without it, production refuses verification uploads (503). After setting it, run `npm run migrate:verification-docs -- --apply` once in `backend/` (audit F-013). |
| `PRIVATE_UPLOAD_DIR` | `private-uploads` | No | Local development only: folder for private documents when no private bucket is set. Kept outside the public `UPLOAD_DIR`. |
| `UPLOAD_DIR` | `uploads` | No | Local disk fallback directory. Default `uploads`. |
| `MAX_FILE_SIZE_MB` | `10` | No | Max upload size in MB. Default 10. |

**Cloudflare R2 (alternative to Supabase Storage — not currently configured):**

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `R2_ACCOUNT_ID` | Cloudflare account ID | No | Only needed if using R2 instead of Supabase Storage |
| `R2_ACCESS_KEY_ID` | R2 access key | No | |
| `R2_SECRET_ACCESS_KEY` | R2 secret key | No | |
| `R2_BUCKET_NAME` | `nodbusiness-uploads` | No | |
| `R2_PUBLIC_URL` | `https://pub-xxx.r2.dev` | No | |

### AI

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `AI_PROVIDER` | `gemini` | No | Options: `openai`, `gemini`, `anthropic`. Default `openai`. |
| `GEMINI_API_KEY` | `AIza...` | No* | Required if `AI_PROVIDER=gemini`. |
| `GEMINI_MODEL` | `gemini-flash-latest` | No | Default `gemini-flash-latest` (the `gemini-1.5-*` models are shut down). Gemini 3.x requests ask for the `low` thinking level with 1,024 tokens of headroom, because thinking counts toward the output limit; 1.x/2.x models are sent unchanged. |
| `GEMINI_FALLBACK_MODEL` | `gemini-flash-lite-latest` | No | Used when the main model is busy (Google answers 429/5xx "high demand"): one retry, then this model. Default `gemini-flash-lite-latest`; `none` turns it off. |
| `AI_REQUEST_TIMEOUT_MS` | `45000` | No | Time limit for one assistant answer, retries and fallback included. Default 45 s; after it the user sees an error instead of waiting. |
| `OPENAI_API_KEY` | `sk-...` | No | Required if `AI_PROVIDER=openai`. |
| `OPENAI_MODEL` | `gpt-3.5-turbo` | No | |
| `ANTHROPIC_API_KEY` | `sk-ant-...` | No | Required if `AI_PROVIDER=anthropic`. |
| `ANTHROPIC_MODEL` | `claude-haiku-5-5` | No | Default `claude-haiku-5-5`. |
| `AI_FALLBACK_PROVIDER` | `gemini` | No | Backup provider (`openai`, `gemini` or `anthropic`, different from `AI_PROVIDER`, with its key set). Used only when the main provider is busy, unreachable or too slow; bad keys and bad requests still fail. Each switch is reported to Sentry (`action: fallback`). |

### Payments

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `CHAPA_SECRET_KEY` | `CHASECK_test_...` or `CHASECK_live_...` | No | ETB **plan billing** only (`/api/subscriptions/checkout`). Customer orders are paid directly to sellers. Flag `FF_CHAPA_PAYMENTS=true`. |
| `STRIPE_SECRET_KEY` | `sk_test_...` or `sk_live_...` | No | USD **plan billing** only (`/api/subscriptions/create`). `render.yaml` sets `FF_STRIPE_PAYMENTS=true`; without a key USD plans show as unavailable. |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` | No | **Retired use:** read only by the order-checkout webhook in `routes/orders.ts`; order checkout returns 410 since 2026-10-16. Not needed for plan billing. |
| `STRIPE_SUBSCRIPTION_WEBHOOK_SECRET` | `whsec_...` | No | Separate signing secret for subscription lifecycle events. |
| `STRIPE_CURRENCY` | `usd` | No | **Retired use:** read only by the retired order-checkout and wallet top-up code (`routes/orders.ts`, `routes/wallet.ts`). |
| `STRIPE_ETB_TO_USD_RATE` | `0.008` | No | **Retired use:** same retired code paths as `STRIPE_CURRENCY`. |
| `STRIPE_PRICE_NORMAL_MONTHLY_ETB` | `price_...` | No | Monthly recurring Price for Normal (ETB 100). |
| `STRIPE_PRICE_NORMAL_MONTHLY_USD` | `price_...` | No | Monthly recurring Price for Normal (USD $1). |
| `STRIPE_PRICE_PREMIUM_MONTHLY_ETB` | `price_...` | No | Monthly recurring Price for Premium (ETB 500). |
| `STRIPE_PRICE_PREMIUM_MONTHLY_USD` | `price_...` | No | Monthly recurring Price for Premium (USD $5). |
| `STRIPE_PRICE_PRO_MONTHLY_ETB` | `price_...` | No | Monthly recurring Price for Pro (ETB 1,000). |
| `STRIPE_PRICE_PRO_MONTHLY_USD` | `price_...` | No | Monthly recurring Price for Pro (USD $10). |

Subscription billing uses the six currency-specific Price IDs above; it does
not convert between currencies or fall back to the legacy unscoped subscription
Price ID variables. The backend verifies each Stripe Price's currency, amount,
and monthly interval before checkout.

### Web Push Notifications

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `VAPID_PUBLIC_KEY` | `BKe52mPRC_...` (base64url, no `=`) | No | VAPID public key for web push. Generate once and keep forever. |
| `VAPID_PRIVATE_KEY` | `F7tNIcaoas...` | No | Keep secret. Never expose to frontend. |
| `VAPID_SUBJECT` | `mailto:support@nodbusiness.app | No | Contact for push services (`routes/push.ts`). Default `mailto:support@nodbusiness.app. The frontend gets the public key from the backend, so no `NEXT_PUBLIC_` VAPID variable is needed. |

### Observability

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `SENTRY_DSN` | `https://xxx@o123.ingest.sentry.io/456` | No | Sentry error tracking DSN. |

### Feature Flags

| Variable | Value | Default | Notes |
|---|---|---|---|
| `FF_CHAPA_PAYMENTS` | `true` / `false` | `false` | Enable Chapa Ethiopian payments |
| `FF_STRIPE_PAYMENTS` | `true` / `false` | `true` | Enable Stripe payments — **set to `false` until keys are added** |
| `FF_PERSONALIZED_FEED` | `true` / `false` | `false` | Ranked feed algorithm |
| `FF_VIDEO_POSTS` | `true` / `false` | `false` | Allow video uploads |
| `FF_COMMUNITY_GROUPS` | `true` / `false` | `false` | Community groups feature |
| `FF_LIVE_STREAMING` | `true` / `false` | `false` | Live streaming |
| `FF_STORIES` | `true` / `false` | `true` | Stories (24-hour posts). `false`: lists come back empty, story actions answer 503, the stories bar hides; stored stories are kept. Switchable pending a patent check (DECISIONS 2026-11-24) |

### Encryption

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `MFA_ENCRYPTION_KEY` | 32+ random characters | No | Key source for encrypting two-factor (TOTP) secrets and hashing recovery codes (audit F-017). Falls back to `JWT_SECRET`. Changing it (or `JWT_SECRET` when unset) makes existing authenticator setups unreadable; people then sign in with a recovery code and set up again. |
| `ADMIN_MFA_REQUIRED` | `true` / `false` | No | Admins must use two-factor sign-in before admin routes work. Default: on in production, off elsewhere. |
| `EXTERNAL_API_ENCRYPTION_KEY` | 64 hex chars (32 bytes) | No | AES-256-GCM key for encrypting external API credentials at rest. Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

### Backup

| Variable | Value | Required | Notes |
|---|---|---|---|
| `BACKUP_RETENTION_DAYS` | `14` | No | How many daily backups to keep. Default 14. |
| `BACKUP_SCHEDULE_ENABLED` | `true` | No | Force-enable backup schedule outside production. |
| `BACKUP_R2_BUCKET_NAME` | `nodbusiness-db-backups` | Yes in production | A **separate private** R2 bucket for database dumps. Must not be `R2_BUCKET_NAME` (the public uploads bucket); the backup refuses it. Without it, dumps stay on local disk and are recorded as `not_durable`. |
| `BACKUP_R2_ACCESS_KEY_ID` | R2 access key | No | Token limited to the backup bucket. Defaults to `R2_ACCESS_KEY_ID`. |
| `BACKUP_R2_SECRET_ACCESS_KEY` | R2 secret key | No | Defaults to `R2_SECRET_ACCESS_KEY`. |
| `BACKUP_R2_ACCOUNT_ID` | Cloudflare account ID | No | Defaults to `R2_ACCOUNT_ID`. |

### Telegram (Optional)

| Variable | Value format | Required | Notes |
|---|---|---|---|
| `TELEGRAM_BOT_TOKEN` | `123456789:ABC...` | No | Backend: Telegram bot for per-user notifications (`routes/telegram.ts`; chat IDs are stored per user in `users.telegram_chat_id`). Also a **GitHub secret** for deploy-failure alerts in `deploy.yml`. |
| `TELEGRAM_CHAT_ID` | Numeric ID | No | **GitHub secret only** (deploy-failure alerts in `deploy.yml`); the backend does not read it. |

---

### Other backend variables

Read by the code (checked 2026-12-05) and not covered above. Values marked
"script" are only read by one-off scripts, never by the running server.

| Variable | Where | Notes |
|---|---|---|
| `JOBS_SECRET` | `routes/internalJobs.ts` | Bearer secret for `POST /api/internal/jobs/:name`, called by `.github/workflows/scheduled-jobs.yml` (same value as the GitHub secret). 32+ chars; unset disables the endpoint. |
| `CHAPA_WEBHOOK_SECRET` | `lib/chapaClient.ts` | HMAC key for the Chapa subscription webhook; without it every webhook is rejected (401). |
| `STRIPE_TEST_SECRET_KEY`, `STRIPE_TEST_WEBHOOK_SECRET`, `STRIPE_TEST_SUBSCRIPTION_WEBHOOK_SECRET` | `lib/stripeClient.ts`, `routes/orders.ts`, `routes/subscriptions.ts` | Test-mode Stripe credentials used outside production. |
| `API_PROXY_SECRET` | `lib/trustedClientIp.ts` | Shared secret that lets the Next.js proxy pass the real client IP; without it the header is ignored. |
| `ADMIN_ONLY_MODE` | `routes/auth.ts` | `true` = only admins can sign in (maintenance lock). |
| `AI_GENERATE_LIMIT_PER_HOUR`, `AI_CHAT_LIMIT_PER_HOUR` | `routes/ai.ts` | Per-user hourly AI limits (defaults 30 descriptions and 50 chat questions). Shared through Redis; without Redis, or while it fails, counted per instance in memory (never unlimited). |
| `GEMINI_RETRY_DELAY_MS` | `lib/ai.ts` | Pause before retrying Gemini (default 700). |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_AI_TOKEN` | `lib/clef.ts` | Workers AI credentials for the optional Clef feature. |
| `ENABLE_QUEUE_PRODUCERS`, `ENABLE_QUEUE_WORKERS` | `lib/queue.ts` | Turn BullMQ producers/workers on (needs Redis). |
| `ENABLE_SOCKET_REDIS_ADAPTER` | `socket.ts` | Use the Redis adapter for Socket.IO across instances. |
| `ENABLE_STARTUP_CACHE_WARM` | `index.ts` | `true` warms caches after start (default off). |
| `DIRECT_ORDER_EXPIRY_ENABLED` | `lib/directOrderExpiry.ts` | Runs the 7-day direct-order expiry outside production (always on in production). |
| `BUSINESS_DELETION_JOB_ENABLED` | `lib/businessDeletion.ts` | Runs the in-process job that deletes businesses whose closing period has ended outside production (always on in production; the scheduled-jobs workflow also calls it). |
| `BUSINESS_SUBSCRIPTION_SCHEDULE_ENABLED` | `scripts/business-subscription-lifecycle.js` | Same, for draft/grace/expiry processing. |
| `DIGEST_SCHEDULE_ENABLED` | `scripts/showroom-digests.js` | Same, for showroom digests. |
| `VAPID_SUBJECT` | `routes/push.ts` | `mailto:` or URL contact sent with web-push requests. |
| `NEXT_PUBLIC_SUPABASE_URL` | `middleware/upload.ts` | Accepted as an alias of `SUPABASE_API_URL`/`SUPABASE_URL`. |
| `DEMO_ENABLED`, `DEMO_SESSION_SECRET`, `DEMO_DATABASE_URL`, `DEMO_DATABASE_URL_REQUIRE_TLS`, `DEMO_DB_SCHEMA`, `DEMO_DB_SSL_CA_FILE`, `DATABASE_SCHEMA`, `DATABASE_URL_REQUIRE_TLS` | `db/pool.ts`, `middleware/demoEnvironment.ts`, demo scripts | Isolated demo environment; see `backend/.env.example`. |
| `ALLOW_DEMO_MIGRATIONS`, `ALLOW_DEMO_SEED`, `ALLOW_DEMO_CLEANUP` | demo scripts (script) | Explicit opt-in guards for demo database scripts. |
| `ADMIN_EMAIL`, `ADMIN_NEW_PASSWORD`, `ALLOW_DEV_ACCOUNT_BOOTSTRAP`, `ALLOW_LOCAL_ADMIN_RESET`, `TEST_ACCOUNT_PASSWORD` | `db/create-admin.js`, `scripts/reset-admin.js`, `db/seed.js` (script) | Local account bootstrap only. Never run against a hosted database. |
| `BACKUP_FILE`, `BACKUP_VERIFY_DATABASE_URL` | `scripts/verify-backup.js` (script) | Restore-test inputs; point at a scratch database. |
| `DOTENV_CONFIG_QUIET` | `db/migrate-all.js` | Silences dotenv output. |

---

## Frontend Environment Variables (Vercel)

Set at: Vercel → nodbusiness project → Settings → Environment Variables

| Variable | Value | Environment | Required | Notes |
|---|---|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `https://nodbusiness-backend-9psf.onrender.com` | All | ✅ Yes | Backend API URL. Baked into JS bundle at build time. Must redeploy after changing. |
| `NEXT_PUBLIC_IMAGE_HOSTS` | `media.example.com` | All | No | Extra https hosts the Next.js image optimizer may fetch (comma-separated), e.g. an R2 custom domain. `*.r2.dev`, Supabase Storage public objects and the API host are built in (`lib/imageHosts.ts`, audit NB-058); other hosts render unoptimized. Baked in at build time. |
| `NEXT_PUBLIC_APP_URL` | `https://nodbusiness.vercel.app` | Production | ✅ Yes | Public app URL for SEO metadata. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | `<project-number>-...apps.googleusercontent.com` | All | ✅ Yes | Same active Web client ID as backend; embedded at frontend build time and used to open Google's OAuth flow. |
| `NEXT_PUBLIC_SENTRY_DSN` | `https://xxx@sentry.io/...` | All | No | Frontend Sentry DSN. Without it nothing is sent and the browser SDK is never downloaded. Embedded at build time. Must be a full DSN (`https://<key>@<host>/<project id>`); a malformed value now turns error tracking off instead of logging "Invalid Sentry Dsn". Surrounding quotes are removed. |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | `production` | All | No | Environment name on events; defaults to `NODE_ENV`. |
| `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE` | `0.1` | All | No | Share of page loads traced (0–1). Default 0.1 in production, 0 elsewhere. Has no effect unless `SENTRY_ENABLE_TRACING=true` at build time. |
| `SENTRY_DSN` | `https://xxx@sentry.io/...` | All | No | Server and edge DSN for the Next.js app; falls back to `NEXT_PUBLIC_SENTRY_DSN`. |
| `SENTRY_ENVIRONMENT` / `SENTRY_TRACES_SAMPLE_RATE` | `production` / `0.1` | All | No | Server-side overrides of the two variables above; the environment also falls back to `VERCEL_ENV`. |
| `SENTRY_ENABLE_TRACING` | `true` | Build | No | Keeps performance tracing in the browser bundle (about 20 KB gzipped). Off by default: errors only. |
| `SENTRY_AUTH_TOKEN` | *(secret)* | Build | No | Uploads source maps at build time, then deletes them from the build. Set only in Vercel; never commit. Needs `SENTRY_ORG` and `SENTRY_PROJECT`. Without it the build skips the upload. |
| `SENTRY_ORG` / `SENTRY_PROJECT` | `my-org` / `nodbusiness-web` | Build | No | Sentry organisation and project slugs for the source map upload. |

---

## GitHub Actions Secrets

Set at: GitHub → sentflix01/empire-x → Settings → Secrets and variables → Actions

| Secret | Value format | Required | Notes |
|---|---|---|---|
| `DATABASE_URL` | Supabase pooler URL (port 6543) | ✅ Yes | Used by CI to run migrations. Same as Render `DATABASE_URL`. |
| `RENDER_DEPLOY_HOOK_URL` | `https://api.render.com/deploy/srv-...?key=...` | ✅ Yes | Triggers Render deploy after migrations. Get from Render → service → Settings → Deploy Hook. |
| `VERCEL_TOKEN` | Vercel personal access token | ✅ Yes | Used by `vercel` CLI in CI to deploy frontend. |
| `BACKEND_URL` | `https://nodbusiness-backend-9psf.onrender.com` | ✅ Yes | Used by health check job in deploy workflow. |
| `FRONTEND_URL` | `https://nodbusiness.vercel.app` | ✅ Yes | Used by health check job in deploy workflow. |

---

## Local Development (.env)

Copy `backend/.env.example` to `backend/.env` and fill in:

```bash
# Minimum required for local dev
NODE_ENV=development
PORT=3001
DATABASE_URL=postgresql://postgres.your-project-ref:PASS@aws-0-eu-west-1.pooler.supabase.com:6543/postgres?sslmode=require
JWT_SECRET=any-long-random-string-for-local-dev-only
FRONTEND_URL=http://localhost:3002

# Keep TLS certificate verification enabled when connecting to hosted services.
```

For the frontend, copy `frontend-next/.env.local.example` to `frontend-next/.env.local`:

```bash
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001
NEXT_PUBLIC_GOOGLE_CLIENT_ID=<project-number>-...apps.googleusercontent.com
NEXT_PUBLIC_APP_URL=http://localhost:3002
```

---

## Environment Variable Priority

For feature flags, priority order is:
1. Env var (`FF_FLAG_NAME=true`) — highest, overrides everything
2. Redis key (`ff:flag_name`) — real-time admin updates without redeploy
3. Hardcoded defaults in `lib/featureFlags.ts` — lowest

---

## Security Notes

- `JWT_SECRET` must be at least 64 random bytes (128 hex chars). A guessable secret breaks all authentication.
- `SUPABASE_STORAGE_KEY` must be a server-only Secret API key (`sb_secret_...`) or legacy `service_role` key, never the publishable/anon key. Secret API keys bypass RLS and must never be exposed to browsers.
- Never put `STRIPE_SECRET_KEY`, `JWT_SECRET`, or `SUPABASE_STORAGE_KEY` in `NEXT_PUBLIC_*` variables — those are baked into the public JavaScript bundle.
- `GOOGLE_CLIENT_SECRET` is NOT used by this backend. The backend verifies Google ID tokens using only the Client ID.
- Configure the OAuth Web client with each exact frontend origin under **Authorized JavaScript origins** and each callback URL (`<origin>/auth/google/callback`) under **Authorized redirect URIs**. A Google `401 invalid_client` / “OAuth client was not found” means the submitted client ID is not an active OAuth client; origins alone cannot repair a missing or deleted client.
- Local `.env.local` and Vercel's `NEXT_PUBLIC_GOOGLE_CLIENT_ID` must use the same active client ID as the backend's `GOOGLE_CLIENT_ID`. Restart the local Next.js server or rebuild/redeploy Vercel after changing the frontend value.
- Rotating `JWT_SECRET` instantly invalidates ALL active sessions for all users.

---

## Removed: variables no code reads (2026-12-05)

These were documented earlier but nothing in `backend/`, `frontend-next/` or the
workflows reads them, so setting them has no effect. Remove them from Render and
Vercel if present: `DB_POOL_MIN`, `GOOGLE_CLIENT_SECRET`, `UPSTASH_REDIS_REST_URL`,
`UPSTASH_REDIS_REST_TOKEN`, `STORAGE_SUPABASE_URL`, `COMMISSION_RATE`,
`VAPID_EMAIL` (the code reads `VAPID_SUBJECT`),
`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `NEXT_PUBLIC_APP_VERSION`,
`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (CI sets a placeholder; no code reads it) and
`NEXT_PUBLIC_CHAPA_PUBLIC_KEY`.
