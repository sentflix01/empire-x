# utils/mailer.ts - Transactional Email

## 1. What is this?

**Shared utility.** Resend API first, SMTP (nodemailer) fallback, console output last (dev prints OTP in yellow).

## 2. Why does it exist?

Resend API first, SMTP (nodemailer) fallback, console output last (dev prints OTP in yellow). Templates: sendOtpEmail, sendPasswordResetEmail, sendOrderConfirmation + generic send(). Queueable through lib/queue email jobs; delivery failures are logged, never crash requests. Since audit NB-312 (Dec 2026) no send can hang: a Resend request is aborted after 10 s (`RESEND_TIMEOUT_MS`), and SMTP uses one cached, pooled transport (3 connections, 10 s to connect and greet, 20 s socket idle), rebuilt when the SMTP settings change. The Resend-fallback warning no longer logs the recipient address.

## 3. What does it do?

Resend API first, SMTP (nodemailer) fallback, console output last (dev prints OTP in yellow). Templates: sendOtpEmail, sendPasswordResetEmail, sendOrderConfirmation + generic send(). Queueable through lib/queue email jobs; delivery failures are logged, never crash requests. Since audit NB-312 (Dec 2026) no send can hang: a Resend request is aborted after 10 s (`RESEND_TIMEOUT_MS`), and SMTP uses one cached, pooled transport (3 connections, 10 s to connect and greet, 20 s socket idle), rebuilt when the SMTP settings change. The Resend-fallback warning no longer logs the recipient address.

## 4. What does it touch?

Inline references only — nothing external.

**Escaping (NB-306, 2026-12-18):** `escapeHtml()` must wrap every member-typed value in an email body; `safeSubject()` (applied to every send) removes line breaks and control characters from subjects and caps them at 200 characters. `scripts/showroom-digests.js` has its own copy of the same escape rule.
