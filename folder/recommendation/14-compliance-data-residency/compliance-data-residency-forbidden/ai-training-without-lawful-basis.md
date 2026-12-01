# Do not use personal data to train or tune AI without a lawful basis and notice

| Field | Value |
|---|---|
| ID | REC-14-FORBIDDEN-3 |
| Type | forbidden |
| Priority | P0 — before launch |
| Relates to | [14 Compliance and data residency](../../../real/14-compliance-data-residency/README.md) |
| Evidence | [Research note 04 §5 Forbidden practices](../../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md); [backend/lib/ai.ts](../../../../backend/lib/ai.ts) |
| Status | Proposed |

> Not legal advice. Confirm with qualified counsel in the named jurisdiction before acting.

## Summary

Chats, listings and assistant conversations contain personal data.

## Why it matters

Training or fine-tuning on them without a lawful basis breaches GDPR and likely African data-protection laws, and provider terms may allow vendor training by default.

## Recommended action

1. Use API terms that exclude provider training; record this in the processor inventory.
2. Any internal training needs a documented basis, notice and opt-out.
