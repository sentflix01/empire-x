# frontend-next/components/ui/dialog

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 100 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~100

**Height (24 Dec 2026):** `DialogContent` is at most `90dvh` tall and scrolls
inside (`max-h-[90dvh] overflow-y-auto`), so a dialog taller than a small
phone screen does not run off it (WCAG 2.2 SC 1.4.10 Reflow). Before, the
Report dialog's "Send report" button was out of reach at 360 × 640. A dialog
can still set its own height (`className`, merged with `cn`). Test:
`test/ui/dialog.test.tsx`.

## 4. What does it touch?

**Source:** `frontend-next/components/ui/dialog.tsx`
