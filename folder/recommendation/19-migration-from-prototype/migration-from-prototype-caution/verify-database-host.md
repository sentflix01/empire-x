# Confirm whether production data lives on Supabase or Neon

| Field | Value |
|---|---|
| ID | REC-19-CAUTION-1 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [19 Migration from prototype](../../../real/19-migration-from-prototype/README.md) |
| Evidence | [render.yaml](../../../../render.yaml); [docs/infrastructure/SLO.md](../../../../docs/infrastructure/SLO.md); [backend/scripts/backup-database.js](../../../../backend/scripts/backup-database.js); [Research note 01 §5](../../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md) |
| Status | Proposed |

## Summary

render.yaml, CURRENT_STATE and deploy.yml point to Supabase, while the SLO doc, scorecard and backup/digest scripts reference Neon.

## Why it matters

The data-migration plan, downtime window, extensions and CA handling depend on the real source.

## Recommended action

1. Check the live connection host (name only) and both provider dashboards.
2. Record the answer and remove stale references from docs and scripts.
