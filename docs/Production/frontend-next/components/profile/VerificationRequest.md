# frontend-next/components/profile/VerificationRequest

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 405 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

The profile card for identity verification: upload a selfie and an ID to private storage, submit them for review,
and see the result. It also offers **Withdraw request** while a request is pending and **Delete my ID photos now**
after a review while the photos are still stored (`POST /api/verification/withdraw`, confirmation first; audit
NB-472, owner decision 2026-12-18). Tests: `test/profile/VerificationRequest.private-documents.test.tsx`,
`test/profile/VerificationRequest.withdraw.test.tsx`.

Extracted facts (auto):
- Lines: ~405
- API references:
  - `/api/client`
  - `/api/verification/status`
  - `/api/verification/request`

## 4. What does it touch?

**Source:** `frontend-next/components/profile/VerificationRequest.tsx`
