# Nodbusiness — Infrastructure Documentation

> Everything about how Nodbusiness runs, scales, costs, and stays alive.
> **Last updated:** 2026-12-09
> **Status:** Index. Each page states whether it is current or a plan/proposal.
> **Stack:** Render (backend) · Vercel (frontend) · Supabase Postgres + Storage · optional Upstash Redis · optional Cloudflare R2 · SMTP/Resend email

---

## Document Index

| File | Description | Read when |
|---|---|---|
| `CURRENT_STATE.md` | ⭐ What's running right now — tools, costs, env var status | Starting out / auditing |
| `LAUNCH_CHECKLIST.md` | ⭐ Every item to verify before real users | **Read this first** |
| `CLOUD_PROVIDERS.md` | Why Render/Vercel/Supabase — alternatives compared | Choosing providers |
| `CI_CD_PIPELINE.md` | Build → test → migrate → gated Render/Vercel deploys | DevOps setup |
| `COST_BREAKDOWN.md` | Monthly costs at every growth stage ($0 → $40K/month) | Planning budget |
| `SCALING_PLAN.md` | Exactly what to change at each user milestone | Adding capacity |
| `TIMELINE.md` | Month-by-month infrastructure roadmap | Planning ahead |
| `CAPACITY_PLANNING.md` | Exact numbers: req/sec, DB size, storage at each scale | Engineering decisions |
| `DATABASE_STRATEGY.md` | Supabase evolution: single → replicas → sharding | Database planning |
| `CDN_AND_STORAGE.md` | Supabase Storage (primary), optional R2, image optimization | File storage |
| `NETWORKING.md` | **Proposed** (not deployed): domains, DNS, Cloudflare proxy | Future domain setup |
| `SECURITY_HARDENING.md` | Security at every layer — OWASP, pen testing | Security review |
| `MONITORING_STACK.md` | **Proposed** (not deployed) monitoring stack; current: `../operations/MONITORING.md` | Future observability |
| `DISASTER_RECOVERY.md` | Backup, failover, RTO/RPO, contingency playbook | Incident response |
| `DEPLOYMENT_GUIDE.md` | Pointer: setup, deploy and rollback moved to `../operations/DEPLOYMENT.md` | — |
| `MIGRATION_GUIDE.md` | Safe database migration procedures | DB schema changes |
| `SCALABILITY_PLAN_GROWTH.md` | Architecture diagrams at each scale | System design |
| `SLO.md` | Service Level Objectives and error budgets | Reliability targets |

---

## Infrastructure Philosophy

1. **Free first, pay when metrics demand it** — The entire stack runs at $0 (except domain ~$1.50/month)
2. **Data is external, compute is disposable** — Supabase (database and storage) and Upstash are external; the Render service can be swapped in minutes
3. **Automate everything** — Every deploy is triggered by GitHub Actions; every alert fires to Telegram automatically
4. **Africa-first latency** — Render (Frankfurt) backend + Vercel's CDN for the frontend; an Africa-region edge is a future option
5. **Security by default** — TLS everywhere, parameterized SQL, Helmet.js headers
6. **No vendor lock-in** — All data is external (Supabase, Upstash, optional R2); migrating compute takes 30 minutes

---

## Quick Reference: What to Do Right Now

### Pre-Launch (This Week) 🔴

Full list: [LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md). Variables:
[../operations/ENVIRONMENT_VARIABLES.md](../operations/ENVIRONMENT_VARIABLES.md).

```bash
# 1. Storage — Supabase Storage is already the primary store (check /health → storage: supabase)
#    R2_* is optional (fallback and backup bucket only)

# 2. Sentry: SENTRY_DSN (Render), NEXT_PUBLIC_SENTRY_DSN (Vercel)

# 3. Push: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (Render); the frontend gets the key from the API

# 4. GitHub secrets: every row of ../operations/ENVIRONMENT_VARIABLES.md § GitHub Actions secrets
#    (DATABASE_URL = session pooler, port 5432)

# 5. Subscription billing webhooks:
#    Stripe → https://<api-host>/api/subscriptions/webhook (STRIPE_SUBSCRIPTION_WEBHOOK_SECRET)
#    Chapa  → https://<api-host>/api/subscriptions/webhook/chapa (CHAPA_WEBHOOK_SECRET)

# 6. Decide: Render Starter (no sleep), custom domain, edge proxy/WAF
```

### Monthly (Ongoing) 🟡

```bash
# Security audit
cd backend && npm audit --audit-level=high
cd frontend-next && npm audit --audit-level=high

# Performance check (Supabase Query Performance panel)
-- SELECT query, calls, mean_exec_time FROM pg_stat_statements ORDER BY mean_exec_time DESC LIMIT 10

# Cost review
# Check: Supabase dashboard (database, storage, egress), Upstash dashboard (commands), R2 if used

# Database size check
-- SELECT pg_size_pretty(pg_database_size(current_database())) AS db_size;

# Verify backups are running
-- SELECT value FROM app_settings WHERE key = 'last_database_backup';
```

---

## Current Infrastructure Stack (checked 2026-12-05)

```text
┌───────────────────────────────────────────────────────────────┐
│                         USERS                                 │
│             Browser / PWA / Android                           │
└───────────┬───────────────────────────────┬───────────────────┘
            │ HTTPS                         │ HTTPS
            ▼                               ▼
┌───────────────────────┐    ┌─────────────────────────────────┐
│   VERCEL (Hobby)      │    │   RENDER (web service, Docker)   │
│   Next.js 16          │───▶│   plan: free (sleeps at 15 min)  │
│   nodbusiness         │    │   Frankfurt                      │
│   .vercel.app         │    │   Node 22 · Express · Socket.IO  │
│   proxies /api        │    │   57 /api route modules          │
└───────────────────────┘    └───────────────┬─────────────────┘
                                             │
             ┌───────────────────────────────┼──────────────────┐
             ▼                               ▼                  ▼
   ┌──────────────────┐            ┌──────────────┐   ┌──────────────────┐
   │    SUPABASE      │            │   UPSTASH    │   │  CLOUDFLARE R2   │
   │  Postgres        │            │   Redis      │   │  optional:       │
   │  (eu-west-1)     │            │  (optional)  │   │  upload fallback │
   │  + Storage       │            │              │   │  + backup bucket │
   │  (primary files) │            │              │   │                  │
   └──────────────────┘            └──────────────┘   └──────────────────┘

Monitoring: Sentry · UptimeRobot · cron-job.org keep-alive · GitHub Actions
No Cloudflare proxy, Oracle VM or Coolify: that design (ADR-015) was never built.
```

---

## Cost Summary by Stage

| Stage | Users | Monthly cost | Revenue/month | Infra % |
|---|---|---|---|---|
| Pre-launch | 0 | $1.50 | $0 | N/A |
| Soft launch | 1K | $1.50–5 | ETB 15K+ | ~3% |
| Early growth | 10K | $30–70 | ETB 100K+ | ~5% |
| Growth | 50K | $190–215 | ETB 500K+ | ~3% |
| Scale | 200K | $1,040 | ETB 3M+ | ~4% |
| Enterprise | 1M+ | $15K–40K | ETB 15M+ | ~10–15% |

**Previous stack (Railway + Vercel Hobby) cost at Stage 0: $5–6/month with sleep-induced reliability problems and commercial ToS violations. New stack: $1.50/month, no sleep, no restrictions.**
