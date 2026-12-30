# frontend-next/components/feed/BusinessShowroomFeed

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 811 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

In feed mode it shows the Business feed (`GET /api/feed/businesses`) with a
"Near you" / "Newest" switch. While it is on, the "Near you" pill also holds the
distance (`DistanceStepper`: −, the distance, +; decision 2026-12-30). "Near you" asks for the viewer's location. The
viewer's latest choice always wins: a "Near you" still waiting for the
location, or an earlier load still in flight, never undoes a later tap on
"Newest" (fixed 15 Dec 2026; `test/feed/businessFeed.test.tsx`).

Extracted facts (auto):
- Lines: ~811
- API references:
  - `/api/entities`
  - `/api/client`
  - `/api/saves/check/${businessId}`
  - `/api/saves/toggle`

**Story ring (25 Dec 2026, DECISIONS 2026-12-25, "Stories on profile pictures; a demo button for guests; Showrooms in the bottom bar"):** the business card's logo is a square `StoryRing` showing that business's
live stories (by the card's business id, else the owner's business with stories).

## 4. What does it touch?

**Source:** `frontend-next/components/feed/BusinessShowroomFeed.tsx`
