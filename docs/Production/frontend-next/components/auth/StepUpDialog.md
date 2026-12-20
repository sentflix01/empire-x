# frontend-next/components/auth/StepUpDialog

## 1. What is this?

**React component.** The "Confirm it is you" dialog (audit NB-315, NB-575), mounted once in `app/providers.tsx`.

## 2. Why does it exist?

Withdrawals and payment-account changes need a fresh confirmation (`lib/stepUp.ts`).

## 3. What does it do?

When `withStepUp` asks, it opens, reads `GET /api/auth/step-up` for the method, and shows a labelled field for the password, the authenticator or recovery code, or (after **Email me a code**) the emailed code. It posts to `POST /api/auth/step-up` and hands the token back. Errors are announced (`role="alert"`) and tied to the field (`aria-describedby`). Cancel or closing the dialog resolves nothing, so the action stops quietly. Strings are in `locales/en.json` under `stepUp`.

## 4. What does it touch?

**Source:** `frontend-next/components/auth/StepUpDialog.tsx`. **Test:** `test/stepUp.test.tsx`.
