# backend/routes/auth.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Authentication and account lifecycle: register with OTP email verification, verify/resend code, login (bcrypt + timing-equalized), Google OAuth linking, /me profile fetch, forgot/reset password (hashed single-use tokens), change password, refresh rotation, logout and logout-all.

## 3. What does it do?

Since audit Medium batch 8 (Dec 2026):
- **Sign-up** (NB-078): an address that already has an account (verified, suspended or never verified) gets the same `201` answer as a new one. A verified or suspended account is not changed, and its owner is emailed at most once an hour; a never-verified one gets a new code as before.
- **Refresh** (NB-079): each refresh token carries its sign-in session (`fam`) and sign-in time (`auth_time`). A token works once, checked and marked in one statement. A token used again more than 60 s after its first use revokes every token of that sign-in and is audit-logged (`auth.refresh_token_reused`). A sign-in lasts at most 30 days (`SESSION_ABSOLUTE_LIFETIME_SECONDS`), then `401 SESSION_EXPIRED`.


### Endpoints (23)

| Method | Path | Auth | Line |
|---|---|---|---|
| `POST` | `/api/auth/register` | public | 334 |
| `POST` | `/api/auth/verify-otp` | public | 445 |
| `POST` | `/api/auth/resend-otp` | public | 521 |
| `POST` | `/api/auth/demo` | public | 558 |
| `POST` | `/api/auth/demo/exit` | public | 627 |
| `POST` | `/api/auth/demo/reset` | public | 647 |
| `POST` | `/api/auth/workspace` | auth | 665 |
| `POST` | `/api/auth/onboarding-mode` | public | 671 |
| `POST` | `/api/auth/login-code` | public | 742 |
| `POST` | `/api/auth/login-code/verify` | public | 776 |
| `POST` | `/api/auth/login` | public | 830 |
| `POST` | `/api/auth/mfa/verify` | public | 956 |
| `POST` | `/api/auth/google` | public | 1149 |
| `GET` | `/api/auth/me` | auth | 1465 |
| `GET` | `/api/auth/me/export` | auth | 1514 |
| `DELETE` | `/api/auth/me` | auth | 1527 |
| `POST` | `/api/auth/forgot-password` | public | 1586 |
| `POST` | `/api/auth/reset-password` | public | 1622 |
| `PUT` | `/api/auth/update-name` | auth | 1673 |
| `PUT` | `/api/auth/change-password` | auth | 1695 |
| `POST` | `/api/auth/refresh` | public | 1734 |
| `POST` | `/api/auth/logout` | public | 1859 |
| `POST` | `/api/auth/logout-all` | auth | 1899 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.

## Sign-in safety (audit 2026-12-18, Medium batch 5)

- **verify-otp** (NB-375): an unknown address, no code, an expired code and a wrong code get the same `400` answer; attempts are counted for every address.
- **Login lockout** (NB-375): five wrong passwords lock the address for that network (a hash of the IP) for 15 minutes; twenty from anywhere lock it everywhere and email the owner an alert (no link). Unknown addresses are counted and locked the same way. A suspended account is reported (`403`) only after the right password.
- **Google nonce** (NB-330): `POST /api/auth/google/nonce` issues a one-time nonce (10 minutes, stored as a hash). `POST /api/auth/google` with `{ id_token, nonce }` accepts the token only when it carries that nonce and the nonce is unused; otherwise `401 GOOGLE_NONCE_INVALID`. `GOOGLE_NONCE_REQUIRED=false` accepts tokens without a nonce, for a short overlap with an older frontend.
- **Step-up** (NB-315, NB-575, 2026-12-20): `GET /api/auth/step-up`, `POST /api/auth/step-up/email-code` and `POST /api/auth/step-up` issue the 10-minute "confirm it is you" token. See `lib/stepUp.md`.
