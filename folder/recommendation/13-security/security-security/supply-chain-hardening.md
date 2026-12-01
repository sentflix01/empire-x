# Harden the software supply chain (OWASP Top 10:2025 A03)

| Field | Value |
|---|---|
| ID | REC-13-SECURITY-3 |
| Type | security |
| Priority | P1 — within 90 days of launch |
| Relates to | [13 Security](../../../real/13-security/README.md) |
| Evidence | [Socket on OWASP 2025](https://socket.dev/blog/owasp-2025-top-10-adds-software-supply-chain-failures); [Research note 04 §3](../../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md) |
| Status | Proposed |

## Summary

Software supply-chain failures are new in OWASP Top 10:2025 and have the highest average incidence rate.

## Why it matters

A malicious npm package in a payment-handling app is a direct path to customer data.

## Recommended action

1. Renovate with grouped updates; Socket for malicious packages; Trivy or Snyk for images and IaC.
2. Produce a CycloneDX SBOM and SLSA provenance; sign images with cosign.
3. Pin GitHub Actions to commit SHAs and use `npm ci`.
