# Stop creating a public bucket at application startup

| Field | Value |
|---|---|
| ID | REC-10-SECURITY-1 |
| Type | security |
| Priority | P0 — before launch |
| Relates to | [10 Storage, media and CDN](../../../real/10-storage-media-cdn/README.md) |
| Evidence | [backend/index.ts](../../../../backend/index.ts); [Research note 01 §2, §7](../../../../note/2026-12-01-production-infrastructure-research/01-current-app-requirements.md) |
| Status | Proposed |

## Summary

On startup the backend auto-creates a public Supabase bucket.

## Why it matters

Runtime code that can create public storage is an over-privileged credential and an easy path to accidental public exposure.

## Recommended action

1. Define all buckets and their access policies in Terraform only.
2. Give the runtime role object read/write on named buckets, never bucket creation.
3. Keep private documents and receipts in private buckets served by short-lived signed URLs.
