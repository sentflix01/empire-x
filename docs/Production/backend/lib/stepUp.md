# backend/lib/stepUp

## 1. What is this?

**Shared backend library.** "Confirm it is you" before money moves: signs and checks step-up tokens, and the `requireStepUp` middleware (audit NB-315, NB-575, 2026-12-20).

## 2. Why does it exist?

A signed-in session alone could withdraw wallet money or change the account buyers pay a seller. A stolen or left-open session could redirect a seller's income. Banks, marketplaces and GitHub ("sudo mode") ask for the password or a second factor again for such changes (OWASP ASVS 5.0, re-authentication for sensitive actions).

## 3. What does it do?

- `signStepUpToken(userId, method)`: a JWT (`type: step_up`, audience `nodbusiness-step-up`) valid 10 minutes (`STEP_UP_TTL_SECONDS`).
- `stepUpValid(token, userId)`: true only for a live token of that user.
- `requireStepUp`: after `requireAuth`; reads `X-Step-Up-Token`; answers `403 { code: 'STEP_UP_REQUIRED' }` otherwise. Demo accounts pass (they hold no real money).
- The token is issued by `routes/auth.ts`:
  - `GET /api/auth/step-up` → `{ method }`: `totp` when two-step sign-in is on, else `password`, else `email_code` (accounts that only use Google).
  - `POST /api/auth/step-up/email-code` → emails a 6-digit code (10 minutes; 3 per 15 minutes; stored hashed in `users.otp_code`, the column the emailed sign-in code uses).
  - `POST /api/auth/step-up` with `{ password }` or `{ code }` → `{ step_up_token, expires_in }`. Five wrong answers lock it for 15 minutes (`429 STEP_UP_LOCKED`).

Used by `POST /api/wallet/withdraw` and the payment-account writes in `routes/businesses.ts`.

## 4. What does it touch?

**Source:** `backend/lib/stepUp.ts`. **Frontend:** `frontend-next/lib/stepUp.ts`, `frontend-next/components/auth/StepUpDialog.tsx`.
