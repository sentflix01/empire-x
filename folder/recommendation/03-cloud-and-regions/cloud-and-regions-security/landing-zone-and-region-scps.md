# Start on a multi-account landing zone with region-restricting SCPs

| Field | Value |
|---|---|
| ID | REC-03-SECURITY-1 |
| Type | security |
| Priority | P0 — before launch |
| Relates to | [03 Cloud and regions](../../../real/03-cloud-and-regions/README.md) |
| Evidence | [Research note 04 §3](../../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md); [Research note 00 row 03](../../../../note/2026-12-01-production-infrastructure-research/00-canonical-decisions.md) |
| Status | Proposed |

## Summary

Use AWS Organizations/Control Tower with separate management, security/log-archive, shared-services, prod and non-prod accounts, IAM Identity Center, and SCPs that deny unapproved regions and stop anyone disabling CloudTrail or GuardDuty.

## Why it matters

Retrofitting account boundaries after launch is painful. Region SCPs make the residency promise enforceable instead of a convention, and short-lived SSO roles remove long-lived keys.

## Recommended action

1. Create the landing zone before any production resource.
2. Deny all regions except the chosen primary and DR regions.
3. Use SSO for humans and SSM Session Manager or Teleport for admin access; no SSH keys or IAM users.
4. Require IMDSv2 and use a KMS key per data class and region.
