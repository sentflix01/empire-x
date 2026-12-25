# backend/lib/subscriptionPayments

<!-- AUTO-STUB  2026-10-17 — curate narrative below -->

## 1. What is this?

**Shared backend library.** Newly added module — narrative pending curation.

Size: roughly 295 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~295
- API references:
  - `/api/subscriptions/chapa/callback`

## 4. What does it touch?

**Source:** `backend/lib/subscriptionPayments.ts`

## Locking (QA pass 2, 24 Dec 2026)

Settling a payment locks the business row first, then the subscription row. A business's first payment has no
subscription row to lock, so without it two payments settled at once both counted from now and one month was lost.
See `note/2026-12-24-qa-pass/README.md`, pass 2.
