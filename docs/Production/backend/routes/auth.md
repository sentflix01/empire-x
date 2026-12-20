# backend/routes/auth.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Authentication and account lifecycle: register with OTP email verification, verify/resend code, login (bcrypt + timing-equalized), Google OAuth linking, /me profile fetch, forgot/reset password (hashed single-use tokens), change password, refresh rotation, logout and logout-all.

## 3. What does it do?


### Endpoints (23)

| Method | Path | Auth | Line |
|---|---|---|---|
| `POST` | `/api/auth/register` | public | 240 |
| `POST` | `/api/auth/verify-otp` | public | 335 |
| `POST` | `/api/auth/resend-otp` | public | 427 |
| `POST` | `/api/auth/demo` | public | 464 |
| `POST` | `/api/auth/demo/exit` | public | 533 |
| `POST` | `/api/auth/demo/reset` | public | 553 |
| `POST` | `/api/auth/workspace` | auth | 571 |
| `POST` | `/api/auth/onboarding-mode` | public | 577 |
| `POST` | `/api/auth/login-code` | public | 593 |
| `POST` | `/api/auth/login-code/verify` | public | 621 |
| `POST` | `/api/auth/login` | public | 667 |
| `POST` | `/api/auth/mfa/verify` | public | 786 |
| `POST` | `/api/auth/google` | public | 849 |
| `GET` | `/api/auth/me` | auth | 1004 |
| `GET` | `/api/auth/me/export` | auth | 1049 |
| `DELETE` | `/api/auth/me` | auth | 1062 |
| `POST` | `/api/auth/forgot-password` | public | 1117 |
| `POST` | `/api/auth/reset-password` | public | 1153 |
| `PUT` | `/api/auth/update-name` | auth | 1204 |
| `PUT` | `/api/auth/change-password` | auth | 1226 |
| `POST` | `/api/auth/refresh` | public | 1265 |
| `POST` | `/api/auth/logout` | public | 1354 |
| `POST` | `/api/auth/logout-all` | auth | 1394 |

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
