# backend/lib/feedSections

> Last reviewed: 2026-12-21

## 1. What is this?

**Shared backend library.** What a Business feed card needs from a business profile or a site (showroom).

## 2. Why does it exist?

Audit NB-511: `GET /api/feed/businesses` sent whole rows, so a site with 200,000 characters of sections sent all of
them for each of up to 30 cards a page, on slow mobile data. The card draws only a few sections.

## 3. What does it do?

- `feedCardSections(sections, spotlight)` keeps the sections a card draws: `hero`, `contact`, `social`, `map`,
  `feed_ticker`, plus, unless the Spotlight is `off`, the automatic Spotlight types and the types the owner chose.
  A business profile row (`spotlight` null) keeps only the card types: its sections are template samples and never
  feed the Spotlight. Bad JSON gives `[]`.
- `FEED_BUSINESS_COLUMNS` and `FEED_SHOWROOM_COLUMNS` are the columns the feed selects.

The type lists mirror `frontend-next/lib/spotlight.ts` (`SPOTLIGHT_PRIORITY`, `ON_CARD_TYPES`) and the section types
`components/feed/BusinessShowroomFeed.tsx` reads; `backend/__tests__/feedSections.test.ts` reads those files and fails
when they drift. `backend/test/db/businessFeed.db.test.js` checks a large site's card stays under 5,000 characters.

## 4. What does it touch?

Nothing: pure functions and constants. Used by `backend/routes/feed.ts`.
