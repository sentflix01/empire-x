# frontend-next/components/PageGuide

<!-- AUTO-STUB  2026-10-19 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 202 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~202
- API references:
  - `/api/client`
  - `/api/flags/page-guided-tours`

## 4. What does it touch?

**Source:** `frontend-next/components/PageGuide.tsx`

**Closing (27 Dec 2026):** focus goes back to the launcher with `focus({ preventScroll: true })`. The hidden
launcher sits at the end of the page and Safari scrolls a focused element into view, so closing the guide used to
jump the visitor to the footer (seen as the WebKit landing e2e "closed by clicking outside it" failing on #547
and #550). Test: `test/PageGuide.test.tsx`, "gives focus back to its launcher without scrolling".
