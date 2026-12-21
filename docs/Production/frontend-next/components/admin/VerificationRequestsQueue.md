# frontend-next/components/admin/VerificationRequestsQueue

> Last reviewed: 2026-12-21

## 1. What is this?

**Admin component** at the top of Admin → Verification: the review queue for ID verification requests (audit NB-471).

## 2. Why does it exist?

People sent a selfie and an ID document, but no screen listed the requests, so they stayed pending forever.

## 3. What does it do?

Lists requests by status (Waiting oldest first, Approved, Rejected, Withdrawn) with the waiting count. Per request:
the person, type, reason and supporting links; "View documents" asks for 5-minute links (each opening is audited by
the backend) and shows them as links opening in a new tab without a referrer; Approve; Reject with a required note
(the person sees it on their verification page). An approved request can be rejected, which removes the badge, after
a confirmation. Requests whose documents were deleted say so.

## 4. What does it touch?

`lib/api/verificationQueue.ts` → `GET /api/verification`, `GET /api/verification/:id/documents`,
`PUT /api/verification/:id/approve|reject`. Tests: `frontend-next/test/admin/verificationRequestsQueue.test.tsx`,
`backend/test/db/verificationQueue.db.test.js`.
