# What was built and how it was checked (10 Dec 2026)

Owner answers (10 Dec 2026):
- ride bookings: "Trip details + parallel"
- delivery and moving: "Fields + tracking" (live GPS stays builder B)
- cars: "Both, licence tick only" (no licence number stored)
- also in the batch: starter content, search data and suggested sections; the Transport topic and warnings; the vehicle
  field, the tyre-size filter and a hero "Call now"

English only. Decision record: `project-brain/DECISIONS.md`, "Transport & Logistics: trip details, parallel vehicles,
quote fields, parcel tracking, rental options, cars for sale".

**A** = no-code owner, built here. **B** = skilled developer or enterprise, planned only in
`docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## Findings and fixes

| Finding | Who | Fix | Flag | Before → after |
|---|---|---|---|---|
| F-001: one generic delivery sample for all 30 types | A | Starter content per type (`frontend-next/lib/transportStarterContent.ts`) in five subcategory packs, plus packs for 17 types with their own needs. Rides "per trip" or "per km", cars "per day", parcels "per parcel", washes "per wash". Booking, quote or rental actions; vehicles and licence lines where they apply; Call and WhatsApp in the hero for roadside help. ETB only, no invented numbers | `transport_starter_content` | Generic "Standard / Express" and "Starter Offer / Best Value" on 8 of 8 samples → 0 of 8. "500+" on 4 → 0. Hero "Request Delivery" on 8 of 8 → "Book a ride", "Get a price", "See our cars", "Book a wash" |
| F-002: rides do not ask where to; one ride blocks the business | A | Ride businesses (Taxi, Bajaj, School Bus, Airport Shuttle, Tour Charter): the booking asks pick-up, drop-off, passengers, bags and an optional flight, says "You pay the driver" and shows the trip in Orders. The owner sets "Vehicles at the same time"; that many rides can share a time | `transport_details` | Name, phone, email and note only → pick-up, drop-off, passengers, bags and flight stored. Parallel rides covered by `transportBookings.db.test.js` |
| F-003: quotes without from, to or load; no tracking | A | Courier and cargo quotes ask from, to, weight and size. Moving quotes ask from, to, home size, floors and lift. Owner page "Deliveries" gives a delivery a reference number and moves it booked → picked up → on the way → delivered. Public `/track` page and a "Track your parcel" section; status and times only; no live location | `transport_details`, `parcel_tracking` | Accountant's form → from, to and load stored. Tracking: none → "On the way" shown to a guest, owner's private note hidden |
| F-004: rental has no driver, deposit or licence | A | Per car: driver price per day, deposit, self-drive allowed, licence required. The booking asks "I drive myself / With a driver", shows the deposit and asks for a licence tick. **No licence number is stored** | `rental_options` | None → driver choice, deposit and licence tick shown and stored |
| F-005: a car for sale says "Buy Now" | A | "Vehicles for sale" section (Freemium): photo, price, year, mileage, fuel, gearbox and duty status. "Ask about this car" and "Book a viewing" (today to 60 days ahead) are stored as enquiries with no price and close after 14 days | `vehicle_enquiries` | "Buy Now" shop order → "Ask about this car · Book a viewing"; viewing stored as an enquiry, total 0 |
| F-006: no tyre size; a wash does not ask for the car | A | Optional vehicle type and plate on car-service bookings. A "Filter by tyre size" list on item and product sections when two or more sizes are listed | `transport_details` (vehicle); none (filter) | Not asked → vehicle stored. No filter → choosing 265/65 R17 hides the other size |
| F-007: roadside "Call now" does not dial | A | Hero toggles "Call now" and "WhatsApp", using the phone and WhatsApp in the Contact section, or else the business profile. Roadside services show "Call" instead of "Request" | none | Hero scrolled, towing opened a shop order → hero dials `tel:`, service says "Call", no "Request" |
| F-008: search data `LocalBusiness` | A | schema.org types for the 30 types (`lib/sharePreview.ts`): AutoRental, TravelAgency, MovingCompany, AutoDealer, BikeStore, AutoBodyShop, TireShop, AutoWash, AutoPartsStore, AutoRepair, AutomotiveBusiness, ProfessionalService, Store. Rides and carriers stay `LocalBusiness` on purpose, because schema.org has no type for them | none | `LocalBusiness` on 8 of 8 → MovingCompany, AutoRental, AutoDealer, AutoWash, TireShop, AutomotiveBusiness; taxi and courier `LocalBusiness` |
| F-009: no topic; import and price claims pass | A | Publish topic "Transport and logistics" (`transport`) for all 30 types. Guide page `/guide/transport` (draft, awaiting legal review). Wording warnings for "duty-free", "cheapest" and a licence "without a test" | `publish_acknowledgements` | Not asked → topic asked on 8 of 8 sites. Warned on 2 of 4 phrases → 4 of 4 |
| F-010: suggested sections | A | Transport defaults: hero, services, booking, quote request, parcel tracking, vehicles for sale, rentals, licences, FAQ, contact | none | Updated |
| F-011: booking, quotes, day rental, call links, phone layout work | A | Kept; checked again | — | Still works; 0 page errors and no sideways scroll at 375 px on 8 of 8 sites |
| Dispatch and driver app, live GPS, fleet and routes, proof of delivery, carrier and customs links | **B** | Plan only | — | `DEVELOPER_PLATFORM_PLAN.md` §7a |

## After-run (`TRANSPORT_AFTER=1 scripts/transport-audit-run.mjs`, `evidence/after/`, 10 Dec 2026, 196 checks)

| Check | Before | After |
|---|---|---|
| Templates show generic packages | 8 of 8 | 0 of 8 |
| Templates show "500+" | 4 of 8 | 0 of 8 |
| Template prices say what they are for | 0 of 8 | 6 of 8 (see notes) |
| Templates include licences or insurance | 0 of 8 | 3 of 8 (see notes) |
| Templates include vehicles or fleet | 0 of 8 | 3 of 8 (see notes) |
| Taxi transfer asks pick-up, drop-off, passengers, bags, flight | no | yes; stored for the owner |
| Car wash asks for the vehicle | no | yes; stored |
| Courier quote asks from, to, weight or size | no | yes; stored in `transport_details` |
| Moving quote asks from, to, home size, floors or lift | no (date only) | yes; stored |
| Parcel tracked by number | no | owner creates (201), moves to "On the way" (200); guest sees "On the way"; private note hidden |
| Rental: driver choice, licence tick, deposit | no | yes; stored with no licence number |
| Car for sale | "Buy Now", shop order | "Ask about this car" / "Book a viewing", enquiry with no price |
| Tyre-size filter | no | yes |
| Roadside hero dials, towing says Call | no / "Request" | yes / "Call" |
| Transport publish topic | — | 8 of 8 sites |
| Transport wording warnings | 2 of 4 phrases | 4 of 4 |
| Search data type | `LocalBusiness` (8 of 8) | MovingCompany, AutoRental, AutoDealer, AutoWash, TireShop, AutomotiveBusiness; taxi and courier `LocalBusiness` |
| Page errors / sideways scroll at 375 px | 0 / none | 0 / none |

Notes on the evidence:
- "Prices say what they are for" stays false for the Courier samples. They say "per parcel", and the check's word list
  ("per km, trip, day, kg or wash") does not include "parcel".
- "Licences or insurance" and "vehicles or fleet" stay false for some samples by design:
  - licences are shown by the taxi samples and the courier Premium; the courier Starter, car rental and car wash
    samples carry none in the words the check looks for;
  - vehicles are shown by the car rental samples and the car wash Starter; taxi and courier samples list rides and
    deliveries, not a fleet.
- "A visitor can send their location" stays false. A location is sent by WhatsApp, the hero button. A live location
  is builder B.
- "Fitting can be booked with the tyres" stays false. The from-scratch tyre site has no booking section; the Tire Shop
  starter Premium has "Book a fitting" as a separate service. Booking a fitting in the same step as buying the tyres
  is open for the owner.
- "Times offered in a day" depends on the hour of the run (taxi 16 → 10, wash 24 → 15).
- The first after-run gave three false negatives, fixed in the script:
  - textContent ran the labels together ("Collect fromDeliver to"), so the from/to check missed them;
  - quote details are in `transport_details`, not `notes`;
  - the hero "Call now" check picked up the owner's scroll button (now limited to `hero-contact`).
- The after-run found that published sites had no phone for the hero and service Call buttons, because the showroom
  profile has no phone. They now use the Contact section's phone, or else the business profile.

## Gates (10 Dec 2026)

- Frontend: lint, `tsc --noEmit`, Vitest 153 files / 2,381 tests, production build, `check:css`.
- Backend: `tsc --noEmit`, Jest 128 suites / 1,067 tests, DB tests 71 suites / 564 tests (with `transportBookings`, `transportRentals` and `parcelTracking`), `npm run docs:api`; migrate101 ran again
  without change.
- Findings: `scripts/validate-findings.mjs`, 11 valid.

## Open for the owner

- A lawyer's review of the guide page `/guide/transport` (draft), including the Road Transport Proclamation, plate,
  Bajaj and vehicle-import references.
- How long trip details (pick-up, drop-off, flight number) are kept in Orders (PDPP 1321/2024).
- Whether roadside help should take a location in the form (today by WhatsApp; live location is builder B).
- Booking a tyre fitting in the same step as buying tyres.
