# frontend-next/components/checkout/PurchaseModal

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 390 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~390
- API references:
  - `/api/entities`
  - `/api/client`
  - `/api/orders/chapa/status/${chapaTxRef}`
  - `/api/coupons/validate`
  - `/api/orders/checkout/chapa`
  - `/api/orders/checkout/session`

## 4. What does it touch?

**Source:** `frontend-next/components/checkout/PurchaseModal.tsx`

## Idempotency keys (25 Dec 2026)

`newIdempotencyKey` now lives in `lib/idempotencyKey.ts`, so other screens (the owner's gift counter in
`components/gifts/GiftManager.tsx`) can use it without loading this dialog. It is still exported from here for existing
imports.
