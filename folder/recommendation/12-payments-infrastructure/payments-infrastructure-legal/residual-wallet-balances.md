# Pay out or zero all legacy wallet balances before production cut-over

| Field | Value |
|---|---|
| ID | REC-12-LEGAL-2 |
| Type | legal |
| Priority | P0 — before launch |
| Relates to | [12 Payments infrastructure](../../../real/12-payments-infrastructure/README.md) |
| Evidence | [backend/routes/wallet.ts](../../../../backend/routes/wallet.ts); [project-brain/DECISIONS.md](../../../../project-brain/DECISIONS.md) |
| Status | Proposed |

> Not legal advice. Confirm with qualified counsel in the named jurisdiction before acting.

## Summary

The wallet no longer accepts money, but users can still withdraw existing balances. The decision says real balances must be paid out or zeroed before the wallet is switched off.

## Why it matters

Carrying stored value into the production platform contradicts the no-funds decision and may itself be regulated.

## Recommended action

1. Report outstanding balances from the current database.
2. Notify holders and settle through the original payment provider; keep an auditable record.
3. Migrate wallet tables as read-only history only.
