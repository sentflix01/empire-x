# 01 – Principles and non-negotiables

[← Guide home](README.md)

## Acronyms on this page

Every acronym used on this page, A to Z. The full list for the whole guide is in [09 – Glossary](09-glossary.md).

| Acronym | Stands for | What it means here |
|---|---|---|
| **API** | Application Programming Interface | The backend that the website and apps call: `api.nodbusiness.com` |
| **CI** | Continuous Integration | Automatically building and testing every change (GitHub Actions) |
| **DB** | Database | Where the app's data is stored (Postgres) |
| **DSS** | Data Security Standard (PCI DSS) | The card industry's security rules |
| **HSTS** | HTTP Strict Transport Security | Header that tells browsers to always use HTTPS for the site |
| **HTTP** | HyperText Transfer Protocol | How browsers and servers talk; HTTP/3 is the newest, faster version |
| **HTTPS** | HTTP Secure | HTTP encrypted with TLS: the padlock in the browser |
| **IO** | Input/Output (in "Socket.IO") | Part of the name of the real-time chat library Socket.IO |
| **OAuth** | Open Authorization | The standard behind "Sign in with Google" |
| **OSM** | OpenStreetMap | The free, community-made world map the app uses |
| **OTP** | One-Time Password | The 6-digit code sent by SMS or email to log in or verify |
| **PCI** | Payment Card Industry | The card networks' security body (PCI DSS) |
| **PPR** | Partial Prerendering (Next.js) | Serving most of a page from cache and filling the dynamic parts later |
| **R2** | Cloudflare R2 | Cloudflare's file storage for uploads and images (free up to 10 GB) |
| **SAQ** | Self-Assessment Questionnaire (PCI) | SAQ A is the simplest level, possible because Chapa/Stripe host the checkout |
| **SLA** | Service Level Agreement | A provider's written uptime promise, with refunds if missed |
| **SMS** | Short Message Service | Text messages, used for OTP codes |
| **SSL** | Secure Sockets Layer | Old name for TLS; "SSL certificate" still means the HTTPS certificate |
| **TD** | Technical Debt (register) | A known shortcut recorded in the repo, e.g. TD-022 |
| **TLS** | Transport Layer Security | The encryption behind HTTPS |
| **URL** | Uniform Resource Locator | A web address |
| **VAPID** | Voluntary Application Server Identification | The key pair that lets the server send web push notifications |

## What "production" means for nodbusiness.com

Production is the place where **real people trust you with their money, their messages, their business and their personal data**. A professional setup is not about how much you spend. It is a set of promises you can keep:

| Promise | What it means in practice |
|---|---|
| **It is up** | The site answers 24/7. No server that sleeps. Someone (you, at first) gets an alert within minutes when it doesn't. |
| **Data is never lost** | Automatic daily backups (later: point-in-time recovery), stored **outside** the server, and a restore that has actually been tested. |
| **Data is private and safe** | Encrypted connections everywhere (HTTPS, database TLS), secrets kept out of Git, production data never used for testing, least-privilege access. |
| **It is fast for Ethiopian users** | Pages light enough for slow, expensive mobile data. Static files served from the nearest Cloudflare location. Server and database in the same region. |
| **Changes are safe** | Every change is tested on staging first, released on purpose, and can be rolled back in minutes. |
| **It is legal** | Business registration, terms, privacy policy, Ethiopian Personal Data Protection Proclamation 1321/2024, payment provider contracts, all reviewed by a lawyer before launch. |

> **✅ My recommendation:** adopt these six promises as your internal service standard and check them once a month. Don't publish a formal uptime promise (Service Level Agreement, SLA) to users until Level 2. Promise only what the setup can keep.

## Non-negotiables at every budget level

These hold at **every** level, including Zero. If a level can't meet one of them, this guide says so.

