# frontend-next/test/landing/landingContent.test

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**Source module.** Newly added module — narrative pending curation.

Size: roughly 114 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~114

## 4. What does it touch?

**Source:** `frontend-next/test/landing/landingContent.test.tsx`

Since 25 Dec 2026 (DECISIONS 2026-12-25) it checks the hero (label, headline, line, three steps, "Try it
free", "Discover near you" to `/nearby`, "See a demo account"), that the hero is `bg-brand-blue` with no
gradient and no "Made in Addis Ababa", the eight features and the sections they replaced, the salon demo and
photographer credit, the section order, and that no platform, payment provider, bank or photo site is named
in English or Amharic. `e2e/landing-hero-fit.spec.ts` checks in a browser that the hero is the logo blue,
that the header matches the footer, and the contrast of every hero text on 15 devices.

Since 25 Dec 2026 (later) it also checks that "One app, two feeds" shows the two app screens
(`/landing/feed-social-360.webp`, `/landing/feed-business-360.webp`) described by their selected tab, the open
Personal Profile / Business Profile menu in the Social screen's description, and the line under the screens. The captions are checked to be "Social feed" and "Business feed".

