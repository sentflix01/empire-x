# backend/lib/directOrderExpiry

<!-- AUTO-STUB  2026-10-16 — curate narrative below -->

## 1. What is this?

**Shared backend library.** Newly added module — narrative pending curation.

Size: roughly 32 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

The timer runs expiry and appointment reminders through `runExclusive` under the job names `direct-order-expiry` and `appointment-reminders`, the same leases as POST /internal/jobs, so several instances never run them together (audit NB-081, Dec 2026).

Since audit NB-551 (2026-12-20) each pass also runs `expireStaleCodOrders()` from `routes/orders.ts`: pending cash-on-delivery orders the seller did not confirm in 7 days are closed and their stock returned.

Extracted facts (auto):
- Lines: ~32

## 4. What does it touch?

**Source:** `backend/lib/directOrderExpiry.ts`
