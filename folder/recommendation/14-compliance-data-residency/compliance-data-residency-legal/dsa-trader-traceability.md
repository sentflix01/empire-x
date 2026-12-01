# Build DSA trader verification before listing EU merchants

| Field | Value |
|---|---|
| ID | REC-14-LEGAL-4 |
| Type | legal |
| Priority | P1 — within 90 days of launch |
| Relates to | [14 Compliance and data residency](../../../real/14-compliance-data-residency/README.md) |
| Evidence | [Research note 04 §5 Other EU obligations](../../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md) |
| Status | Proposed |

> Not legal advice. Confirm with qualified counsel in the named jurisdiction before acting.

## Summary

As an online marketplace, the DSA requires trader traceability (identity, address, payment account, register number, self-certification), notice-and-action, statements of reasons and complaint handling.

## Why it matters

These need a KYB service, a moderation queue and an audit log: infrastructure, not just policy.

## Recommended action

1. Add a KYB/trader-verification workflow and retain records for 6 months after the relationship ends.
2. Build notice-and-action and statement-of-reasons submission to the DSA Transparency Database.
3. Gate EU listings on verification.
