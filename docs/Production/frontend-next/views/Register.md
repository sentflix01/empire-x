# Register

## 1. What is this?

**Screen component (view layer).** Registration form (email/password/full name) -> verify-otp step when ?verify= is present; OTP input uses InputOTP slots; error states for 409 exists / weak password.

## 2. Why does it exist?

Registration form (email/password/full name) -> verify-otp step when ?verify= is present; OTP input uses InputOTP slots; error states for 409 exists / weak password.

## 3. What does it do?

# Register

> Registration form (email/password/full name) -> verify-otp step when ?verify= is present; OTP input uses InputOTP slots; error states for 409 exists / weak password.

## 4. What does it touch?

Inline references only — nothing external.

**Language (31 December 2026):** all text is in `auth`/`age` in `locales/en.json`. Known English sentences from the API are shown in the person's language by `lib/serverText.ts`; others stay as sent.
