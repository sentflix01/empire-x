# Lock the origin so traffic can only arrive through Cloudflare

| Field | Value |
|---|---|
| ID | REC-13-SECURITY-1 |
| Type | security |
| Priority | P0 — before launch |
| Relates to | [13 Security](../../../real/13-security/README.md) |
| Evidence | [Research note 02 Q6](../../../../note/2026-12-01-production-infrastructure-research/02-topology-cloud-compute.md); [Research note 04 §2](../../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md) |
| Status | Proposed |

## Summary

Cloudflare Enterprise (WAF, Bot Management, API Shield, DDoS) sits in front of the ALB.

## Why it matters

If the ALB accepts traffic from the internet, attackers bypass the WAF, bot rules and waiting room.

## Recommended action

1. Enable Authenticated Origin Pulls (mTLS) and allow only Cloudflare IP ranges in the ALB security group.
2. Recompute `trust proxy` hops and take the client IP only from Cloudflare's header (see 04).
3. Test a direct-to-ALB request in staging and expect it to fail.
