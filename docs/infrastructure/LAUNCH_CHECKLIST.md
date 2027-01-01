# Nodbusiness — Production Launch Checklist

> Every item that must be checked before real users and real money flow through the platform.
> Work through this list top-to-bottom before announcing public launch.
> **Last updated:** 2027-01-01 (phone sign-in; the rest 2026-12-09)
> **Status:** Checklist for the live stack (items are open until ticked).
> **Stack:** Render (backend) · Vercel (frontend) · Supabase Postgres + Storage · optional Upstash Redis · SMTP/Resend email

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| API | Application Programming Interface |
| JWT | JSON Web Token |
| HTTPS | HyperText Transfer Protocol Secure |
| TLS | Transport Layer Security |
| CDN | Content Delivery Network |
| DNS | Domain Name System |
| SSL | Secure Sockets Layer |
| R2 | Cloudflare R2 — object storage |
| VAPID | Voluntary Application Server Identification — Web Push keys |
| KYC | Know Your Customer |
| AML | Anti-Money Laundering |
| GDPR | General Data Protection Regulation |
| DB | Database |
| CI/CD | Continuous Integration / Continuous Delivery |
| WAF | Web Application Firewall |
| MFA | Multi-Factor Authentication |
| VM | Virtual Machine |

---

## 🔴 CRITICAL — Must Complete Before First Real User

> Rewritten 2026-12-05 for the stack actually in use (Render, Vercel,
> Supabase). The earlier Oracle Cloud + Coolify + Cloudflare Pages checklist
> described a stack that was never built (ADR-015, superseded by ADR-016).
> Nodbusiness never holds buyer money: orders are paid to the seller directly;
> Stripe and Chapa only bill business subscriptions.

### Infrastructure (Render + Vercel)
- [ ] Render web service from `render.yaml` (Docker, `backend/Dockerfile`), health check `/health` green
- [ ] All backend env vars set in the Render dashboard (see `docs/operations/ENVIRONMENT_VARIABLES.md`)
- [ ] Render plan decided: `free` sleeps after 15 min; Starter for always-on before launch
- [ ] Vercel project with root `frontend-next`, env vars from `ENVIRONMENT_VARIABLES.md` (frontend section)
- [ ] GitHub secrets set for `deploy.yml` (`DATABASE_URL`, `RENDER_DEPLOY_HOOK_URL`, `VERCEL_TOKEN`, …) and `JOBS_SECRET` for `scheduled-jobs.yml`
- [ ] Test deploy: merge to `main` → CI green → `Nodbusiness Deploy` runs migrations, deploys both, health checks pass

### File Storage (Supabase Storage)
- [ ] Supabase Storage bucket for uploads exists; `SUPABASE_API_URL`/`SUPABASE_URL`, `SUPABASE_STORAGE_KEY`, `SUPABASE_BUCKET` set in Render
- [ ] Private bucket for payment receipts configured (`lib/privateReceipts.ts`)
- [ ] `/health` reports storage `supabase`
- [ ] Test: upload a profile photo and a product image → both display; redeploy → still served (not local disk)
- [ ] Optional: Cloudflare R2 (`R2_*`) only as fallback or for backups

### Subscription billing — Stripe (USD plans)
- [ ] Stripe account verified for live payments; `STRIPE_SECRET_KEY` set
- [ ] Webhook endpoint `https://<api-host>/api/subscriptions/webhook` with events
  `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`,
  `invoice.paid`, `invoice.payment_failed`
- [ ] `STRIPE_SUBSCRIPTION_WEBHOOK_SECRET` set
- [ ] Test: subscribe a business with a test card → plan becomes active

### Subscription billing — Chapa (ETB plans)
- [ ] Chapa business account approved; live `CHAPA_SECRET_KEY` set
- [ ] Webhook URL `https://<api-host>/api/subscriptions/webhook/chapa`; `CHAPA_WEBHOOK_SECRET` set to the same secret
- [ ] `API_URL` set to the public backend URL (used for the Chapa callback)
- [ ] Test: pay an ETB plan → plan becomes active; a tampered webhook gets 401

### Direct orders (buyer pays seller)
- [ ] Test: seller adds a payment account ("Payment accounts"), publishes a showroom
- [ ] Test: guest places an order → order link email → "I've paid" → seller confirms → `paid`
- [ ] Test: seller rejects a reported payment → back to `awaiting_payment`; unpaid order expires after 7 days

### Error Monitoring (Sentry)
- [ ] Sentry projects for backend and frontend; `SENTRY_DSN` (Render) and `NEXT_PUBLIC_SENTRY_DSN` (Vercel)
- [ ] Trigger a test error → visible in Sentry; alert rule set

### Authentication Security
- [ ] `JWT_SECRET` is 64+ random hex characters and lives only in Render env vars
- [ ] `OTP_SALT` set (the server refuses to start in production without it)
- [ ] Admin accounts use MFA (`ADMIN_MFA_REQUIRED`)
- [ ] Verify banned users cannot log in; admin routes reject non-admins

---

## 🟡 HIGH — Complete Before First 100 Users

### Domain & TLS
- [ ] Decide on a custom domain (none is live; current hosts are `*.onrender.com` and `*.vercel.app`)
- [ ] If added: point it at Vercel/Render, update `FRONTEND_URL`, `API_URL`, Google OAuth origins and webhook URLs
- [ ] HTTPS only; HSTS header present (Helmet)

