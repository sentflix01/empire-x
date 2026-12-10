# What was built and how it was checked (10 Dec 2026)

Owner answers (10 Dec 2026), all four the recommended option:
- selling by weight: "Units + minimum + availability" (a unit on items with decimals for weight and volume, a minimum
  order applied on the server, available now, pre-order from a date or sold out, and a pick-up or delivery day)
- repeat orders: "Repeat requests" (every day or every week from a first day, up to 12 weeks, on items the owner marks
  repeatable)
- exporters and animals: "Both" (lot fields with "Request a sample" and "Ask for an offer", export quote fields, and an
  "Animals for sale" section with enquiries and viewings)
- also in the batch: starter content, search data and suggested sections; the Agriculture topic and warnings, a
  registration number and "Ask before buying"; vet visit details with Call; hectares and crop on field work and soil
  tests

English only. Decision record: `project-brain/DECISIONS.md`, "Agriculture & Farming: units and minimums,
availability, repeat requests, export lots, animals, farm visits".

**A** = no-code owner, built here. **B** = skilled developer or enterprise, planned only in
`docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## Findings and fixes

| Finding | Who | Fix | Flag | Before → after |
|---|---|---|---|---|
| F-001: one generic sample for all 30 types | A | Starter content per type (`frontend-next/lib/agricultureStarterContent.ts`) in four subcategory packs, plus packs for exporters, herds, vets, vet pharmacy, agrochemicals, machinery, irrigation, processing, certification, soil testing, farm software and extension. Items carry a unit and a minimum; prices are in ETB per unit, or "Ask for an offer" for lots. Registration and certificate lines where they apply. No invented numbers, yields or cures | `agriculture_starter_content` | "Starter Offer / Best Value" on 8 of 8 samples → 0 of 8. "500+" on 4 → 0. Hero "Contact Us" on 8 of 8 → "See our lots", "See what we sell", "See our services" or "See prices" |
| F-002: no unit or part quantity | A | Items gain a unit (kg, quintal, tonne, litre, tray, dozen, piece, head, bag, box, bunch, crate, stem). The order says "How many kg" and takes 2 decimals for weight and volume, whole numbers otherwise; the card says "per kg". Stored in `orders.amount` and `orders.unit` (migrate103); the owner prices one unit and the total is price × amount | `farm_units` | 2.5 kg of tomatoes refused, nothing stored → stored as 2.5 kg; feed 5.5 quintals stored |
| F-003: minimum not applied | A | Items gain a minimum order, shown on the card ("Minimum 50 pieces") and in the order; the server refuses less (422 `BELOW_MINIMUM`) | `farm_units` | 5 chicks and 1 quintal accepted → refused with "The minimum order is 50 pieces" / "5 quintals" |
| F-004: no season or pre-order | A | Availability: available now, pre-order from a date (the day must be from that date, up to 365 days ahead) or sold out (no Buy; 409 `SOLD_OUT`). An optional pick-up or delivery day (today to 60 days ahead) | `farm_units` | Out-of-season avocados "Buy Now" → "Pre-order: available from 10 Mar 2027"; the day and method stored |
| F-005: no repeat orders | A | Items marked repeatable offer "Repeat this order": every day or every week, from a first day, for 1–12 weeks. The order shows "N deliveries"; `orders.deliveries` stores the count and the owner prices one delivery | `repeat_orders` | One-off only → daily milk for 1 week (7 deliveries) and a weekly box for 4 weeks (4 deliveries) stored |
| F-006: export lots are shop products | A | Items marked as an export lot show origin, process, grade, altitude, harvest, bags and score as one line, with "Request a sample" and "Ask for an offer" (`/lot-request`) instead of Buy. Exporters' quotes ask the lot (from the site's lots), quantity and unit, destination, port and Incoterm | `export_lots` | "Buy Now" on a lot, generic sample request → facts line, no Buy; sample request stored with lot, amount, destination, port and Incoterm |
| F-007: a vet visit asks nothing; Call does not dial | A | Vet bookings ask which animals, how many, what is wrong, the area, a landmark (optional) and "urgent". Starter content turns the hero Call on; a vet's services named "emergency", "urgent" or "24/7" say Call | `farm_details` (visit); none (Call) | Name and phone only → animals, count, problem, area and urgent stored. Hero Call → `tel:`; "Request" → "Call" |
| F-008: live animals say "Buy Now" | A | "Animals for sale" section (Freemium): breed, age, sex, weight and vaccinations. "Ask about this animal" and "Book a viewing" (today to 60 days ahead) are stored as enquiries with no price, closed after 14 days; the owner cannot price one | `animal_enquiries` | "Buy Now" → facts line with "Ask about this animal · Book a viewing"; viewing stored as an enquiry |
| F-009: no registration line; pesticides with Buy | A | Items gain "Registration no." and "Ask before buying", which replaces Buy with a question (`/item-enquiry`, an enquiry with no price; 409 `ASK_FIRST` on `/requests`) | `farm_units` | Free text and Buy → "Registration no. …" and "Ask before buying"; question stored as an enquiry |
| F-010: ploughing asks no hectares or place | A | Farm Machinery and Irrigation quotes ask the hectares, crop (optional) and area | `farm_details` | Not asked → 4 ha, wheat, "Asella, Kebele 02" stored |
| F-011: a soil test asks no crop | A | Soil Testing, Extension and Irrigation bookings ask the crop and, optionally, hectares and area | `farm_details` | Not asked → wheat, 1.5 ha stored |
| F-012: search data `LocalBusiness` | A | schema.org types for the 30 types (`lib/sharePreview.ts`): VeterinaryCare, Store (vet pharmacy, agri supplies, machinery, irrigation, seed, agrochemical, feed mill), GardenStore (horticulture), ProfessionalService (certification, soil testing, farm software, extension). Farms, exporters and cooperatives stay `LocalBusiness`, because schema.org has no farm type | none | `LocalBusiness` on 10 of 10 → VeterinaryCare, Store (3), ProfessionalService; farms stay `LocalBusiness` |
| F-013: no topic; organic, yield and pest promises pass | A | Publish topic "Farm produce, animals and farm inputs" (`agriculture`) for all 30 types and any site with an Animals section. Guide page `/guide/agriculture` (draft, awaiting legal review). New warnings for "100% organic", "no chemicals", "certified organic", "doubles your yield", "guaranteed harvest", "lays every day", "kills all pests", "safe for everyone", "no side effects" and "cures all diseases" | `publish_acknowledgements` | Not asked → asked on 10 of 10 sites. Warned on 3 of 7 phrases → 7 of 7 |
| F-014: suggested sections | A | Agriculture defaults: hero, items, services, quote request, booking, animals, certifications, gallery, FAQ, contact | none | Updated |
| F-015: requests, bookings, quotes, tractor hire, click-to-call and the phone layout work | A | Kept; checked again | — | Still works; 0 page errors and no sideways scroll at 375 px on 10 of 10 sites |
| EUDR traceability, ECTA and ECX links, export contracts, farm and herd management, input marketplaces with agents, price feeds, e-vouchers, sensors, cold chain | **B** | Plan only | — | `DEVELOPER_PLATFORM_PLAN.md` §7a |

## After-run (`AGRI_AFTER=1 scripts/agriculture-audit-run.mjs`, `evidence/after/`, 10 Dec 2026, 240 checks)

| Check | Before | After |
|---|---|---|
| Templates show generic packages | 8 of 8 | 0 of 8 |
| Templates show "500+" | 4 of 8 | 0 of 8 |
| Template hero button | "Contact Us" (8 of 8) | "See our lots", "See what we sell", "See our services", "See prices" |
| Template prices say the unit | 0 of 8 | 8 of 8 |
| Templates include a licence, registration or certificate | 0 of 8 | 8 of 8 |
| Tomatoes: unit, 2.5 kg, minimum, day | no; refused | "How many kg", step 0.01, minimum, day; 2.5 kg stored |
| Out-of-season avocados | "Buy Now" | "Pre-order: available from 10 Mar 2027" |
| Weekly box and daily milk repeat | no | 4 and 7 deliveries stored |
| Chicks below the minimum (5 of 50) | accepted | refused; 50 stored |
| Feed 1 quintal (minimum 5); 5.5 quintals | accepted; whole numbers | refused; 5.5 stored |
| Coffee lots | free text, "Buy Now" | facts line, no Buy; sample request stored |
| Coffee quote asks quantity, destination, lot | no, no, no | yes, yes, yes |
| Vet visit asks animals, place, problem | no | yes; stored |
| Vet hero Call; emergency service | `#section-1`; "Request" | `tel:`; "Call" |
| Livestock | "Buy Now" | animal facts, "Ask about this animal · Book a viewing"; viewing stored as an enquiry |
| Agrochemicals: registration; ask before buying | no; Buy | yes; question stored as an enquiry |
| Ploughing quote asks hectares and place | no | yes; stored |
| Soil test asks crop and field size | no | yes; stored |
| Agriculture wording warnings | 3 of 7 phrases | 7 of 7 |
| Agriculture publish topic | — | 10 of 10 sites |
| Search data type | `LocalBusiness` (10 of 10) | VeterinaryCare, Store (3), ProfessionalService; 5 farms stay `LocalBusiness` |
| Page errors / sideways scroll at 375 px | 0 / none | 0 / none |

