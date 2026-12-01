# Do not transfer personal data across borders without a legal basis

| Field | Value |
|---|---|
| ID | REC-14-FORBIDDEN-1 |
| Type | forbidden |
| Priority | P0 — before launch |
| Relates to | [14 Compliance and data residency](../../../real/14-compliance-data-residency/README.md) |
| Evidence | [Research note 04 §5 Forbidden practices](../../../../note/2026-12-01-production-infrastructure-research/04-security-identity-compliance.md); [International audit (transfers UNVERIFIED)](../../../../note/2026-11-05-international-audit/REPORT.md) |
| Status | Proposed |

> Not legal advice. Confirm with qualified counsel in the named jurisdiction before acting.

## Summary

GDPR needs SCCs/IDTA or DPF; Egypt needs a prior PDPC licence; Nigeria needs NDPC approval for SCC-based transfers; Ethiopia may need Authority permission. The audit marked transfers to US processors as unverified.

## Why it matters

Each AI provider, analytics tool, observability vendor and DR region is a transfer. Unlawful transfers carry regulatory fines.

## Recommended action

1. Map every processor and region per data category.
2. Put DPAs and transfer tools in place before data flows; prefer in-region processing (e.g. Bedrock, EU observability regions).
3. Geo-gate users from markets whose transfer licence is not yet in place.
