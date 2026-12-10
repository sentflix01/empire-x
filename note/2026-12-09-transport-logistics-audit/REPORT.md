# Transport & Logistics audit: can a no-code taxi, courier, mover, car rental, dealer or car wash build a real site and take jobs?

**Date:** 9 Dec 2026
**Scope:** the 30 Transport & Logistics types (5 subcategories)
**Environment:** local stack, Chromium at 1440 and 375 px
**Method:** the same as the Business & Commerce, Health, Beauty, Food, Hospitality, Professional and Education audits in `note/`
**Also in this folder:**
- [findings/](findings/) (F-001 to F-011)
- [research/market-and-rules.md](research/market-and-rules.md): from search excerpts only, because the session's
  network blocked full reads of the primary pages. Each point is marked seen [S] or inferred [U].
- [scripts/transport-audit-run.mjs](scripts/transport-audit-run.mjs) and its results in `evidence/run/` (184 checks)

**Two kinds of builder** (standing rule, `project-brain/DECISIONS.md`):
- **A. No-code owner:** a taxi, Bajaj or shuttle operator, courier, mover, car rental, car dealer, car wash, tyre or
  parts shop, or roadside help, using a template or builder sections. Built in the next phase.
- **B. Skilled developer or enterprise:** its own dispatch app, live GPS tracking, fleet and route management, or
  links to carriers and customs. Planned only, in `docs/product/DEVELOPER_PLATFORM_PLAN.md`.

## 1. Summary

Transport sells **trips, deliveries and vehicle time**: an airport pick-up, a parcel to Hawassa, a two-bedroom move, a
car for three days, a full wash. Every one of these needs **where, what and which vehicle** before the owner can
accept it.

**What works (F-011):**
- An airport transfer (1,200 ETB) and a car wash (400 ETB) are booked and confirmed.
- Courier and moving quotes are stored in Orders.
- A car is rented for 3 days (10,500 ETB), with "Pick-up" and "Return" labels.
- Every site has click-to-call and WhatsApp links. All eight sites fit a 375 px phone with no page errors.

**What does not:**
- **Rides do not ask where to (F-002).** A transfer booking asks only name, phone, email and a note; no pick-up,
  drop-off, passengers or flight number. A 60-minute ride also blocks the whole business for that hour.
- **Courier and moving quotes use the accountant's form (F-003).** There are no from/to, weight, size, home-size or
  floor fields, and parcels cannot be tracked.
- **Car rental has no "with driver", deposit or licence (F-004).**
- **A car for sale says "Buy Now" (F-005).** It opens a shop order for a 1,950,000 ETB car, with no year, mileage or
  fuel fields and no viewing or test drive.
- **Tyres cannot be found by size, and a car wash does not ask for the car (F-006).**
- **"Call now" on roadside help does not dial (F-007).** A towing service opens a shop order.

