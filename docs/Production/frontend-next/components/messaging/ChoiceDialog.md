# frontend-next/components/messaging/ChoiceDialog

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 54 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~54

## 4. What does it touch?

**Source:** `frontend-next/components/messaging/ChoiceDialog.tsx`

**Cancel in Amharic:** the button uses `messages.cancelChoice` (ተመለስ, "go back"), not the shared `common.cancel` (ሰርዝ), because
ሰርዝ also means "delete" and this dialog confirms deleting, blocking, reporting and leaving.
