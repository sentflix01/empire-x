# 05 – Course: from nodbusiness.vercel.app to nodbusiness.com

[← Guide home](README.md)

## Acronyms on this page

Every acronym used on this page, A to Z. The full list for the whole guide is in [09 – Glossary](09-glossary.md).

| Acronym | Stands for | What it means here |
|---|---|---|
| **AA** | Level AA (of WCAG) | The middle accessibility level that laws such as the European Accessibility Act require |
| **AI** | Artificial Intelligence | The app's AI assistant, paid per use |
| **API** | Application Programming Interface | The backend that the website and apps call: `api.nodbusiness.com` |
| **ASVS** | Application Security Verification Standard (OWASP) | A detailed security checklist the app is tested against |
| **CA** | Certificate Authority | A company that issues HTTPS certificates (e.g. Let's Encrypt) |
| **CAA** | Certification Authority Authorization (DNS record) | A DNS record that says which CAs may issue certificates for nodbusiness.com |
| **CDN** | Content Delivery Network | Servers around the world that keep copies of pages and images close to users |
| **CI** | Continuous Integration | Automatically building and testing every change (GitHub Actions) |
| **CNAME** | Canonical Name (DNS record) | A DNS record that points one name to another, e.g. `www` → Vercel |
| **CSP** | Content Security Policy | A browser header that limits which scripts and sources a page may load |
| **DB** | Database | Where the app's data is stored (Postgres) |
| **DDoS** | Distributed Denial of Service | An attack that floods the site with traffic to knock it offline |
| **DKIM** | DomainKeys Identified Mail | Email signing that proves mail really comes from nodbusiness.com |
| **DMARC** | Domain-based Message Authentication, Reporting and Conformance | Email rule telling inboxes what to do with mail that fails SPF/DKIM |
| **DNS** | Domain Name System | The internet's address book: turns nodbusiness.com into server addresses |
| **DNSSEC** | DNS Security Extensions | Signs DNS answers so nobody can fake them |
| **FXD** | Foreign Exchange Directive (NBE) | The NBE directive series; FXD/04/2026 allows international virtual cards |
| **HSTS** | HTTP Strict Transport Security | Header that tells browsers to always use HTTPS for the site |
| **HTTP** | HyperText Transfer Protocol | How browsers and servers talk; HTTP/3 is the newest, faster version |
| **HTTPS** | HTTP Secure | HTTP encrypted with TLS: the padlock in the browser |
| **ID** | Identifier / Identity document | A unique code, or a national ID / Fayda card in verification |
| **IO** | Input/Output (in "Socket.IO") | Part of the name of the real-time chat library Socket.IO |
| **KYC** | Know Your Customer | Checking a seller's identity before paying them out |
| **MX** | Mail Exchanger (DNS record) | A DNS record saying which server receives email for the domain |
| **NBE** | National Bank of Ethiopia | Ethiopia's central bank and payments regulator |
| **OAuth** | Open Authorization | The standard behind "Sign in with Google" |
| **OSM** | OpenStreetMap | The free, community-made world map the app uses |
| **OTP** | One-Time Password | The 6-digit code sent by SMS or email to log in or verify |
| **OWASP** | Open Worldwide Application Security Project | The non-profit behind the Top 10 and ASVS security standards |
| **PITR** | Point-In-Time Recovery | Restoring the database to any minute in the past days, not just last night's backup |
| **PMTiles** | Protomaps Tiles | A single-file map format you can host cheaply on R2 |
| **PR** | Pull Request | A proposed change on GitHub, reviewed before merging |
| **R2** | Cloudflare R2 | Cloudflare's file storage for uploads and images (free up to 10 GB) |
| **RUM** | Real User Monitoring | Measuring speed on real users' devices (e.g. Vercel Speed Insights) |
| **SMS** | Short Message Service | Text messages, used for OTP codes |
| **SPF** | Sender Policy Framework | DNS record listing which servers may send email for the domain |
| **SSL** | Secure Sockets Layer | Old name for TLS; "SSL certificate" still means the HTTPS certificate |
| **TIN** | Taxpayer Identification Number | The business tax number needed for payments and invoices |
| **TLS** | Transport Layer Security | The encryption behind HTTPS |
| **TXT** | Text (DNS record) | A DNS record for verification and email rules (SPF, DMARC) |
| **URL** | Uniform Resource Locator | A web address |
| **USD** | United States Dollar | Currency used for all prices in this guide |
| **VAPID** | Voluntary Application Server Identification | The key pair that lets the server send web push notifications |
| **VAT** | Value Added Tax | Sales tax on goods and services; 15% in Ethiopia |
| **WAF** | Web Application Firewall | A filter in front of the site that blocks attacks and bad bots |
| **WCAG** | Web Content Accessibility Guidelines | The accessibility standard; WCAG 2.2 AA is the target |

A step-by-step course for a full-stack developer setting up a professional production environment for the first time. Work through it in order. Each lesson says **what**, **why**, **how** and a **done when** check. It assumes **Level 1 (Low)** from [02](02-budget-levels.md). Notes say what changes at other levels.

> **Learning:** each lesson has matching free courses and docs in [08 – Learning resources](08-learning-resources.md).

> This is a plan to read and prepare. Nothing in it has been done. When you say "build it", the code and pipeline parts become focused pull requests, and the account parts become an exact click-list for you.

## Course map

| # | Lesson | Who |
|---|---|---|
| 0 | The mental model: one codebase, several environments | Read |
| 1 | Check the current state and pick your level | You + me |
| 2 | Accounts, ownership and access | **You** |
| 3 | Git workflow: how code travels to production | Me (PR) + you (settings) |
| 4 | Domain and DNS on Cloudflare | **You** (I prepare the record list) |
| 5 | The production database and storage | You (create) + me (migrations) |
| 6 | The production backend (`api.nodbusiness.com`) | You (create) + me (config) |
| 7 | The production frontend (`nodbusiness.com`) and turning `nodbusiness.vercel.app` into staging | You + me |
| 8 | Third-party services in live mode | **You** (keys) + me (config) |
| 9 | The release pipeline: staging → production, rollback | Me (PR) |
| 10 | Monitoring, alerts and backups | You + me |
| 11 | Security, privacy and legal before launch | You + lawyer + me (audits) |
| 12 | Closed beta, then go/no-go and public launch | You |
| 13 | Day-2 operations: living with production | You + me |

---

## Lesson 0 – The mental model

### Don't copy-paste the code
If you copy the code into a second repository or folder for production, you get **two codebases that slowly drift apart**. Every bug fix and feature has to be made twice, and one day production runs code that was never tested. Professional teams keep **one codebase** and deploy it to **several environments**.

### The environments

| Environment | Address | Purpose | Data | Keys |
|---|---|---|---|---|
| **Local** | `localhost:3002` / `:3001` | You develop. The `local-stack` skill starts it. | Seeded fake data | Test keys |
| **Preview** | automatic `*.vercel.app` per pull request | Review one change | Staging database | Test keys |
| **Staging** | `nodbusiness.vercel.app` (+ staging API) | Final rehearsal of every release. Experiments. Demos. | Staging/demo database, fake or consented test data | **Test** keys (Chapa test, Stripe test) |
| **Production** | `nodbusiness.com`, `api.nodbusiness.com` | Real users | Production database, **only real data** | **Live** keys |

### What is shared and what is separate

| Shared (one copy) | Separate per environment |
|---|---|
| Git repository and code | Database and storage buckets |
| CI (Continuous Integration) tests | All secrets (`JWT_SECRET`, `OTP_SALT`, API keys, webhook secrets) |
| Docker image recipe (`backend/Dockerfile`) | Domains, OAuth clients, webhook URLs |
| Documentation | Feature-flag values, log and error projects (or tagged environments) |

The **same tested commit** goes first to staging and then, unchanged, to production. Only configuration differs. This is the "build once, configure per environment" principle ([twelve-factor app](https://12factor.net/config)).

**Done when:** you can explain why staging and production share code but nothing else.

> **✅ My recommendation:** from today, call `nodbusiness.vercel.app` **"staging"** in every conversation and document, so nobody ever confuses it with production.

---

## Lesson 1 – Check the current state and pick your level

1. **Pick the level.** My recommendation is Level 1 ([04](04-recommendation-roadmap.md)).
2. **Verify the live providers** (the repository's documents conflict): which database host is live (Supabase vs Neon), the live storage (Supabase Storage vs R2), and the live AI provider. Check in the provider dashboards and on the backend `/health` page. ([caution: verify DB host](../recommendation/19-migration-from-prototype/migration-from-prototype-caution/verify-database-host.md))
3. **Decide what happens to the prototype's existing data.** Recommended: production starts **empty**. The prototype data stays with staging/demo. If some real merchants already use the prototype, invite them to re-register on `nodbusiness.com`, or move *their* records only, with their consent (steps in [`../real/19`](../real/19-migration-from-prototype/README.md)).

**Done when:** the level, the live providers and the data decision are written down (I'll record them in `project-brain/DECISIONS.md` when we build).

> **✅ My recommendation:** **start production empty.** It is the cleanest privacy position and keeps test data out of the real marketplace. Personally invite any real prototype merchants to re-register.

---

## Lesson 2 – Accounts, ownership and access (you)

1. **A business identity.** Use Cloudflare **Email Routing** (free) to create `admin@`, `security@`, `support@`, `privacy@` and `billing@nodbusiness.com`, forwarded to your inbox. Sign production accounts up with `admin@nodbusiness.com`, not a personal address. Then the business owns the accounts and you can add staff later.
2. **A password manager** (Bitwarden free, or 1Password) holds every production secret. **Never** put secrets in chat, email, Notion or Git.
3. **2FA everywhere** with an authenticator app or passkey: GitHub, Cloudflare, Vercel, Render, Supabase, Chapa, Stripe, Google Cloud, Resend, Sentry, Upstash. Store the recovery codes offline (paper in a safe place).
4. **A way to pay.** An international virtual card from an Ethiopian bank (Dashen, Abay, Awash or Nib launched these after NBE (National Bank of Ethiopia) Directive FXD/04/2026). Put one card on every provider, and set **spend limits and billing alerts** on each.
5. **Separate production projects.** In Supabase, Render and Vercel, create **new** projects or services for production, with names ending in `-prod`. Don't reuse the prototype's.
6. **Decision about the public repository.** This repository is **public** and contains confidential folders (`docs/investor/`, `docs/patent/`, `docs/people/`, `docs/finance/`). Production code being public is fine (no secrets are in Git), but **confidential business documents in a public repository are visible to anyone**. This is your decision ([06](06-owner-checklist.md)): keep it public, make it private (GitHub Free private repositories get 2,000 Actions minutes a month, and approval gates for deployments need a paid plan on private repositories), or keep the code public and move the confidential documents to a private place. I won't move or delete anything without your explicit instruction.

**Done when:** every production account exists under the business email, with 2FA, a card and spend alerts.

> **✅ My recommendation:** do this lesson **this week**. It has the longest lead times (bank card, verifications). Use **Bitwarden** (free) and **passkeys** wherever offered.

---

## Lesson 3 – Git workflow: how code travels to production

**Recommended flow (trunk-based with release tags):**

```
feature branch ──PR──► main ──auto──► STAGING (nodbusiness.vercel.app)
                                          │  you test here
                         git tag v1.4.0 ──┴──► approval ──► PRODUCTION (nodbusiness.com)
```

1. Work on a short branch → pull request → CI must pass (tests, typecheck, lint, build) → merge to `main`.
2. Every merge to `main` deploys **automatically to staging** (database migrations run on the staging database first).
3. When staging looks good, create a **release tag** (`v1.4.0`, [semantic versioning](https://semver.org)). The production job **waits for your approval** in a GitHub Environment named `production` (required reviewer: you; free for public repositories), then deploys that exact commit.
4. **Hotfix:** fix on a branch → PR → `main` → staging check (can be quick) → tag `v1.4.1` → production.
5. **Branch protection on `main`:** require PR, require CI green, no force-push.
6. Production secrets live in the **`production` GitHub Environment** (only jobs in that environment can read them). Staging secrets live in a `staging` environment.

> **Today:** `.github/workflows/deploy.yml` deploys every green push to `main` straight to the current environment and migrates both the Real and Demo databases. In the build phase it becomes two workflows: `deploy-staging.yml` (on `main`) and `deploy-production.yml` (on tags `v*`, with approval).

**Done when:** a merged change appears on staging automatically, and nothing reaches production without a tag and your approval.

> **✅ My recommendation:** release on a **fixed weekly rhythm** (for example every Tuesday) plus hotfixes when needed. Small, regular releases are safer than big ones. **Never release on a Friday or before a holiday.**

---

## Lesson 4 – Domain and DNS on Cloudflare (you, from my list)

`nodbusiness.com` was bought at Cloudflare, so Cloudflare is already its registrar and DNS host.

### DNS records (Level 1)

| Name | Type | Points to | Cloudflare proxy | Why |
|---|---|---|---|---|
| `nodbusiness.com` (apex) | A / CNAME (flattened) | The value Vercel shows under *Project → Domains* | **DNS only (grey)** | Vercel serves the frontend through its own CDN (Content Delivery Network) and certificates. Vercel advises against putting another proxy in front. |
| `www` | CNAME | The value Vercel shows | DNS only (grey) | Redirects to the apex (set in Vercel) |
| `api` | CNAME | The production Render service host (`…onrender.com`) | **Proxied (orange)** after Render has issued its certificate | Cloudflare WAF (Web Application Firewall), DDoS (Distributed Denial of Service) protection and rate limiting in front of the API |
| `rt` (Level 2) | CNAME | The realtime service | Proxied, WebSockets on | Separate Socket.IO host |
| `status` (Level 2) | CNAME | The status-page provider | DNS only | Status page |
| Email | MX (Mail Exchanger) + TXT (Text) | Cloudflare Email Routing (inbound), Resend (outbound) | — | `support@…` addresses |
| SPF (Sender Policy Framework) | TXT `@` | `v=spf1 include:<Resend's value> ~all` (one SPF record only) | — | Email authenticity |
| DKIM (DomainKeys Identified Mail) | TXT/CNAME | The values Resend shows | — | Email authenticity |
| DMARC (Domain-based Message Authentication, Reporting and Conformance) | TXT `_dmarc` | Start `p=none; rua=mailto:dmarc@nodbusiness.com`, after 2–4 weeks move to `p=quarantine`, then `p=reject` | — | Stops spoofing of your domain |

### Zone settings
1. **SSL/TLS mode: Full (strict).** Never "Flexible" (it sends traffic unencrypted to your server).
2. **Always Use HTTPS** on. **Minimum TLS 1.2.**
3. **DNSSEC** (DNS Security Extensions) on (one click, because Cloudflare is the registrar).
4. **HSTS (HTTP Strict Transport Security):** turn it on only after everything works on HTTPS for a week. Start with `max-age` of 1 month, then 1 year. Add `includeSubDomains` and preload only when you are sure.
5. **WAF:** the free managed ruleset on. A rate-limiting rule for `api.nodbusiness.com/api/auth/*`. Bot Fight Mode, then test that the mobile app and webhooks still work. **Allow-list the Chapa and Stripe webhook paths** so the WAF never blocks payments.
6. **CAA (Certification Authority Authorization) records** (which certificate authorities may issue for your domain): add them **after** all certificates are issued, and include every CA (Certificate Authority) your providers use (check Vercel and Render docs). A wrong CAA record blocks certificate renewal.
7. **Origin lock-down (Level 2+):** make the API accept traffic only via Cloudflare ([security note](../recommendation/13-security/security-security/origin-lockdown-behind-cloudflare.md)).
8. **Auto-renew** the domain and keep the registrar lock on.

**Done when:** `https://nodbusiness.com` and `https://api.nodbusiness.com/livez` load with valid certificates, and an SSL test (for example SSL Labs) gives A or A+.

> **✅ My recommendation:**
> - Make `nodbusiness.com` canonical, with `www` redirecting to it.
> - Vercel records grey (DNS only), `api` orange (proxied).
> - **DNSSEC on day one.**
> - DMARC staged from `none` to `reject` over about a month.
> - HSTS after one stable week.

---

## Lesson 5 – The production database and storage

1. **Create the Supabase production project** in **`eu-central-1` (Frankfurt)** (the same region as the API) on the Pro plan with Small compute. Use a generated 32+ character database password, stored in the password manager.
2. **Security settings:** enforce SSL, turn on network restrictions where the plan allows, and keep the service-role key server-side only.
3. **Create the schema with the existing migration runner**, not by copying a dump: `backend/db/migrate-all.js` runs the numbered migrations once each, with checksums in `migration_ledger`. Use the **direct (session) connection, port 5432** for migrations and the **pooler, port 6543** for the app (`docs/infrastructure/DATABASE_STRATEGY.md`).
4. **Seed only reference data** (categories, plans, feature-flag defaults). No test users, no fake products, no prototype data.
5. **Production must not know the demo database.** Leave the `DEMO_*` variables **unset** in production.
6. **Storage buckets:** a public bucket for public images and a private bucket for documents and receipts (private files are served by short-lived signed URLs, already in `backend/lib/privateFiles.ts`). Create them by hand or in code reviewed in a PR. The runtime auto-create of a public bucket must be removed first ([security note](../recommendation/10-storage-media-cdn/storage-media-cdn-security/remove-auto-created-public-bucket.md)).
7. **Backups:** Supabase daily backups (Pro). **Plus** an encrypted nightly `pg_dump` to Cloudflare R2 from GitHub Actions (off-site and off-provider). Later, **PITR** (Point-In-Time Recovery).

**Done when:** an empty production database with all migrations, and you have **restored a backup into a scratch project** and seen the tables.

> **✅ My recommendation:** use **Supabase Pro, Small compute, Frankfurt**. Add a nightly encrypted dump to R2, and do a **restore test before the first real user signs up**: a backup you have never restored is only a hope.

---

## Lesson 6 – The production backend (`api.nodbusiness.com`)

1. **Create a new Render web service** `nodbusiness-api-prod`: Docker, `backend/Dockerfile`, region **Frankfurt**, plan **Standard**, **auto-deploy off** (the pipeline deploys it), health check **`/livez`** (the readiness check `/readyz` covers the database and Redis).
2. **Environment variables** (names from `backend/.env.production.example`; values only in Render and the password manager):
   - `NODE_ENV=production`, `FRONTEND_URL=https://nodbusiness.com`, `LOG_LEVEL=info`
   - `DATABASE_URL` (production pooler), `DB_SSL_CA_FILE`, `DB_POOL_MAX`
   - **Newly generated** `JWT_SECRET`, `OTP_SALT`, `EXTERNAL_API_ENCRYPTION_KEY`, `API_PROXY_SECRET` (for example `openssl rand -hex 32` each)
   - `REDIS_URL` (production Upstash, `rediss://`), `RATE_LIMIT_STORE`
   - `RESEND_API_KEY`, `EMAIL_FROM=Nodbusiness <no-reply@nodbusiness.com>`
   - `CHAPA_SECRET_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (live)
   - `SUPABASE_URL`, `SUPABASE_STORAGE_KEY`, `SUPABASE_BUCKET`, `PRIVATE_SUPABASE_BUCKET`
   - `GOOGLE_CLIENT_ID` (production OAuth client), new `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT=mailto:admin@nodbusiness.com`
   - `SENTRY_DSN` (environment `production`)
   - **Do not set** `PORT` (Render injects it) or any `DEMO_*` variable.
3. **Custom domain** `api.nodbusiness.com` in Render → add the CNAME (lesson 4) → wait for the certificate → switch the Cloudflare proxy on.
4. **Deploy hook:** store Render's production deploy hook URL as a secret in the GitHub `production` environment.

**Done when:** `https://api.nodbusiness.com/readyz` reports the database and Redis healthy, and logs show `NODE_ENV=production` with no warnings about missing secrets.

> **✅ My recommendation:** use **Render Standard, Frankfurt, one instance, auto-deploy off**, and a **separate** Upstash database for production. Generate each secret with `openssl rand -hex 32` and save it in Bitwarden immediately: never in a file, chat or note.

---

## Lesson 7 – The production frontend, and turning `nodbusiness.vercel.app` into staging

### Production frontend
1. **Upgrade the Vercel account to a Pro team** (commercial use).
2. **Create a new project** `nodbusiness-prod`: root directory `frontend-next`, framework Next.js, function region **Frankfurt (fra1)** (next to the API).
3. **Environment variables (Production):** `NEXT_PUBLIC_APP_URL=https://nodbusiness.com`, `NEXT_PUBLIC_API_BASE_URL` (per the current `/api` rewrite design), `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (production client), `API_PROXY_SECRET` (the same value as the backend), `NEXT_PUBLIC_IMAGE_HOSTS` (only your own media hosts), the Sentry variables with environment `production`.
4. **Domains:** add `nodbusiness.com` and `www.nodbusiness.com`. Make the apex canonical, with `www` redirecting to it.
5. **Git integration:** turn off automatic production deploys from Git for this project. The pipeline deploys tagged releases (`vercel deploy --prebuilt --prod`).
6. **Spend management:** set a monthly spend limit and alerts.

### Turning the current project into staging
1. Move the existing `nodbusiness.vercel.app` project into the same Pro team (Hobby is non-commercial).
2. Point it at the **staging API and staging database**, with **test** payment keys only.
3. Add a visible **"Staging, test data only"** banner and `X-Robots-Tag: noindex` so Google never shows staging pages as the real site.
4. Keep the investor **demo** mode here if you still need it (`DEMO_*` variables stay on staging only).

**Done when:** `nodbusiness.com` shows the app using the production API, and `nodbusiness.vercel.app` clearly says "staging" and uses test data.

> **✅ My recommendation:** use a **separate Vercel project** for production, not just an extra domain on the existing project. Then staging deployments can never read or change production environment variables.

---

## Lesson 8 – Third-party services in live mode (you)

| Service | Production action | Watch out |
|---|---|---|
| **Chapa** | Complete business verification (KYC (Know Your Customer): trade licence, TIN (Taxpayer Identification Number), bank account). Get **live** keys. Set the webhook to `https://api.nodbusiness.com/api/orders/webhook` | Approval takes time: start in Phase A |
| **Stripe** (USD subscriptions, outside Ethiopia) | Live keys, webhook `https://api.nodbusiness.com/api/subscriptions/webhook`, new `STRIPE_WEBHOOK_SECRET` | Stripe needs a business entity in a supported country. Check eligibility (open decision). |
| **Google sign-in** | A **new** OAuth client for production. Authorised origin `https://nodbusiness.com`. Consent-screen branding, privacy and terms URLs | Google verifies the app before public use |
| **Email (Resend)** | Verify the domain `nodbusiness.com` (SPF/DKIM/DMARC from lesson 4) | Warm up: start with transactional email only |
| **SMS OTP (Ethiopia)** | A local aggregator account. Register a **sender ID** "Nodbusiness" with the operators | Registration can take weeks. Add bot protection (Turnstile) on OTP sends ([SMS pumping](../recommendation/11-identity-auth/identity-auth-security/sms-pumping-protection.md)) |
| **WhatsApp OTP** (optional) | A Meta Business account and an approved authentication template | Business verification needed |
| **Web push** | **New** VAPID (Voluntary Application Server Identification) keys. Push subscriptions belong to the domain, so prototype subscriptions don't carry over ([caution](../recommendation/19-migration-from-prototype/migration-from-prototype-caution/push-subscriptions-tied-to-origin.md)) | — |
| **AI provider** | A separate production key with a **hard monthly spend cap** | Per-user limits already exist in the code |
| **Sentry** | Production environment, release tracking, alert rules to your phone | Scrub personal data in events |
| **Upstash** | A production database in Frankfurt, TLS, budget cap | Separate from staging |
| **Maps** | Protomaps PMTiles (or a commercial-licence tile plan), with OpenStreetMap attribution | Public OSM tiles are forbidden for production load |

**Done when:** a real 10-birr test payment succeeds end to end on production and you refund it, a real OTP arrives on an Ethio Telecom and a Safaricom number, and a real email lands in the inbox (not spam).

> **✅ My recommendation:** start **Chapa verification and SMS sender-ID registration in week 1**. For sign-in, offer **Google + email first, WhatsApp OTP next, SMS only as a fallback**. This keeps costs low and delivery high.

---

## Lesson 9 – The release pipeline: staging → production, and rollback

### Production release steps (automated, after your approval)
1. **Gate:** the tag's commit passed CI and was deployed to staging.
2. **Backup checkpoint:** trigger or confirm a fresh backup.
3. **Migrations** on the production database (direct connection). **Only backward-compatible ("expand") changes** in the same release as code. Destructive changes (drop or rename) come in a later release, once no running code uses the old shape ([expand/contract](../recommendation/16-cicd-iac/cicd-iac-improvement/expand-contract-migrations.md)).
4. **Backend deploy** (Render deploy hook), then wait for `/readyz`.
5. **Frontend deploy** (`vercel deploy --prebuilt --prod`).
6. **Smoke tests:** home page, sign-in page, `api/readyz`, one product page. A failure alerts you.

### Rollback, in under 5 minutes
| Part | How |
|---|---|
| Frontend | Vercel **Instant Rollback** to the previous production deployment |
| Backend | Render **Rollback** to the previous deploy |
| Database | **Don't roll back the schema.** Ship a fix-forward migration. That's why releases only expand. For data damage: PITR, or restore from backup into a new database and copy the rows back. |
| Feature-level | Turn the feature off with its feature flag (`FF_*` variables, the admin flags) |

**Done when:** you have rehearsed one release and one rollback on staging, and timed them.

> **✅ My recommendation:** rehearse the rollback on staging until it takes **under 5 minutes**, and keep the steps as a pinned note you can follow even when stressed.

---

## Lesson 10 – Monitoring, alerts and backups

| What | Tool (Level 1) | Alert goes to |
|---|---|---|
| Site up: `https://nodbusiness.com` | UptimeRobot / Better Stack, 1–5 min checks | Phone push + email |
| API up: `/livez`, ready: `/readyz` | same | Phone |
| Errors (frontend + backend) | Sentry, with release tags | Email/phone for new issues and spikes |
| Performance as users feel it | Vercel Speed Insights / `web-vitals` RUM (Real User Monitoring), by country and network | Weekly review |
| Logs | Render logs (plus a log drain at Level 2) | Searched during incidents |
| Costs | Billing alerts on every provider | Email |
| Backups | Supabase daily + nightly encrypted `pg_dump` to R2 | Email on failure |
| Restore drill | `.github/workflows/restore-drill.yml` (exists), monthly | Email on failure |
| Domain and certificate expiry | Cloudflare (auto-renew) + uptime tool certificate check | Email |

**Service level objectives to start with (Level 1):** 99.5% monthly availability, p95 API < 500 ms, error rate < 1%. Tighten them at Level 2 ([`docs/infrastructure/SLO.md`](../../docs/infrastructure/SLO.md) to be updated when we build).

**Done when:** you have received a test alert on your phone, and a restore drill has passed.

> **✅ My recommendation:** use **1-minute checks** (Better Stack free or UptimeRobot). Send Sentry alerts only for **new** issues and spikes, so alerts stay meaningful and you don't learn to ignore them.

---

## Lesson 11 – Security, privacy and legal before launch

**Security (I can run these audits on request, using the repository's `security-audit` and `a11y-audit` skills):**
- An OWASP (Open Worldwide Application Security Project) ASVS (Application Security Verification Standard) 5.0 Level 2 review (Level 3 for payments and admin), dependency audit, secret scan, CSP (Content Security Policy) and security headers, rate limits, admin 2FA, Turnstile on sign-up, login and OTP.
- An accessibility audit against WCAG (Web Content Accessibility Guidelines) 2.2 AA.
- The code basics from [01](01-principles-and-non-negotiables.md) merged and tested on staging.
- From Level 2: an external penetration test ([note](../recommendation/13-security/security-security/pre-launch-pen-test.md)).

**Privacy and legal (you + an Ethiopian lawyer, and an accountant for tax):**
- Business registration and trade licence covering e-commerce/marketplace. TIN. VAT registration if required.
- Terms of service, privacy policy, cookie notice, merchant agreement, refund and dispute policy, prohibited-items policy. **All reviewed by a lawyer before launch.**
- Ethiopian Personal Data Protection Proclamation 1321/2024: lawful basis, consent where needed, data-subject rights (access, delete), breach notification, and **whether in-country storage is required** (open decision).
- Records of processing, and a data processing agreement with each vendor (Supabase, Render, Vercel, Cloudflare, Resend, Sentry, the AI provider).
- Contacts: `privacy@` and `security@nodbusiness.com`, and a `/.well-known/security.txt` file.

**Done when:** the lawyer has signed off on the legal pages, and the security and accessibility audits have no open Critical or High findings.

> **✅ My recommendation:** ask me to run the **security and accessibility audits right after the code fixes land**. In the legal budget, the **lawyer comes first**, before any paid tooling.

---

## Lesson 12 – Closed beta, then go/no-go and public launch

1. **Closed beta (2–4 weeks):** invite 50–500 people and a handful of merchants. Real but small payments. Read every error and support message daily.
2. **Go/no-go checklist** (all must be "yes"):
   - [ ] 14 days with no P1 incident. Error rate < 1%. p95 API < 500 ms.
   - [ ] Restore drill passed in the last 30 days. PITR on if payments run daily.
   - [ ] Live payment, refund and webhook tested. OTP delivered on both networks.
   - [ ] Legal pages approved and live. Support channel staffed.
   - [ ] Alerts reach your phone. Rollback rehearsed.
   - [ ] Load test on staging passed at **3× the expected launch-day traffic**.
   - [ ] Spend limits set on every provider.
3. **Launch day:** release no new code that day. Watch the dashboards. Have the rollback steps open.

> **✅ My recommendation:** run the beta with **20–50 merchants you know personally plus their customers**. They give honest feedback, forgive early bugs and become your first success stories.

---

## Lesson 13 – Day-2 operations: living with production

| Rhythm | Task |
|---|---|
| Every change | Branch → PR → CI → `main` → staging test → tag → approve → production |
| Daily (first months) | Glance at Sentry, uptime and payment failures |
| Weekly | Performance by country and network, slow queries, cost check, dependency updates (Dependabot/Renovate) |
| Monthly | Restore drill, access review (who has which account), review upgrade triggers ([04](04-recommendation-roadmap.md)) |
| Quarterly | Rotate secrets (`JWT_SECRET` with a grace period, API keys), update the docs, review the level |
| Incident | Follow `docs/operations/INCIDENT_RESPONSE.md`. Post on the status page. Write a postmortem with `docs/operations/POSTMORTEM_TEMPLATE.md`. |

> **✅ My recommendation:** block **2 hours every Monday** for the operations review (errors, speed, costs, updates, triggers). That habit prevents most incidents.

**Congratulations: at this point `nodbusiness.com` is a professional production service, and `nodbusiness.vercel.app` is the place where you experiment safely.**
