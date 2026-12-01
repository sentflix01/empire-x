# Resolve the six open owner decisions before committing spend

| Field | Value |
|---|---|
| ID | REC-00-CAUTION-1 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [00 Executive summary](../../../real/00-executive-summary/README.md) |
| Evidence | [Research note 00 (Open decisions)](../../../../note/2026-12-01-production-infrastructure-research/00-canonical-decisions.md); [AGENTS.md](../../../../AGENTS.md) |
| Status | Proposed |

## Summary

Six decisions are deliberately left open: primary region, Ethiopian data residency, escrow/payouts and FX in Ethiopia, Vercel Enterprise vs self-hosted Next.js, Cloudflare vs CloudFront at the edge, and how the owner pays international cloud contracts from Ethiopia (ADR-016).

## Why it matters

Each one changes contracts, region layout or the data model. Signing multi-year cloud, CDN or Vercel commitments before they are settled risks paying twice. AGENTS.md requires these conflicts to be surfaced, not silently resolved.

## Recommended action

1. Give each open decision an owner, a deadline and an input (latency probe, counsel opinion, quote).
2. Make residency and payouts gating: no production data migration until both have a written answer.
3. Record each outcome as an ADR in `project-brain/DECISIONS.md` and update the matching `real/` section.
4. Sign only month-to-month or pilot terms with vendors until the gate is passed.
