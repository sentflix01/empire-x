# backend/routes/mfa

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**Express API route module.** Newly added module — narrative pending curation.

Size: roughly 149 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~149
- API references:
  - `/api/auth/mfa`

## 4. What does it touch?

**Source:** `backend/routes/mfa.ts`

## Accounts with no password (27 Dec 2026, QA pass 3, T-24; owner: "Accept all four")

- `POST /api/auth/mfa/email-code` emails a 6-digit code to an account with no password (Google sign-in). It works for 10 minutes; a new one replaces the old; at most 5 are sent per hour (429 `EMAIL_CODE_LIMIT`). An account with a password gets 409 `PASSWORD_EXISTS`.
- `/setup` and `/disable` take `email_code` in place of `password` for those accounts (401 `EMAIL_CODE_INVALID` if wrong). Each code allows 5 tries, counted before the check, and works once. Only a salted SHA-256 hash of it is stored, as the key of a short-lived `auth_security_state` row (no migration).
- `/disable` checks the password or emailed code first, so a wrong one never uses up a recovery code; the emailed code is used up only when the whole turn-off succeeds.
- `/disable` and `/recovery-codes` count each try before checking it: after 5 in 15 minutes they answer 429 `MFA_LOCKED`, even for the right codes.
