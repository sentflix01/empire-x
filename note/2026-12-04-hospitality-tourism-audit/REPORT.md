# Hospitality & Tourism audit — can a no-code hotel, tour operator, venue or rental build a real site and take bookings?

**Date:** 4 Dec 2026
**Scope:** the 30 Hospitality & Tourism types (4 subcategories)
**Environment:** local stack, Chromium at 1440 and 375 px
**Same method as:** the Business & Commerce, Health, Beauty and Food audits in `note/`
**Also in this folder:** [findings/](findings/) (F-001 to F-009), [research/market-and-rules.md](research/market-and-rules.md), [IMPLEMENTATION.md](IMPLEMENTATION.md) (what was built, after-run)

**Two kinds of builder** (standing rule, `project-brain/DECISIONS.md`):
- **A. No-code owner:** a guesthouse, tour operator, venue or rental using a template or builder sections. Implemented in this batch.
- **B. Skilled developer or enterprise:** its own booking engine, channel manager or tour system in the feed. Planned only, in `docs/product/DEVELOPER_PLATFORM_PLAN.md`.

## 1. Summary

Hospitality sells **dates**: nights in a room, seats on a departure, a day at a venue, days with a car.

- **What works:** hotel rooms. A guest picks dates, sees "2 nights · 1 room · 4,800 ETB" and sends a request held for 48 h. Day tours book too (3 people, 4,500 ETB, confirmed). Every site fits a 375 px phone with no page errors (F-009).
- **What does not:**
  - Multi-day tours are refused: services stop at 8 hours, so a 4-day trek becomes a one-off "Request" with no date or people (F-002).
  - Day tours offer a start every 30 minutes instead of fixed departures (F-003).
  - Venues and car rental cannot ask for a date or date range (F-004, F-005).
  - The room sheet shows no cancellation or check-in rule (F-006).
- **Templates:** all 30 types start from one generic sample with no rooms, booking or gallery; Premium adds an invented "500+ customers served" (F-001).
- **Search data:** every site is a generic `LocalBusiness` (F-007).
- **Rules:** nothing about tourism licences, star grades or foreign-currency prices (F-008).

## 2. How real hospitality sites work (the bar)

| Subcategory | Real-site order | What visitors do |
|---|---|---|
| Stays & Venues | Hero "Book a room" → rooms → photos → facilities → map → FAQ | Dates → price for the stay → book. Venues: check a date with guests |
| Guided & Cultural Tours | Tours "From … per person", days → itinerary → dates and seats → included | Book seats on a departure |
| Adventure & Outdoor | Activity, fixed start times, people, per-person price | Book a start time |
| Travel Services | Services or cars → request with dates | Rental: dates → price × days |

## 3. Gap matrix (before)

| Pattern | Our closest piece | Rating | Who | Evidence |
|---|---|---|---|---|
| Rooms: dates → price → booking request | `rooms` + BookingSheet | ✅ | A | F-009 |
| Cancellation and check-in rules shown before booking | none | ✗ | A | F-006 |
| **Multi-day tour with departure dates and seats** | services ≤ 8 h | ✗ | A | F-002 |
| Day activity with fixed start times | slots every 30 min | ◐ | A | F-003 |
| **Venue: date and guests request** | catering request (Food only) | ✗ | A | F-004 |
| Rental: dates and price per day | one-off request | ✗ | A | F-005 |
| Starter content per type | one generic sample | ✗ | A | F-001 |
| schema.org lodging and travel types | `LocalBusiness` | ✗ | A | F-007 |
| Licence, star grade, currency guidance | none | ✗ | A | F-008 |
| Gallery, FAQ, map, hours | existing sections | ✅ | A | — |
| Channel manager / OTA sync (Booking.com, Expedia), iCal | none | plan only | **B** | `DEVELOPER_PLATFORM_PLAN.md` |

## 4. Scorecard (before; build / take bookings, out of 4)

| Subcategory | Before |
|---|---|
| Stays & Venues | 2 / 3 (rooms work; venues 1) |
| Guided & Cultural Tours | 2 / 1 (day tours 3, multi-day 0) |
| Adventure & Outdoor | 2 / 2 |
| Travel Services | 2 / 1 |

## 5. Recommendations

| Change | Fixes | Who |
|---|---|---|
| Hospitality starter content per type | F-001 | A |
| Tour departures: dates, days, seats, price per person | F-002 | A |
| Fixed start times for group services | F-003 | A |
| Date request section (venues, event spaces) | F-004 | A |
| Rentals by day (reuse rooms: units, price per day, dates) | F-005 | A |
| Stay policy (check-in, check-out, cancellation) in the booking sheet | F-006 | A |
| schema.org types for all 30 | F-007 | A |
| "Tourism businesses" topic, guide page and "5-star" warning | F-008 | A |
| Channel manager and OTA sync, iCal export, tour-system API | — | **B** (plan only) |


## 6. Owner decisions (4 Dec 2026)

1. **Multi-day tours:** fixed departure dates per tour, with seats and a price per person. Travellers book seats and
   get a 48 h hold, as with rooms.
2. **Venues and rentals:**
   - Venues get a "Check a date" request (date, guests, event type).
   - Car rental reuses the rooms model: cars, a price per day, pick-up and return dates, and no double-booking.
3. **Currency:** prices stay in ETB. The new "Tourism businesses" guide page explains the NBE foreign-currency rule.
4. **Also in this batch:**
   - starter content and search data
   - a stay policy in the booking sheet
   - fixed start times for day tours
   - the tourism publish topic, with a "5-star" wording warning

## 7. After (4 Dec 2026)

Built for builder A as decided above; details and the after-run in [IMPLEMENTATION.md](IMPLEMENTATION.md)
(`evidence/after/`).

| Subcategory | Before | After |
|---|---|---|
| Stays & Venues | 2 / 3 | 4 / 4 |
| Guided & Cultural Tours | 2 / 1 | 4 / 4 |
| Adventure & Outdoor | 2 / 2 | 3 / 4 |
| Travel Services | 2 / 1 | 3 / 3 |
