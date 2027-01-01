# Login

## 1. What is this?

**Screen component (view layer).** Email/password login plus Google OAuth button; on success stores token in memory + nb_auth hint cookie and routes to /feed. Handles pendingVerification redirect to OTP.

## 2. Why does it exist?

Email/password login plus Google OAuth button; on success stores token in memory + nb_auth hint cookie and routes to /feed. Handles pendingVerification redirect to OTP.

## 3. What does it do?

# Login

> Email/password login plus Google OAuth button; on success stores token in memory + nb_auth hint cookie and routes to /feed. Handles pendingVerification redirect to OTP.

## 4. What does it touch?

Inline references only — nothing external.

**Language (31 December 2026):** all text is in `auth`/`age` in `locales/en.json`. Known English sentences from the API are shown in the person's language by `lib/serverText.ts`; others stay as sent.
