# utils/mailer.ts - Transactional Email

## 1. What is this?

**Shared utility.** Gmail API first (`utils/gmail.ts`), then Resend, then SMTP (nodemailer), console output last (dev prints OTP in yellow).

## 2. Why does it exist?

Gmail API first (`utils/gmail.ts`), then Resend, then SMTP (nodemailer), console output last (dev prints OTP in yellow). Templates: sendOtpEmail, sendPasswordResetEmail, sendOrderConfirmation + generic send(). Queueable through lib/queue email jobs; delivery failures are logged, never crash requests.

## 3. What does it do?

Gmail API first (`utils/gmail.ts`), then Resend, then SMTP (nodemailer), console output last (dev prints OTP in yellow). Templates: sendOtpEmail, sendPasswordResetEmail, sendOrderConfirmation + generic send(). Queueable through lib/queue email jobs; delivery failures are logged, never crash requests.

An email gives up after 15 seconds without a connection (Resend: 15 seconds in total; Gmail: 15 seconds for each request).
If a provider fails, the next one that is set up is tried. `emailServiceStatus` names the one in use for `/health`.

## 4. What does it touch?

Inline references only — nothing external.
