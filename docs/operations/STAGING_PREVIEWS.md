# Previews, production and a staging backend

> **Last updated:** 2026-12-22 (ready blueprint, free limits, order of steps; NB-096); 2026-12-09
> **Owner:** Project owner (Vercel, Render and Supabase dashboards)

## The two addresses

| | Preview | Production |
|---|---|---|
| Example | `nodbusiness-git-<branch>-sentflixs-projects.vercel.app` | `nodbusiness.vercel.app` |
| Built from | A pull request's branch, on every push | `main`, on every merge |
| Used by | The owner and reviewers, before merging | Real users |
| Indexed by search engines | No | Yes |

The preview name is Vercel's pattern: project, `git`, the branch name
(shortened, with a code added when it is long), then the Vercel team.

## What a preview can do today

`NEXT_PUBLIC_API_BASE_URL` is set for **all** Vercel environments
([ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md)), so a preview's
frontend calls the **production backend and database**. The production
backend trusts browser requests only from the origins in `FRONTEND_URL`
(`render.yaml`: `https://nodbusiness.vercel.app`; `backend/lib/corsOrigins.ts`).
Unless the Render dashboard adds more, a preview therefore:

- shows signed-out pages (landing, public websites, marketplace) with real data;
- **cannot sign in**: the browser blocks the API calls, and
  `/api/auth/refresh` refuses the preview's origin;
- runs the PR's frontend against production's **current** backend, so
  backend changes in the PR (new endpoints, new tables) are missing there.

Do not add a preview origin to production's `FRONTEND_URL` to get sign-in
working: the preview would then read and change real users' data, and a
wildcard on `vercel.app` can be matched by projects other people create.

## Free limits that decide how staging is set up (checked 2026-12-22)

| Limit | What it means here |
|---|---|
| Render: 750 free hours a month **per workspace**. When they are used up, **all** free services in it are suspended until the next month | Production is kept awake and uses up to 744 hours. A staging service in the same workspace could take production offline. **Put staging in its own free workspace** (one person may have up to five) and add no keep-awake ping |
| Supabase: two active free projects **per person**, counted over every organisation they own or administer | Production is one. If the demo database is a second, pause a project first, or let another team member own staging |
| Supabase pauses a free project after about a week without use | Open it in the dashboard to wake it before a test round |

**Order:** 1. staging database → 2. migrations → 3. branch `staging` → 4. Render workspace and blueprint → 5. Vercel
(Preview address) → 6. the isolation check at the end. Until step 5, nothing changes for anybody.

`render.staging.yaml` in the repository holds all settings for step 4. Render ignores it until you choose it.
Checked in Vercel on 2026-12-22 (names only): `NEXT_PUBLIC_API_BASE_URL` still applies to all environments, so previews
still talk to production.

## A staging backend for previews

To try a whole change, sign-in and backend included, on test data only:

### 1. Staging database

1. Create a second Supabase project, for example `nodbusiness-staging`
   (free tier). Never point staging at the production database.
2. Copy its transaction-pooler connection string (port 6543), as for
   production in `render.yaml`.
3. From `backend/`, apply the migrations:

   ```bash
   DATABASE_URL='<staging connection string>' node db/migrate-all.js
   ```

### 2. Staging backend on Render

**With the blueprint (recommended):** in the **staging** workspace choose New → Blueprint → this repository, branch
`staging`, and type `render.staging.yaml` in **Blueprint Path**. Render makes new secrets itself and asks for the
database, email and storage values; it asks only this first time. It deploys each commit on `staging` after its checks pass.

**By hand:**

1. Render → **New** → **Web Service** → this repository, Docker,
   Dockerfile `./backend/Dockerfile`, context `./backend`, health check
   `/livez`. Name it `nodbusiness-backend-staging`.
2. Branch: the branch you want to test (or a long-lived `staging` branch you
   merge PR branches into). Turn auto-deploy on for this service only;
   production keeps `autoDeployTrigger: 'off'`.
3. Environment, with **new** values, never production's:

   | Variable | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `DATABASE_URL` | the staging connection string |
   | `JWT_SECRET`, `OTP_SALT`, `JOBS_SECRET` | newly generated |
   | `FRONTEND_URL` | the preview origin(s) to trust, comma-separated (see below) |
   | `ADMIN_MFA_REQUIRED` | `false`, if test admins should skip two-step sign-in |
   | Payment keys | Chapa **test** keys only, or leave unset |
   | Email | a real provider, see [Email on staging](#email-on-staging) |

   `FRONTEND_URL` can name one preview exactly, or match all of this
   project's branch previews with
   `https://nodbusiness-git-*-sentflixs-projects.vercel.app` (`*` stays
   inside one host label). Because anyone can create a Vercel project whose
   address matches that pattern, use it only on staging, where every
   account and record is test data.

4. Re-run the migrations (step 1.3) whenever the branch adds one, before
   or right after its deploy.

### Email on staging

Staging runs with `NODE_ENV=production`, so the mailer **never** falls back
to printing messages and never logs sign-up codes: with no provider, sign-up
and password reset fail with 503 `OTP_DELIVERY_FAILED` (audit NB-019,
`backend/utils/mailer.ts`). Do not set `NODE_ENV=development` on staging to
work around it: that also turns off production security checks. Pick one
(free) provider:

| Option | Set on the staging service | Good for | Limits |
|---|---|---|---|
| **Separate Gmail account + App Password** (recommended) | `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_SECURE=false`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Testers receive real codes in their own test inboxes; same transport as production | Gmail sending limits (a few hundred a day); needs 2-step verification on that account. Never reuse production's account |
| Email-capture sandbox (e.g. Mailtrap Email Sandbox free) | its SMTP host, port, user and password from the inbox settings | Nothing reaches a real inbox; testers read codes in the shared sandbox | About 50 test emails a month on the free plan |
| Resend free key | `RESEND_API_KEY`, `EMAIL_FROM` on a verified domain | Production clone with its own domain | Without a verified domain Resend only delivers to the account owner's address |

Which one staging uses is an owner choice (DECISIONS 2026-12-09 "Staging
email", Proposed). Check `/health` as an admin: `services.email` must be
`smtp` or `resend`, not `misconfigured`.

### 3. Point previews at staging in Vercel

1. Vercel → `nodbusiness` → **Settings** → **Environment Variables** →
   `NEXT_PUBLIC_API_BASE_URL`.
2. Change the existing entry from all environments to **Production** only.
   Its value stays the production backend URL.
3. Add a second entry for **Preview** only, with the staging backend URL
   (`https://nodbusiness-backend-staging.onrender.com` or what Render gives).
4. Redeploy the preview: the value is built into the JavaScript at build time.

Google sign-in does not work on previews (Google needs each exact origin);
use email sign-in with test accounts. The free Render plan sleeps after 15
minutes, so the first request after a pause is slow.

### Check that it is isolated

On the preview, open DevTools → Network: API calls must go to the staging
host. Create an account on the preview; it must not exist on production.
