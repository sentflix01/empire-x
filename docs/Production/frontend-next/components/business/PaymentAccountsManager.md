# frontend-next/components/business/PaymentAccountsManager

<!-- AUTO-STUB  2026-10-16 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 156 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Adding, switching on or off and removing an account run through `withStepUp` (`lib/stepUp.ts`), so the "Confirm it is you" dialog opens once every 10 minutes (audit NB-575).

Extracted facts (auto):
- Lines: ~156
- API references:
  - `/api/businesses/:id/payment-accounts`
  - `/api/client`
  - `/api/businesses/${businessId}/payment-accounts`
  - `/api/businesses/${businessId}/payment-accounts/${account.id}`

## 4. What does it touch?

**Source:** `frontend-next/components/business/PaymentAccountsManager.tsx`
