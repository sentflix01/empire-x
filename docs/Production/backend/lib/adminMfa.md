# backend/lib/adminMfa

> **Last updated:** 2026-12-30

## 1. What is this?

**Shared backend library.** The rule for who may use admin powers.

## 2. Why does it exist?

Admins must use two-factor sign-in in production (audit F-017). Routes that let an admin past an owner check used to look at the role only (audit NB-505, NB-574).

## 3. What does it do?

- `adminMfaRequired()`: on by default in production; `ADMIN_MFA_REQUIRED` overrides it.
- `isAdminWithMfa(user)`: true for an admin who has two-factor sign-in on, where it is required. `backend/__tests__/adminTwoFactorChecks.test.ts` refuses a bare role check in routes and libraries.

## 4. What does it touch?

Source: `backend/lib/adminMfa.ts`. Used by `index.ts`, `middleware/auth.ts`, `routes/mfa.ts` and every route where an admin may act for an owner.
