# Run an independent pen test before launch, then a VDP and bug bounty

| Field | Value |
|---|---|
| ID | REC-13-SECURITY-4 |
| Type | security |
| Priority | P0 — before launch |
| Relates to | [13 Security](../../../real/13-security/README.md) |
| Evidence | [docs/infrastructure/SECURITY_HARDENING.md](../../../../docs/infrastructure/SECURITY_HARDENING.md); [SecurityWall pen-test cost guide](https://securitywall.co/blog/soc-2-penetration-testing-cost-what-to-budget-and-what-affects-pricing); [Research note 06 §5](../../../../note/2026-12-01-production-infrastructure-research/06-ops-sre-cicd-dr-budget.md) |
| Status | Proposed |

> Prices are 2026 list or indicative figures from secondary sources: verify before budget approval; enterprise items need a quote.

## Summary

Existing docs plan a pen test only before 50k users; the launch target is a million. Estimated cost is $8–25k.

## Why it matters

Automated scans do not satisfy auditors or find business-logic flaws in payments and access control.

## Recommended action

1. Scope web, API, auth, payment and admin paths at ASVS L2, L3 for auth/payment/admin.
2. Fix criticals before launch and retest.
3. Start a private vulnerability disclosure programme after the test; move to a public bounty later.
