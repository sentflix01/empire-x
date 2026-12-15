# What was built and how it was checked (4 Dec 2026)

Owner answers (4 Dec 2026):
- multi-day tours: "Departure dates + seats"
- venues and rentals: "Venue request + rentals by day"
- currency: "ETB only, guide explains"
- also in the batch: starter content and search data, a stay policy in the booking sheet, fixed start times, and the
  tourism publish topic with a "5-star" warning

English only (translation set aside by the owner). Decision record: `project-brain/DECISIONS.md`, "Hospitality &
Tourism: tour departures with seats, date requests, rentals by day, stay rules".

**A** = no-code owner, built here. **B** = skilled developer or enterprise, planned only in
`docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## Findings and fixes

| Finding | Who | Fix | Flag | Before → after |
|---|---|---|---|---|
| F-001: one generic sample for all 30 types | A | Starter content per type (`frontend-next/lib/hospitalityStarterContent.ts`): stays get rooms with check-in/out times and a stay rule; multi-day tour types get tours; day-trip types get booking; Wedding Venue gets "Check a date"; Tourist Car Rental gets rentals. ETB prices only | `hospitality_starter_content` | Generic "Starter Offer / Best Value" and "500+ customers served" on 4 of 4 checked types → 0 of 4 |
| F-002: a 4-day trek can only be a one-off request | A | Tours with departure dates and seats (`migrate109`: `tours`, `tour_departures`; `backend/lib/tours.ts`, `routes/businessTours.ts`, `POST /api/direct-orders/tour-bookings`). Price per person, seats locked with `FOR UPDATE`, a 48 h hold like rooms. Owner page `/business/tours`; website section `tours` (Premium) | `tour_departures` | "Request", no date or people → "3 people × 18,000 ETB = 54,000 ETB", stored with the departure date and 3 people; seats left shown per date |
| F-003: day tours start every 30 minutes | A | Optional fixed start times per service (up to 12, `appointment_services.start_times`); slots use only those times | `fixed_start_times` | Starts every 30 min → 2 starts (09:00, 14:00); booking for 3 confirmed, 4,500 ETB |
| F-004: venues cannot ask for a date | A | "Check a date" section (`event_request`, Freemium): date, guests, kind of event; `POST /api/direct-orders/event-request`, priced by the owner like catering | `date_requests` | None → "requested · Wedding · 3 Apr 2027 · 300 guests" |
| F-005: car rental has no dates | A | Rooms model reused with `room_types.kind = 'vehicle'`: price per day, pick-up and return dates, no double-booking; Vehicles tab on the rooms page; `rentals` section (Premium) | `rentals_by_day` | One-off request → "3 days · 1 vehicle · 19,500 ETB", stored as a rental |
| F-006: no rules before booking | A | Check-in and check-out times and a stay rule in the rooms section, shown in the booking sheet ("Before you book"); rental and tour rules the same way | `hospitality_starter_content` (content); the box shows whenever the owner fills it | Not shown → shown on hotel, tour and car rental |
| F-007: generic search data | A | schema.org types for all 30 (`lib/sharePreview.ts`) | none | `LocalBusiness` → Hotel, TravelAgency, EventVenue, AutoRental (and Resort, Hostel, Campground and others) |
| F-008: no tourism rules | A | Publish topic "Hotels, tours and travel" (`tourism`) for the category and for tours or rentals; a warning on star wording ("5-star") unless graded; guide page `/guide/tourism` on licences, star grading and the NBE rule that prices are in birr | `publish_acknowledgements` | None → topic asked before publishing; warning while typing |
| F-009: rooms and day tours work | A | Kept; checked again | — | Still works; 0 page errors and no sideways scroll at 375 px on 5 of 5 sites |
| Channel manager, OTA sync, iCal, tour-system API | **B** | Plan: availability and booking scopes, iCal feeds, webhooks, the same holds and topics | — | `DEVELOPER_PLATFORM_PLAN.md` §7a |

## After-run (`HOSP_AFTER=1 scripts/hosp-audit-run.mjs`, `evidence/after/`)

| Check | Before | After |
|---|---|---|
| Templates show generic offers or "500+ customers served" | yes | no (0 of 8 samples) |
| Hotel Premium includes rooms | no | yes |
| Tour Operator Premium has tours with dates | no | yes |
| Wedding Venue has a date request | no | yes |
| Car Rental Premium has rentals | no | yes |
| Search data type | `LocalBusiness` (5 of 5) | Hotel, TravelAgency (2), EventVenue, AutoRental |
| Multi-day tour: price for the group, then seats booked | no (422 as a service) | yes, 54,000 ETB for 3, leaves on the chosen date |
| Day tour fixed start times | every 30 min | 09:00 and 14:00 only |
| Venue date request stored | no | yes (Wedding, 300 guests) |
| Car rental by the day | no | yes (3 days, 19,500 ETB) |
| Rules shown before booking (hotel, tour, rental) | 0 of 3 | 3 of 3 |
| Page errors / sideways scroll at 375 px | 0 / none | 0 / none |

A 4-day trek still cannot be a bookable *service* (422, services stop at 8 hours); that is intended — tours with
departures are the place for multi-day trips.

## Scorecard (build / take bookings, out of 4)

| Subcategory | Before | After |
|---|---|---|
| Stays & Venues | 2 / 3 | 4 / 4 (rooms with rules; venues check a date) |
| Guided & Cultural Tours | 2 / 1 | 4 / 4 (departures with seats; fixed start times) |
| Adventure & Outdoor | 2 / 2 | 3 / 4 (day-trip starter, fixed starts) |
| Travel Services | 2 / 1 | 3 / 3 (rentals by day; other services stay requests) |

## Tests and gates

- Backend: `test/db/hospitality.db.test.js` (10: tour seats under concurrency, holds, closing a departure, rentals
  flag and no double-booking, event request, fixed start times); flags list; content-rules parity. `tsc` ok; unit
  127 suites / 1,052 tests; DB 64 suites / 522 tests; `migrate109` run twice; OpenAPI regenerated (439 endpoints).
- Frontend: `test/hospitality/hospitalityBooking.test.tsx` (12), `test/business/hospitalityStarterContent.test.ts`,
  claims test (60 hospitality samples), `sectionsLive`. Lint, `tsc`, Vitest 146 files / 1,803 tests, production
  build (route `/business/tours`), `check:css` ok.

## Open for the owner

- A lawyer's review of the guide pages, the tourism page included (still marked draft).
- Check the NBE (`nbe.gov.et`) and Ministry of Tourism (`mot.gov.et`) links: the network was blocked during this
  batch, so they were not opened.
- From earlier batches: whether existing live sites must confirm by a date; whether admins may edit site content.
