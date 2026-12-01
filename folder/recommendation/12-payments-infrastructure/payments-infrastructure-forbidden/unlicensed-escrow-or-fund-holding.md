# Do not hold, pool or escrow customer funds without a licence

| Field | Value |
|---|---|
| ID | REC-12-FORBIDDEN-2 |
| Type | forbidden |
| Priority | P0 — before launch |
| Relates to | [12 Payments infrastructure](../../../real/12-payments-infrastructure/README.md) |
| Evidence | [project-brain/DECISIONS.md](../../../../project-brain/DECISIONS.md); [backend/routes/wallet.ts](../../../../backend/routes/wallet.ts); [Research note 05 payments](../../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md); [Research note 04 §4](../../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md) |
| Status | Proposed |

> Not legal advice. Confirm with qualified counsel in the named jurisdiction before acting.

## Summary

The accepted decision (2026-10-16) is that NodBusiness never holds customer funds. In Ethiopia, operating a payment system or issuing payment instruments requires NBE authorization.

## Why it matters

Holding funds could require payment licences in Ethiopia and Nigeria and turn the platform into a PCI service provider.

## Recommended action

1. Settle every payment to the seller's own account or a PSP marketplace product where the PSP holds funds.
2. Do not re-enable the wallet, group money collection or any platform balance without a licence decision from counsel.
3. Add a code-review checklist item for any new money-holding feature.
