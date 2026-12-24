# frontend-next/lib/stepUp

## 1. What is this?

**Shared frontend library.** `withStepUp(run)` runs a request that may need "confirm it is you" (audit NB-315, NB-575).

## 2. Why does it exist?

The backend answers `403 STEP_UP_REQUIRED` to a withdrawal or a payment-account change without a fresh confirmation (`backend/lib/stepUp.ts`).

## 3. What does it do?

`withStepUp(run)` calls `run(headers)`. On `STEP_UP_REQUIRED` it opens the dialog registered by `components/auth/StepUpDialog.tsx`, then calls `run` once more with `X-Step-Up-Token`. The token is kept in memory only, for its 10 minutes, so several changes in a row need one confirmation. If the person cancels, it rejects with `StepUpCancelled`, which callers do not show as an error. `clearStepUp()` forgets the token.

## 4. What does it touch?

**Source:** `frontend-next/lib/stepUp.ts`. **Used by:** `views/Wallet.tsx`, `components/business/PaymentAccountsManager.tsx`. **Test:** `test/stepUp.test.tsx`.