### Email
- [ ] Live provider confirmed (`/health` → `services.email`: `smtp` or `resend`, never `console`/`misconfigured`)
- [ ] With a custom domain: SPF, DKIM and DMARC records for the sending provider
- [ ] Test: sign-up OTP, password reset and order emails arrive in the inbox

### Phone sign-in (optional; off until done)
- [ ] Telegram and WhatsApp set up and tested as in `docs/operations/PHONE_SIGN_IN.md`
- [ ] A lawyer has read the privacy text on Telegram, Meta and the sign-in number
- [ ] Emails reach people first: an added email is the only way back in for someone who loses their phone

### Push Notifications
- [ ] VAPID keys generated; `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` in Render (the frontend gets the public key from the API)
- [ ] Test: a message and a new order produce push notifications

### Redis (optional)
- [ ] Decide: Upstash `REDIS_URL` for shared rate-limit counts, revocation cache, queues and the Socket.IO adapter — required before running more than one backend instance
- [ ] If set: leave `REDIS_TLS_REJECT_UNAUTHORIZED` unset (certificates are verified by default; `false` turns verification off)

### Monitoring
- [ ] UptimeRobot monitor on `/health` with email alerts; cron-job.org keep-alive (free plan only)
- [ ] `supabase-keepalive.yml` enabled with its `DATABASE_URL` secret; run it once manually

---

## 🟢 IMPORTANT — Complete Before First 1,000 Users

### Performance
- [ ] Enable Supabase Supavisor pooling: switch app `DATABASE_URL` to pooler URL (port 6543)
  - Keep direct URL (port 5432) only for migrations and pg_dump
- [ ] Run `EXPLAIN ANALYZE` on 5 most common queries — no seq scans on large tables
- [ ] Feed load time: < 1 second on 4G connection
- [ ] Product listing load time: < 800ms
- [ ] Image load time: < 500ms (Supabase Storage / Next.js image optimisation)

### Security
- [ ] Run `npm audit --audit-level=high` in backend → 0 high/critical issues
- [ ] Run `npm audit --audit-level=high` in frontend → 0 high/critical issues
- [ ] Check security headers at securityheaders.com → Score B or higher
- [ ] Decide on an edge proxy / WAF in front of the API (none today; see THREAT_MODEL "DDoS")

### Content & Legal
- [ ] Terms of Service published at `/terms`
- [ ] Privacy Policy published at `/privacy`
- [ ] Content Policy linked in footer
- [ ] Cookie notice displayed to new visitors
- [ ] Contact email functional (`contact@yourdomain.com`)

### Admin Panel
- [ ] Admin account created (your account with `role=admin` in DB)
- [ ] Verify admin panel accessible at `/admin`
- [ ] Verify non-admin cannot access `/admin`
- [ ] Test ban/unban flow
- [ ] Test content removal flow

---

## 🔵 BEFORE MARKETING LAUNCH

### Performance Benchmarks (Must Pass)
- [ ] Load test: 100 concurrent users for 5 minutes → error rate < 0.5%
- [ ] Load test: 20 concurrent checkouts for 2 minutes → all succeed
- [ ] Lighthouse score: Performance ≥ 80 on mobile
- [ ] Lighthouse score: Accessibility ≥ 85
- [ ] Core Web Vitals: LCP < 2.5s, FID < 100ms, CLS < 0.1

### Mobile Experience
- [ ] Install PWA on Android Chrome → opens correctly
- [ ] Push notifications work on Android
- [ ] All pages render correctly at 375px width (iPhone SE)
- [ ] Chat room input not covered by keyboard on mobile

### Critical User Flows (Full End-to-End Test)
- [ ] Register → OTP → Onboarding → Feed (works, < 3 min)
- [ ] Create business → create showroom → publish → share link → view as visitor
- [ ] List product → add to cart → checkout via Chapa → order in Orders page
- [ ] List product → add to cart → checkout via Stripe → order in Orders page
- [ ] Seller receives order → marks processing → marks delivered → buyer leaves review
- [ ] Send a message → recipient gets push notification → replies → real-time delivery
- [ ] Post with hashtag → appears in hashtag feed
- [ ] Follow a user → see their posts in Following tab

---

## Final Pre-Launch Sign-Off

| Check | Verified by | Date |
|---|---|---|
| All 🔴 Critical items complete | | |
| All 🟡 High items complete | | |
| Render plan, env vars and webhooks verified | | |
| Full end-to-end test passed | | |
| Load test passed | | |
| Security review complete | | |
| Legal review complete | | |
| At least 10 real sellers ready | | |
| **APPROVED TO LAUNCH** | | |

---

## Post-Launch (First 48 Hours)

```text
Hour 0–2:   Announce to first 50 users (close network)
Hour 2–6:   Monitor Sentry for new errors — fix immediately
Hour 6–12:  Check Render service CPU/RAM and restarts — normal?
Hour 12–24: Check direct-order confirmations and subscription payments
Hour 24–48: Check D1 retention — how many users came back?

Keep team on standby for first 48 hours.
Have rollback ready: Render → Deploys → previous → Rollback; Vercel → Deployments → Promote previous.
Feature flags: set FF_<NAME>=false in Render (restart) to disable a feature without a code change.
```
