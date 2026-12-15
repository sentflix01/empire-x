# frontend-next/components/promo/PromoGuide

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 155 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

A button that opens one promo video in a phone-shaped dialog with the
browser's controls; nothing loads until it is pressed. `video="guide"`
("Watch how it works", Get started), `"builder"` ("For business owners") or
`"story"` ("For customers"), each with its own title and description
(`promo.*` in `locales/en.json`). The video carries an English subtitle track
and, where the clip has one, an Amharic track ("አማርኛ"). The Amharic track is
on by default when the app language is Amharic, and its cues sit at the top of
the picture (`line:3%`) so they never cover the English words drawn at the
bottom; otherwise it is offered in the
CC menu.

Extracted facts (auto):
- Lines: ~155

## 4. What does it touch?

**Source:** `frontend-next/components/promo/PromoGuide.tsx`
