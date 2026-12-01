# Verify the live AI provider, storage provider and platform settings

| Field | Value |
|---|---|
| ID | REC-01-CAUTION-1 |
| Type | caution |
| Priority | P0 — before launch |
| Relates to | [01 Current app requirements](../../../real/01-current-app-requirements/README.md) |
| Evidence | [docs/infrastructure/CURRENT_STATE.md](../../../../docs/infrastructure/CURRENT_STATE.md); [backend/lib/ai.ts](../../../../backend/lib/ai.ts); [backend/middleware/upload.ts](../../../../backend/middleware/upload.ts); [Research note 01 §2, §5](../../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md) |
| Status | Proposed |

## Summary

The repository cannot say which AI provider, which object store (Supabase Storage or R2) or which Vercel Node version and region are live. CURRENT_STATE (2026-09) is stale: it says Node 20, 38 migrations and Gemini 1.5 Flash, while code says Node 22, 92 migrations and a different default model.

## Why it matters

Migration plans, data-transfer inventories (GDPR records, processor lists) and the budget all depend on what is actually running. A wrong assumption means data is left behind or a processor is missing from the privacy notice.

## Recommended action

1. Read the live settings from the Vercel, Render and storage dashboards (names only, no values) and write them into a dated inventory.
2. Correct `docs/infrastructure/CURRENT_STATE.md` and mark SCALING_PLAN/CAPACITY_PLANNING as superseded by this blueprint.
3. Feed the processor list into the GDPR and Ethiopia PDP work (see 14).
