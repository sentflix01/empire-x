# Nodbusiness — Deployment Guide (moved)

> **Last updated:** 2026-12-09
> **Status:** Pointer. This guide repeated the setup procedure and had drifted
> from the real configuration (audit NB-016, NB-019, NB-159): wrong Node.js
> version, R2 instead of Supabase Storage, dead variables, "leave Resend unset"
> for a production-mode server.

What moved where:

| Former part | Now in |
|---|---|
| Pre-flight accounts, generate secrets | [docs/operations/DEPLOYMENT.md § 7](../operations/DEPLOYMENT.md#7-first-time-setup-new-environment-or-the-production-clone) (intro) |
| Parts 1–11: Supabase, Upstash, Storage, email, Sentry, Render, Google OAuth, billing webhooks, Vercel, GitHub secrets | [DEPLOYMENT.md § 7](../operations/DEPLOYMENT.md#7-first-time-setup-new-environment-or-the-production-clone) steps 1–10; values in [ENVIRONMENT_VARIABLES.md](../operations/ENVIRONMENT_VARIABLES.md) |
| Parts 12–13: smoke test, end-to-end verification | DEPLOYMENT.md § 7 step 13 |
| Quick reference of all values | [ENVIRONMENT_VARIABLES.md](../operations/ENVIRONMENT_VARIABLES.md) |
| Troubleshooting | DEPLOYMENT.md § 8 |

> **Security note (2026-10-15):** earlier versions of this guide and of the
> root `DEPLOYMENT_VARIABLES.md` published concrete secret values. They remain
> in git history. If any of them was ever used in an environment, rotate it
> (a new `JWT_SECRET` signs everyone out; a new `EXTERNAL_API_ENCRYPTION_KEY`
> requires re-entering stored external-API credentials; new VAPID keys require
> users to re-enable push).
