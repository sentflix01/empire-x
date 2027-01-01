# frontend-next/components/ErrorBoundary

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 80 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~80
- API references:
  - `/api/devops/errors/report`

## 4. What does it touch?

**Source:** `frontend-next/components/ErrorBoundary.tsx`

**Language:** the message and button go through `tx()` (`lib/tx.ts`), which works even when the page has crashed.
