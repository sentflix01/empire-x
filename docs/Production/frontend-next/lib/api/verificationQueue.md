# frontend-next/lib/api/verificationQueue

> Last reviewed: 2026-12-21

## 1. What is this?

**Frontend API module** for the admin ID verification queue (audit NB-471).

## 2. Why does it exist?

Keeps the requests and types for `components/admin/VerificationRequestsQueue.tsx` in one place.

## 3. What does it do?

`fetchVerificationQueue(status)`, `fetchVerificationDocuments(id)` and `decideVerification(id, 'approve' | 'reject',
note)`. The backend owns every rule (admin with two-factor sign-in, audited links, the decision transaction).

## 4. What does it touch?

The shared axios client only.
