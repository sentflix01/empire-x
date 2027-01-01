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

**Which steps are shown (29 Dec 2026):** `viewOf` keeps only steps whose control is on the page and visible
(`findTarget`, `checkVisibility`), then falls back to `genericSteps`, then to the single `noGuide` card. An open guide
runs it again every 250 ms; if the open step leaves the page, the nearest one still there takes over. Before, each
missing control was waited for 2 s over a dark screen, and Back could not get past it
(`note/2026-12-29-page-guide-audit/README.md`, PG-1 to PG-3). Tests: `test/PageGuide.steps.test.tsx`.
A new step needs its `data-page-guide` marker on the exact control, or it is never shown.

**Exact markers (30 Dec 2026):** every page's steps point at one field, button or heading. `LISTS` names the markers that
sit on a whole list; above 300 px the first item is ringed instead. `NO_AUTO_OPEN` also covers a business's own website,
the Studio, Track, the rules and legal pages, order links and the payment result pages. `test/PageGuide.markers.test.ts` compares every step
with the pages' source and every page with the guide list (PG-11, PG-16). How to add a step: `docs/product/PAGE_GUIDED_TOURS.md`.

**Language:** the guide window is named `tours.launcher`, in the app's language.
