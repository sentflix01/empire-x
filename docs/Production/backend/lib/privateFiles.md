# backend/lib/privateFiles

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**Shared backend library.** Newly added module — narrative pending curation.

Size: roughly 177 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

- `listPrivateFiles(folder)` (audit NB-472): lists a folder's direct children — files with when they were
  stored, and sub-folders — from Supabase Storage (`POST /storage/v1/object/list/{bucket}`, paged by 1,000) or the
  local folder. Used by `lib/verificationRetention.ts` to find uploads no request points at.

Extracted facts (auto):
- Lines: ~177
- API references:
  - `/api/private-files/${encodeKey`

## 4. What does it touch?

**Source:** `backend/lib/privateFiles.ts`