1. **Production and staging share no data or secrets.** Separate databases, separate storage buckets, separate API keys, separate OAuth clients, separate webhook URLs. Staging uses **test** payment keys only. ([caution: isolate the demo database](../recommendation/06-database/database-security/isolate-demo-database.md))
2. **New secrets for production.** Generate fresh `JWT_SECRET`, `OTP_SALT`, `API_PROXY_SECRET`, VAPID (Voluntary Application Server Identification) keys and similar values. Never reuse a staging or prototype secret. Never commit a secret. Names are listed in `backend/.env.production.example`; values go only into the hosting dashboards and a password manager.
3. **HTTPS everywhere, with HSTS** (HTTP Strict Transport Security) (switched on after a week of stable HTTPS; see lesson 4 of the course). Cloudflare SSL mode **Full (strict)**. TLS verification **on** for the database and Redis. ([security: TLS for DB and Redis](../recommendation/13-security/security-security/tls-verification-db-and-redis.md))
4. **Backups outside the server, and one tested restore before launch.** Backups written to the container disk are lost on every redeploy (TD-022). ([forbidden: backups on ephemeral disk](../recommendation/17-backup-dr/backup-dr-forbidden/backups-on-ephemeral-disk.md), [restore drill](../recommendation/17-backup-dr/backup-dr-improvement/restore-drill-before-launch.md))
5. **No file storage on the server disk.** Uploads go to object storage (Cloudflare R2 or Supabase Storage). ([forbidden: container disk storage](../recommendation/10-storage-media-cdn/storage-media-cdn-forbidden/container-disk-file-storage.md))
6. **Error tracking and uptime alerts on day one** (Sentry for errors, an uptime monitor for `/livez` and the home page).
7. **Every production release goes through CI (Continuous Integration) and staging first.** A failed check blocks the release. The pipeline in `.github/workflows/deploy.yml` already enforces "no deploy without green CI". The course in [05](05-dev-to-production-course.md) extends it to staging → production.
8. **Hosting terms are respected.** Vercel Hobby is for personal, non-commercial use, and the public OpenStreetMap tile servers forbid heavy production use. ([forbidden: Vercel Hobby commercial use](../recommendation/04-frontend-platform/frontend-platform-forbidden/vercel-hobby-commercial-use.md), [forbidden: public OSM tile servers](../recommendation/10-storage-media-cdn/storage-media-cdn-forbidden/public-osm-tile-servers.md))
9. **Payments never touch card numbers.** Use the providers' hosted checkout (Chapa, Stripe), so you stay at PCI DSS (Payment Card Industry Data Security Standard) SAQ A, the simplest compliance level. The platform never holds customer funds (an existing project decision).
10. **Never use Twilio-type global SMS for Ethiopian OTP (One-Time Password).** It costs about $0.34 per SMS against about $0.03 locally. ([forbidden: Twilio for Ethiopian OTP](../recommendation/11-identity-auth/identity-auth-forbidden/twilio-for-ethiopian-otp.md))
11. **Owner accounts are protected.** 2FA (an authenticator app or passkey, not SMS) on GitHub, Cloudflare, Vercel, Render, Supabase, the payment providers, the domain and email. Recovery codes stored offline.
12. **Lawyer review before launch** of the terms, privacy policy, cookie notice, merchant agreement and refund policy.

> **✅ My recommendation:** treat these 12 rules as **launch gates**: if one is not met, the launch date moves. The three most often skipped are #1 (separate data), #4 (a *tested* restore) and #11 (2FA). Do those first, in week 1.

## Code fixes needed before real users, by level

The app's features are ready. A few runtime defects matter for production. The full list with file paths is in [`../real/01-current-app-requirements`](../real/01-current-app-requirements/README.md) (the P0 table). Which ones you need depends on the level:

| Fix (from real/01) | Zero / Low (one API server) | Middle (several servers) | High |
|---|---|---|---|
| Backups off the container disk (#12) | **Required** | Required | Required |
| `@sentry/nextjs` frontend errors (#11) | **Required** | Required | Required |
| Restrict image optimiser hosts (#9) | **Required** | Required | Required |
| Remove runtime public-bucket auto-create (#10) | **Required** | Required | Required |
| Redis TLS verification on, fail closed for revocation and rate limits (#4) | **Required** | Required | Required |
| Map tiles from a provider, not public OSM (#14) | **Required** (a free tier is enough) | Required | Required |
| Lighter first load (remove the intro video from every page) (#16) | **Strongly recommended** (Ethiopian mobile data) | Required | Required |
| Rate limits and presence in Redis (#1, #2) | Not needed yet | **Required** | Required |
| Schedulers only in a worker, one leader (#3) | Not needed yet (one process) | **Required** | Required |
| Socket.IO WebSocket-only, adapter always on (#5) | Recommended | **Required** | Required |
| Presigned direct uploads (#6) | Recommended | **Required** | Required |
| Call `api.nodbusiness.com` directly (#7), static/PPR pages (#8) | Optional | Recommended | Required |
| Amharic-capable search (#15) | Recommended | Recommended | Required |

When you ask for the build, these become separate, focused pull requests, each tested on staging first.

> **✅ My recommendation:** do the seven Level 1 "Required" fixes in **one focused sprint (about 1–2 weeks)**, in this order: backups off the container (#12) → `@sentry/nextjs` (#11) → Redis TLS and fail-closed (#4) → remove the public-bucket auto-create (#10) → restrict image hosts (#9) → map tiles (#14) → lighter first load (#16). Start the Level 2 fixes (#1, #2, #3, #5, #6) when daily users pass about **3,000**, so they are ready **before** you need a second server, not after.
