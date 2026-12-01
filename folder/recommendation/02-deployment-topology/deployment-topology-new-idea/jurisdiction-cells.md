# Plan jurisdiction cells (pod model) for residency and blast radius

| Field | Value |
|---|---|
| ID | REC-02-NEW-IDEA-1 |
| Type | new-idea |
| Priority | P2 — later |
| Relates to | [02 Deployment topology](../../../real/02-deployment-topology/README.md) |
| Evidence | [Research note 02 Q1, Q7](../../../../note/2026-12-01-production-infrastructure-research/02-topology-cloud-compute.md); [Research note 04 §5](../../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md) |
| Status | Proposed |

## Summary

Shopify scales with isolated pods; the compliance note suggests a cell per jurisdiction routed by the user's home country. A cell is a full copy of api/worker/DB for one market.

## Why it matters

If Ethiopian counsel requires in-country storage, or Egypt requires licensed transfers, a cell design lets one market's data stay put without forking the code. It also limits blast radius.

## Recommended action

1. Option only, not a launch requirement: keep `merchant_id` and a home-country attribute on tenant data now (see 06).
2. Revisit when a residency ruling or a second large market makes a second cell necessary.
