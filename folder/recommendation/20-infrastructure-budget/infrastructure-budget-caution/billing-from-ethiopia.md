# Solve how the business pays AWS, Cloudflare and Vercel from Ethiopia (ADR-016)

| Field | Value |
|---|---|
| ID | REC-20-CAUTION-1 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [20 Infrastructure budget](../../../real/20-infrastructure-budget/README.md) |
| Evidence | [ADR-016](../../../../docs/architecture/ADR.md); [Addis Standard: forex directive](https://addisstandard.com/national-bank-amends-forex-directive-allowing-international-payment-cards-easing-fx-account-rules/); [Research note 00 row 20](../../../../note/2026-12-01-production-infrastructure-research/00-canonical-decisions.md) |
| Status | Proposed |

> Not legal advice. Confirm with qualified counsel in the named jurisdiction before acting.

## Summary

The prototype ended up on free tiers because card-requiring providers could not be paid from Ethiopia.

## Why it matters

Every enterprise contract in the blueprint needs a working payment method, and a failed payment can suspend production.

## Recommended action

1. Options to evaluate: an Ethiopian bank international card under the amended forex directive, invoiced/wire billing on enterprise contracts, or a foreign billing entity.
2. Get counsel and tax advice; set billing alerts and a backup payment method on each account.
