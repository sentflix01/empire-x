# ResetPassword

## 1. What is this?

**Screen component (view layer).** Landing for reset links (?token=): validates and posts new password to reset-password endpoint, then routes to login.

## 2. Why does it exist?

Landing for reset links (?token=): validates and posts new password to reset-password endpoint, then routes to login.

## 3. What does it do?

# ResetPassword

> Landing for reset links (?token=): validates and posts new password to reset-password endpoint, then routes to login.

## 4. What does it touch?

Inline references only — nothing external.

**Language (31 December 2026):** all text is in `auth`/`age` in `locales/en.json`. Known English sentences from the API are shown in the person's language by `lib/serverText.ts`; others stay as sent.

**Wrong or expired link (1 January 2027):** the error shows a "Request a new link" link to `/forgot-password`. Other errors, such as a password that is too short, do not.