**Templates:** all four types checked start from one generic sample ("Standard Service / Express Service", "Starter
Offer / Best Value", hero "Request Delivery" even on a taxi or car wash). Premium adds an invented "500+" (F-001).

**Search data:** every site is `LocalBusiness` (F-008).

**Rules:** nothing reminds owners about licences, plates, insurance or vehicle-import claims. "Duty-free cars for
everyone" and "Cheapest tyres in Ethiopia" pass without a warning (F-009).

## 2. How real transport sites work (the bar)

| Subcategory | Real-site order | What visitors do |
|---|---|---|
| Passenger transport | 1. Hero "Book a ride"<br>2. Rides and fares (per trip, "from")<br>3. Vehicles<br>4. Booking<br>5. Licences and safety<br>6. Call or Telegram | Book with pick-up, drop-off, time, passengers (flight for airport); call |
| Cargo & delivery | 1. Hero "Get a quote"<br>2. Delivery options by weight and area<br>3. Quote form<br>4. Track a parcel<br>5. Business plans<br>6. Contact | Quote with from/to and weight; book a pick-up; track by number |
| Moving | 1. Hero<br>2. Moves<br>3. Quote (home size, floors, date)<br>4. Trucks<br>5. FAQ | Quote with from/to, inventory, floors |
| Vehicle sales & leasing | 1. Cars in stock (year, km, fuel, gearbox, duty)<br>2. Car page<br>3. Enquiry or viewing | Ask about a car; book a viewing or test drive |
| Car rental | 1. Cars by the day<br>2. With driver or self-drive<br>3. Deposit and licence rules<br>4. Dates | Rent with or without driver |
| Repair & parts | 1. Services and prices per car type<br>2. Booking<br>3. Parts or tyres by size | Book a wash or repair (car and plate); find a tyre by size |
| Driver & road services | 1. "Call now"<br>2. Services<br>3. Area covered | Call or WhatsApp at once |

## 3. Gap matrix (before)

| Pattern | Our closest piece | Rating | Who | Evidence |
|---|---|---|---|---|
| Book a time (ride, wash) | `booking` + services | ✅ | A | F-011 |
| Quote requests | `quote_request`, "Get Quote" | ◐ (generic fields) | A | F-003 |
| Rent a car by the day | `rentals` (vehicle) | ◐ | A | F-004 |
| Click-to-call, WhatsApp | contact | ✅ | A | F-011 |
| **Pick-up, drop-off, passengers, flight on a ride** | note field only | ✗ | A | F-002 |
| Several rides at the same time | one booking per slot (staff from Beauty can help) | ◐ | A | F-002 |
| **From/to, weight, size; home size and floors** | free text | ✗ | A | F-003 |
| **Parcel tracking by number** | none | ✗ | A | F-003 |
| With driver, deposit, licence on a rental | FAQ text | ✗ | A | F-004 |
| **Car listings with year, km, fuel; enquiry or viewing** | product card, "Buy Now" | ✗ | A | F-005 |
| Vehicle type and plate on bookings | none | ✗ | A | F-006 |
| Tyre size search | none | ✗ | A | F-006 |
| Hero "Call now" that dials | anchor link | ✗ | A | F-007 |
| Starter content per type | one generic sample | ✗ | A | F-001 |
| schema.org transport types | `LocalBusiness` | ✗ | A | F-008 |
| Licence, insurance, import and price rules | general rules only | ◐ | A | F-009 |
| Suggested sections | hero, services, pricing, contact | ◐ | A | F-010 |
| Live GPS tracking, driver app, dispatch | none | plan only | **B** | `DEVELOPER_PLATFORM_PLAN.md` |
| Fleet, routes, proof of delivery, carrier and customs links | none | plan only | **B** | `DEVELOPER_PLATFORM_PLAN.md` |

## 4. Scorecard (before)

Each pair of scores is "build a site / take a job online", each out of 4.

| Subcategory | Before |
|---|---|
| Passenger transport | 2 / 2 (books a time; no route, one ride an hour) |
| Cargo & delivery | 2 / 1 (quote stored without from/to or weight; no tracking) |
| Vehicle sales & leasing | 2 / 1 (car is a shop order; no viewing) |
| Repair & parts | 2 / 2 (wash books; no car, no tyre size) |
| Driver & road services | 2 / 1 (call link exists; hero "Call now" does not dial) |

## 5. Recommendations

| Change | Fixes | Who |
|---|---|---|
| Transport starter content for all 30 types: rides, deliveries, cars, washes and tyres with what each price is for; vehicles; licence line; no invented numbers | F-001 | A |
| **Trip details on Transport bookings:** pick-up, drop-off, passengers, bags, optional flight number; shown in Orders. "You pay the driver" wording. Parallel rides through the number of vehicles. | F-002 | A |
| **Transport quote fields:** from and to, weight and size (parcels); home size, floors and lift (moves); shown in Orders | F-003 | A |
| **Parcel tracking:** a reference number on a delivery the owner moves through picked up → on the way → delivered, with a public status page (no live GPS) | F-003 | A |
| **Rental options per car:** with driver and its price, deposit, licence needed; the booking asks which and the licence number | F-004 | A |
| **Vehicles for sale section:** year, mileage, fuel, gearbox, duty status; "Ask about this car" and "Book a viewing" stored as enquiries, not shop orders | F-005 | A |
| Optional vehicle (type and plate) on bookings; tyre size filter on items | F-006 | A |
| Hero button can call or WhatsApp; roadside services say "Call" | F-007 | A |
| schema.org types for all 30 | F-008 | A |
| "Transport" publish topic and guide page (draft, awaiting legal review); wording warnings for duty-free, cheapest, licence without test | F-009 | A |
| Suggested sections per subcategory | F-010 | A |
| Dispatch and driver app, live GPS, fleet and route management, carrier and customs links | — | **B** (plan only) |

## 6. Questions for the owner

1. **Ride bookings:** add pick-up, drop-off, passengers, bags and flight number to Transport bookings, with parallel
   rides by number of vehicles (recommended)? Or keep the note field?
2. **Delivery and moving:** add Transport fields to the quote form and parcel tracking by reference number that the
   owner updates (recommended), quote fields only, or neither? Live GPS stays builder B.
3. **Cars:** a "Vehicles for sale" section with year, mileage, fuel and "Ask about this car / Book a viewing", plus
   rental options (with driver, deposit, licence) (recommended)? Should the visitor's licence number be stored? We
   recommend asking only "I have a valid licence" and checking the card at pick-up, so we keep no licence numbers.
4. **Batch:** which of these go in?
   - starter content, search data and suggested sections
   - the Transport topic and warnings
   - the vehicle and tyre-size fields on bookings and items, and the hero "Call now"

## 7. Owner decisions (10 Dec 2026)

All recommended options were chosen:

1. **Ride bookings:** pick-up, drop-off, passengers, bags and an optional flight number on Transport bookings, shown
   in Orders, with "You pay the driver" wording. The owner sets how many vehicles there are, so several rides can be
   booked at the same time.
2. **Delivery and moving:** Transport quote fields (from and to; weight and size for parcels; home size, floors and
   lift for moves), plus parcel tracking by a reference number that the owner moves through picked up → on the way →
   delivered, on a public status page. Live GPS stays builder B.
3. **Cars:**
   - A "Vehicles for sale" section with year, mileage, fuel, gearbox and duty status. "Ask about this car" and
     "Book a viewing" are stored as enquiries, not shop orders.
   - Rental options per car: with a driver and its price, a deposit, and a licence requirement.
   - Renters only tick "I have a valid licence"; the card is checked at pick-up, and no licence numbers are stored.
4. **Batch:**
   - starter content, search data and suggested sections
   - the Transport topic and warnings
   - the vehicle field on bookings, the tyre-size filter, and a hero button that can call or WhatsApp

## 8. After (10 Dec 2026)

Built for builder A as decided above. Details and the after-run are in [IMPLEMENTATION.md](IMPLEMENTATION.md)
(`evidence/after/`, 196 checks).

| Subcategory | Before | After |
|---|---|---|
| Passenger transport | 2 / 2 | 4 / 4 (pick-up, drop-off, passengers and flight; several rides at the same time) |
| Cargo & delivery | 2 / 1 | 4 / 3 (from, to and load on quotes; tracking by number, updated by the owner; no live GPS) |
| Vehicle sales & leasing | 2 / 1 | 4 / 4 (cars for sale with viewing enquiries; rental with driver, deposit and licence tick) |
| Repair & parts | 2 / 2 | 4 / 3 (the car on wash bookings; tyre-size filter; fitting is booked separately) |
| Driver & road services | 2 / 1 | 4 / 3 (hero Call and WhatsApp dial; "Call" on services; location by WhatsApp) |

**Still open:**
- A lawyer's review of `/guide/transport`.
- How long trip details are kept in Orders.
- A location in the roadside form (today by WhatsApp).
- Booking a tyre fitting with the tyres.

Builder B (dispatch and driver app, live GPS, fleet and routes, proof of delivery, carrier and customs links) is
planned in `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.
