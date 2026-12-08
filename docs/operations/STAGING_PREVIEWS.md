# Previews, production and a staging backend

> **Last updated:** 2026-12-08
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

1. Render → **New** → **Web Service** → this repository, Docker,
   Dockerfile `./backend/Dockerfile`, context `./backend`, health check
   `/health`. Name it `nodbusiness-backend-staging`.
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
   | Email | leave `RESEND_API_KEY` unset to log emails instead of sending |

   `FRONTEND_URL` can name one preview exactly, or match all of this
   project's branch previews with
   `https://nodbusiness-git-*-sentflixs-projects.vercel.app` (`*` stays
   inside one host label). Because anyone can create a Vercel project whose
   address matches that pattern, use it only on staging, where every
   account and record is test data.

4. Re-run the migrations (step 1.3) whenever the branch adds one, before
   or right after its deploy.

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
