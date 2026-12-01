# Replace in-memory multer uploads with presigned direct-to-R2 uploads

| Field | Value |
|---|---|
| ID | REC-10-IMPROVEMENT-1 |
| Type | improvement |
| Priority | P0 — before launch |
| Relates to | [10 Storage, media and CDN](../../../real/10-storage-media-cdn/README.md) |
| Evidence | [backend/middleware/upload.ts](../../../../backend/middleware/upload.ts); [backend/routes/upload.ts](../../../../backend/routes/upload.ts); [Research note 03 §6](../../../../note/2026-12-01-production-infrastructure-research/03-data-layer.md) |
| Status | Proposed |

## Summary

With cloud storage configured, multer buffers whole files in Node memory: up to 10 files × 10 MB per request.

## Why it matters

Upload concurrency drives API memory directly; a few hundred parallel uploads can OOM tasks during the spike.

## Recommended action

1. Issue short-lived presigned PUT URLs to a quarantine bucket with size and type limits.
2. Process (resize, scan, promote) in the worker, then emit an outbox event.
3. Remove multer memory storage in production.
