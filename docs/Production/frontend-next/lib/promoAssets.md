# frontend-next/lib/promoAssets

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**Shared frontend library.** Newly added module — narrative pending curation.

Size: roughly 65 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

`PROMO` names each promo clip's files (small and large MP4, WebP posters,
English WebVTT captions). Since 14 Dec 2026 the landing page's three video
slots play the audience videos: `guide` → `start-v1` ("Get started", for
anyone), `builder` → `owner-v1` ("For business owners"), `story` →
`customer-v1` ("For customers"); see `project-brain/DECISIONS.md`
(2026-12-14). The older `guide-v5`, `builder-v3` and `story-v2` files stay in
`public/promo/`. `pickRendition` picks the smaller file that still covers
the frame; `posterSrcSet` lists both posters.

The three audience videos also name Amharic subtitles (`captionsAm`,
`public/promo/<name>-v1.am.vtt`, added 14 Dec 2026). They have the same cues and
timings as the English file. The English words drawn into the picture are unchanged;
changing them needs a new render.

Extracted facts (auto):
- Lines: ~65

## 4. What does it touch?

**Source:** `frontend-next/lib/promoAssets.ts`
