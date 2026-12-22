# Nodbusiness — Vercel Setup Guide

> **Last updated:** 2026-12-22 (Git deploys for main turned off, audit NB-282, NB-343); 2026-12-09
> **Current live URL:** https://nodbusiness.vercel.app
> **Project:** `nodbusiness` on Vercel Hobby (free)

---

## Current Setup

| Field | Value |
|---|---|
| Project name | `nodbusiness` |
| Account | The owner's Vercel account (see the Vercel dashboard; not recorded here) |
| Plan | Hobby (Free) |
| Repository | `sentflix01/empire-x` |
| Root directory | `frontend-next` |
| Framework | Next.js 16 (SSR — not static export) |
| Production URL | https://nodbusiness.vercel.app |
| Branch | `main` |
| Node.js version | 22.x (project decision 2026-11-13; confirm in Vercel → Settings → General → Node.js Version) |

---

## Environment Variables (Currently Set)

| Variable | Environment | Notes |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Production | `https://nodbusiness-backend-9psf.onrender.com` |
| `NEXT_PUBLIC_APP_URL` | Production | `https://nodbusiness.vercel.app` |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | All | Google OAuth client ID |
| `NEXT_PUBLIC_SENTRY_DSN` | All | Sentry frontend DSN |

`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `NEXT_PUBLIC_APP_VERSION`, `NEXT_PUBLIC_CHAPA_PUBLIC_KEY` and
`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` were listed here before, but no frontend code reads them
(the push key comes from the backend). **Owner action:** remove them from the Vercel project.

---

## How Deploys Work

**Automatic:** after CI passes on a push to `main` that changes files in `frontend-next/`, the GitHub Actions `deploy.yml` workflow deploys it with the Vercel CLI, after the migrations and after the new backend is live on Render (audit NB-343). The push itself does not deploy: `frontend-next/vercel.json` turns off Vercel's own Git deployments for `main` (`git.deploymentEnabled`). Keep that file. Without it, Vercel also deploys every merge straight to production, before CI and the migrations, and each merge uses two of the 100 deployments a day on the free plan.

**Correction (2026-12-21, audit NB-282):** the Vercel Git integration **is connected**. Until this date every push to
`main` also built a production deployment on Vercel within seconds (shown in Vercel with branch `main`), before the
migrations and the backend; the workflow's CLI deploy followed later (shown with branch `HEAD`). Seen read-only on
21 Dec 2026: commit `5e715a7` was deployed to production twice, once per path. Since this change
`frontend-next/vercel.json` sets `git.deploymentEnabled: { "main": false }`, so a push to `main` no longer deploys and
`deploy.yml` is the only production deploy. It applies from the commit that adds the file onward. Branch and pull
request previews are still built by the Git integration.

**Preview deployments:** Every PR (and every pushed branch) automatically gets a preview URL at `nodbusiness-git-BRANCH-<team-slug>.vercel.app`. Previews call the production backend, which does not trust their origin, so they cannot sign in; see [STAGING_PREVIEWS.md](STAGING_PREVIEWS.md) for what they can do and how to give them a staging backend.

**Deployment in CI:** `deploy.yml` runs `vercel build --prod`, then
`vercel deploy --prebuilt --prod`. Pipeline, manual deploys and rollback:
[DEPLOYMENT.md](DEPLOYMENT.md).

---

## Multiple Domains Explained

Every deployment gets 3 URLs — all are normal Vercel behavior:

| URL | What it is |
|---|---|
| `nodbusiness.vercel.app` | Permanent production URL — always use this |
| `nodbusiness-git-main-<team-slug>.vercel.app` | Auto-generated branch URL — follows latest main |
| `nodbusiness-HASH-<team-slug>.vercel.app` | Unique URL for a specific deployment — frozen in time |

Only `nodbusiness.vercel.app` matters for users.

---

## Rollback

Moved to [DEPLOYMENT.md § 5b](DEPLOYMENT.md#5b-frontend--vercel-instant-rollback):
Instant Rollback (on Hobby, to the previous production deployment only), and
**Undo Rollback** afterwards, or new deploys never go live.

---

## Adding a Custom Domain (When Ready)

1. Purchase domain (e.g., `nodbusiness.app`)
2. Vercel → nodbusiness → **Settings** → **Domains** → Add domain
3. Follow DNS instructions (add CNAME or A record at registrar)
4. SSL is auto-provisioned within minutes
5. Update env vars:
   - Vercel: `NEXT_PUBLIC_APP_URL` → `https://nodbusiness.app`
   - Render: `FRONTEND_URL` → `https://nodbusiness.app`
   - Google OAuth: Add `https://nodbusiness.app` to authorized origins

---

## Build Settings

The frontend uses **SSR mode** (not static export). This is important:
- No `output: 'export'` in `next.config.ts`
- Vercel handles SSR natively — no special config needed
- `next build` produces a `.next/` directory (not `out/`)

**Build command:** `next build` (via `npm run build`)
**Output directory:** `.next` (Vercel auto-detects)

---

## Important: Vercel Hobby ToS

Vercel Hobby is for **non-commercial, personal use only**. This means:
- ✅ OK for development, testing, demos
- ✅ OK for beta testing with invited users
- ❌ Not OK for accepting real payments from real users

**Upgrade to Vercel Pro ($20/mo) before:**
- Going live with Stripe/Chapa payments
- Accepting paying subscribers

---

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Build fails with "Module not found" | Dependency issue | Run `npm ci --legacy-peer-deps` locally, fix error |
| "Git information retrieval failed" | Redeploying an old commit that lost its ref | Re-run the *Nodbusiness Deploy* workflow for a current commit ([DEPLOYMENT.md § 3](DEPLOYMENT.md#3-manual-deploys-exception-only)); never push to `main` just to deploy |
| API calls fail with CORS error | `NEXT_PUBLIC_API_BASE_URL` wrong | Update to current Render URL, redeploy |
| OAuth login fails | Render backend sleeping on first request | cron-job.org keep-alive prevents this — ensure it's running |
| Env var not taking effect | `NEXT_PUBLIC_*` baked at build time | Must redeploy frontend after changing any `NEXT_PUBLIC_*` var |
| Two deployments per push | Old duplicate project still connected | Was resolved — only `nodbusiness` project is now active |
