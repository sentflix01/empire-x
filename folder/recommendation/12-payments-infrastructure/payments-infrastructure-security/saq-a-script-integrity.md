# Meet the SAQ A script-attack eligibility criterion on checkout pages

| Field | Value |
|---|---|
| ID | REC-12-SECURITY-1 |
| Type | security |
| Priority | P0 — before launch |
| Relates to | [12 Payments infrastructure](../../../real/12-payments-infrastructure/README.md) |
| Evidence | [PCI SSC FAQ on SAQ A scripts](https://blog.pcisecuritystandards.org/faq-clarifies-new-saq-a-eligibility-criteria-for-e-commerce-merchants); [TrustedSec](https://trustedsec.com/blog/the-hidden-trap-in-the-pci-dss-saq-a-changes); [Research note 04 §4](../../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md) |
| Status | Proposed |

## Summary

Since 31 March 2025, SAQ A merchants must confirm the site is not susceptible to script attacks affecting their e-commerce systems. QSAs interpret what is enough differently.

## Why it matters

The page that embeds the payment iframe is in scope. Losing SAQ A eligibility means much more PCI work.

## Recommended action

1. Keep a script inventory and strict CSP/SRI on checkout pages; use Cloudflare client-side security for change detection.
2. Ask a QSA to confirm the evidence before launch.
