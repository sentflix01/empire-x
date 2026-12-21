# frontend-next/components/ui/ConfirmDialog

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 45 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~45

## 4. What does it touch?

**Source:** `frontend-next/components/ui/ConfirmDialog.tsx`

## Since 2026-12-21 (audit NB-331)

For a one-off question, use `confirmAction` / `promptText` / `showNotice` from `lib/confirmAction.ts`, drawn by
`components/ui/ConfirmHost.tsx` (mounted once in `app/providers.tsx`). They replace every `window.confirm`,
`window.prompt` and `window.alert` (18 calls in 14 files); lint rule `no-alert` keeps them out. With no host mounted
they resolve "cancel", so nothing destructive happens unconfirmed. Strings are under `confirmDialog.*` in en.json.
