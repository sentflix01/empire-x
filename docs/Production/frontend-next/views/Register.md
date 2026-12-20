# Register

## 1. What is this?

**Screen component (view layer).** Registration form (email/password/full name) -> verify-otp step when ?verify= is present; OTP input uses InputOTP slots; error states for 409 exists / weak password.

## 2. Why does it exist?

Registration form (email/password/full name) -> verify-otp step when ?verify= is present; OTP input uses InputOTP slots; error states for 409 exists / weak password.

## 3. What does it do?

Since audit NB-078 (Dec 2026) the server answers sign-up the same way whether or not the address has an account, so the code screen always opens. It says that an address that already has an account was emailed a note instead of a code, with a Sign in link. The old "This email already has an account" message is kept for a 409 from an older server.

# Register

> Registration form (email/password/full name) -> verify-otp step when ?verify= is present; OTP input uses InputOTP slots; error states for 409 exists / weak password.

## 4. What does it touch?

Inline references only — nothing external.
