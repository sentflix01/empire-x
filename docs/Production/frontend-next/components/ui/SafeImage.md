# frontend-next/components/ui/SafeImage

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 34 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~34

## 4. What does it touch?

**Source:** `frontend-next/components/ui/SafeImage.tsx`

## Since 2026-12-21 (audit NB-328)

- `skipImageOptimizer(src)` (`lib/imageHosts.ts`) decides `unoptimized` for both the `fill` and the fixed-size form
  (the fixed-size form used to be always unoptimized): data:/blob: URLs, Unsplash hotlinks and unlisted hosts skip it.
- When an optimized image fails (the Vercel Hobby quota of 5,000 transformations a month answers 402 once used up),
  it is loaded once more straight from storage before `fallback` shows.
- `priority` maps to `loading="eager"` and `fetchPriority="high"` (Next 16 deprecates next/image `priority`).
- Used with `sizes` by ProductDetail (hero and thumbnails), Cart, Orders and the marketplace ProductCard.
