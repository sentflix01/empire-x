# Never store user files or backups on container disk

| Field | Value |
|---|---|
| ID | REC-10-FORBIDDEN-2 |
| Type | forbidden |
| Priority | P0 — before launch |
| Relates to | [10 Storage, media and CDN](../../../real/10-storage-media-cdn/README.md) |
| Evidence | [backend/index.ts](../../../../backend/index.ts); [backend/lib/privateFiles.ts](../../../../backend/lib/privateFiles.ts); [backend/Dockerfile](../../../../backend/Dockerfile) |
| Status | Proposed |

## Summary

The code still has local-disk paths (`/uploads`, private-uploads, `/app/backups`). Production start-up already refuses to run without cloud storage.

## Why it matters

Fargate task storage is ephemeral and per-task: files vanish on redeploy and are invisible to other tasks.

## Recommended action

1. Keep the production start-up guard and add one for private and backup directories.
2. Mount no writable volumes for user data in task definitions.