Notes on the evidence:
- The unit check's word list (kg, tray, litre, quintal) does not include "pieces" or "boxes". The chicks order says
  "How many pieces" and the vegetable box "How many boxes"; both are units, and whole numbers are right for them.
- The milk has no minimum in the after-run's data, so "order shows a minimum" stays false there by design.
- The chicks are not repeatable in the after-run's data, so "order can repeat" stays false there by design.
- The Veterinary Services samples no longer mention a season or a bulk request; neither belongs on a vet's site (the
  old "bulk" match came from the generic sample).
- "Search data type" stays `LocalBusiness` for the coffee, vegetable, poultry, dairy and livestock farms; schema.org has
  no farm type.
- The tractor hire does not ask where the farm is. Hire by the day is the Construction equipment kind (delivery to
  the site is asked only when delivery is chosen); the ploughing quote asks the hectares and the area.
- "Test says how results come back" stays false: the soil lab's owner text in the after-run does not say it. The
  starter content's FAQ covers it.
- The first after-run (240 checks) showed the coffee quote with no lot to choose: the quote form was not given the
  site's lots. Fixed (`siteExportLots` in `SectionRenderer.tsx`, passed to the quote section and the quote sheet) and run again.
- "Times offered in a day" depends on the hour of the run.

## Also fixed

- Orders showed "Question about a vehicle" for any enquiry without a title (construction and transport too); it now
  says "A question (no price)".

## Gates (10 Dec 2026)

- Frontend: lint, `tsc --noEmit`, Vitest 157 files / 2,519 tests, production build, `check:css`.
- Backend: `tsc --noEmit`, Jest 130 suites / 1,097 tests, DB tests 75 suites / 582 tests (with `farmOrders` and
  `farmEnquiries`), `npm run docs:api`; migrate103 ran twice.
