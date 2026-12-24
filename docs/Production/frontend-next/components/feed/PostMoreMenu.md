# frontend-next/components/feed/PostMoreMenu

<!-- AUTO-STUB  2026-10-18 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 208 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~208

**Height (24 Dec 2026):** the menu is never taller than the room Radix measured
on the side it opened (`max-h-[min(60dvh,var(--radix-popover-content-available-height,60dvh))]`).
Before, on a small phone it could flip below the post and keep its full height,
so "Report post" ran off the screen. Test: `test/feed/PostInteractions.test.tsx`.

## 4. What does it touch?

**Source:** `frontend-next/components/feed/PostMoreMenu.tsx`
