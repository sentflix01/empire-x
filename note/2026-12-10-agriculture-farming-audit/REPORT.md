# Agriculture & Farming audit: can a no-code farm, exporter, vet, input shop or tractor owner build a real site and take orders?

**Date:** 10 Dec 2026
**Scope:** the 30 Agriculture & Farming types (4 subcategories)
**Environment:** local stack, Chromium at 1440 and 375 px
**Method:** the same as the earlier category audits in `note/` (Business & Commerce to Construction & Trade)
**Also in this folder:**
- [findings/](findings/) (F-001 to F-015)
- [research/market-and-rules.md](research/market-and-rules.md): from search excerpts only (direct page reads were not
  used). Each point is marked seen [S] or inferred [U].
- [scripts/agriculture-audit-run.mjs](scripts/agriculture-audit-run.mjs) and its results in `evidence/run/` (244
  checks)

**Two kinds of builder** (standing rule, `project-brain/DECISIONS.md`):
- **A. No-code owner:** a farm, coffee or flower exporter, poultry or dairy farm, livestock seller, farm vet, input,
  seed, feed or machinery business, soil lab or cooperative, using a template or builder sections. Built in the next
  phase.
- **B. Skilled developer or enterprise:** EUDR traceability, farm management and herd records, input marketplaces with
  agents, ECX and market-price links. Planned only, in `docs/product/DEVELOPER_PLATFORM_PLAN.md`.

## 1. Summary

Agriculture sells **by weight, by season and in bulk**: tomatoes by the kg, feed by the quintal, eggs by the tray,
milk every morning, chicks from the next hatch, a coffee lot after a sample. Services go **to the farm**: a vet for
a sick cow, a tractor for 4 hectares.

**What works (F-015):**
- Coffee, chicks, milk, feed, a vegetable box and a ram are stored as requests the owner prices.
- A farm visit (1,000 ETB) and a soil test (800 ETB) are booked and confirmed.
- Coffee sample and ploughing quotes are stored.
- A tractor is hired by the day (2 days, 12,000 ETB).
- Every site has click-to-call and WhatsApp links. All ten sites fit a 375 px phone with no page errors.

**What does not:**
- **Nothing can be ordered by the kg (F-002).** The quantity has no unit and takes whole numbers only; 2.5 kg of
  tomatoes is refused and nothing is stored; "2" on coffee priced per kg could be 2 kg or 2 bags.
- **Minimum orders are not applied (F-003).** 5 chicks ("Minimum 50") and 1 quintal of feed ("Minimum 5") are
  accepted.
- **No season, next harvest or pre-order (F-004).** Out-of-season avocados say "Buy Now"; no pick-up or delivery day.
- **No repeat orders (F-005).** Daily milk and a weekly vegetable box are one-off requests.
- **Export lots are shop products (F-006).** Grade, process and altitude are free text; "Buy Now" on an export lot; the
  sample request asks no lot, quantity, destination or Incoterm.
- **A farm vet's visit asks nothing about the animals or the farm (F-007).** Hero "Call now" does not dial;
  "Emergency calving" says "Request".
- **Live animals say "Buy Now" (F-008).** No question or viewing.
- **Pesticides and vet drugs have no registration line and a Buy button (F-009).**
- **Ploughing asks no hectares or location (F-010);** a soil test asks no crop (F-011).

**Templates:** all four types checked start from one generic shop sample ("Starter Offer / Best Value / Premium
Package", hero "Contact Us"); Premium adds an invented "500+" (F-001). Suggested sections are hero, items, about and
contact (F-014).

**Search data:** every site is `LocalBusiness`, the vet included (F-012).

**Rules:** no Agriculture topic. "100% organic, no chemicals ever", "Doubles your yield in one season", "Kills all
pests, safe for everyone" and "Our feed makes chickens lay every day" pass without a warning (F-013).

## 2. How real farm and agri-business sites work (the bar)

| Subcategory | Real-site order | What visitors do |
|---|---|---|
| Crops & plantations | 1. What is in season, with a unit (per kg, quintal, crate)<br>2. Next harvest and pre-orders<br>3. Pick-up days or delivery<br>4. Boxes every week<br>5. For exporters: lots (region, process, grade, altitude, bags), certificates, "Request a sample" | Order by weight; pre-order a harvest; subscribe to a box; request a sample or an offer (FOB, CIF) |
| Livestock & animal health | 1. Eggs by the tray, milk by the litre, chicks by the hatch<br>2. Daily or weekly delivery<br>3. Animals with breed, age, weight<br>4. Vet: Call, farm visits, vaccination per animal | Order a tray or a hatch; start daily milk; ask about an animal and view it; call or book a vet to the farm |
| Inputs & equipment | 1. Products with registration number, crop and pack size<br>2. Price per bag or quintal, minimum order<br>3. Delivery days<br>4. Tractor hire and field work per hectare | Order feed or fertiliser in bulk; ask about a pesticide; book ploughing for hectares |
| Processing & services | 1. Tests or services per sample<br>2. How results come back<br>3. Certificates and members (cooperatives)<br>4. Contact and booking | Book a soil test; ask the cooperative to buy or sell |

## 3. Gap matrix (before)

| Pattern | Our closest piece | Rating | Who | Evidence |
|---|---|---|---|---|
| Ask to order, owner sets the price | request to order | ✅ | A | F-015 |
| Book a visit or a test | `booking` + services | ✅ (generic fields) | A | F-007, F-011 |
| Hire a tractor by the day | `rentals` (equipment kind) | ✅ | A | F-015 |
| Quotes | `quote_request` | ◐ (generic fields) | A | F-006, F-010 |
| **Units and part quantities (kg, quintal, litre)** | whole-number quantity, no unit | ✗ | A | F-002 |
| Minimum order | coupons only | ✗ | A | F-003 |
| **Season, next harvest, pre-order, pick-up day** | none | ✗ | A | F-004 |
| **Repeat orders (daily milk, weekly box)** | weekly series for bookings only | ✗ | A | F-005 |
| Lots with grade, process, altitude; sample request | items free text, generic quote | ◐ | A | F-006 |
| Animals, problem and farm location on vet visits; Call | visit fields for trades only | ◐ | A | F-007 |
| Animals for sale with enquiry and viewing | product card, "Buy Now" | ✗ | A | F-008 |
| Registration number; ask before buying | free text; Buy only | ✗ | A | F-009 |
| Hectares and farm location on field work | free text | ✗ | A | F-010 |
| Starter content per type | one generic sample | ✗ | A | F-001 |
| schema.org types | `LocalBusiness` | ◐ | A | F-012 |
| Registration, organic, animal-health and claim rules | general claims rule | ◐ | A | F-013 |
| Suggested sections | hero, items, about, contact | ◐ | A | F-014 |
| EUDR plot geolocation and due diligence, ECTA traceability, ECX and export-licence links | none | plan only | **B** | `DEVELOPER_PLATFORM_PLAN.md` |
| Farm management, herd and flock records, input marketplace with agents, price feeds, e-voucher links, sensors | none | plan only | **B** | `DEVELOPER_PLATFORM_PLAN.md` |

## 4. Scorecard (before)

Each pair of scores is "build a site / take an order or job online", each out of 4.

| Subcategory | Before |
|---|---|
| Crops & plantations | 2 / 1 (no unit or part quantity; no season or pre-order; export lots with "Buy Now"; generic sample request) |
| Livestock & animal health | 2 / 2 (vet visits book without animals or place; no daily milk; animals with "Buy Now"; minimum not applied) |
| Inputs & equipment | 2 / 2 (feed in whole "items", minimum not applied; no registration line; tractor hire works; ploughing without hectares) |
| Processing & services | 2 / 3 (soil test books; no crop; generic content) |

## 5. Recommendations

| Change | Fixes | Who |
|---|---|---|
| Agriculture starter content for all 30 types: products with a unit, a season or next batch, sample or bulk requests, licence and certificate lines, FAQ; no invented numbers | F-001, F-014 | A |
| **Units on items** (kg, quintal, tray, litre, head, bag, bunch, piece) shown on the card and the order; decimals for weight and volume; the unit stored and shown in Orders | F-002 | A |
| **Minimum order** on items, shown and applied on the server | F-003 | A |
| **Availability** on items (now, from a date as a pre-order, sold out) and an optional pick-up or delivery day | F-004 | A |
| **Repeat requests** for items the owner marks repeatable: every day or every week, a start date, up to 12 weeks | F-005 | A |
| **Lot fields** for export crops (origin, process, grade, altitude, harvest, bags, score), "Request a sample" and "Ask for an offer"; export quote fields (lot, quantity and unit, destination, Incoterm) | F-006 | A |
| **Farm visit details** for vets and advisers (animal, how many, problem, area, landmark, urgent); hero Call and Call on emergency services | F-007 | A |
| **Animals for sale** section (breed, age, sex, weight, vaccinated) with "Ask about this animal" and "Book a viewing" as enquiries | F-008 | A |
| **Registration no.** on items; "Ask before buying" replaces Buy with an enquiry | F-009 | A |
| Field-work quote fields (hectares, crop, area, date); soil test crop and field size | F-010, F-011 | A |
| schema.org types (VeterinaryCare, Store) | F-012 | A |
| "Agriculture, animals and farm inputs" publish topic and guide (draft, awaiting legal review); warnings for organic, yield, pest and animal-health promises | F-013 | A |
| EUDR traceability, ECX and export links, farm and herd management, input marketplaces, price feeds | — | **B** (plan only) |

## 6. Questions for the owner

1. **Selling by weight:** add units with part quantities, a minimum order and availability (in season, pre-order from
   a date, sold out) with a pick-up or delivery day (recommended), units and minimum only, or keep "Quantity"?
2. **Repeat orders:** let visitors ask for an item every day or every week (up to 12 weeks) on items the owner marks
   repeatable (recommended), or not now?
3. **Exporters and animals:** lot fields with "Request a sample" and export quote fields, and an "Animals for sale"
   section with enquiries and viewings (recommended), one of them, or neither?
4. **Batch:** which of these go in?
   - starter content, search data and suggested sections
   - the Agriculture topic and warnings, registration number and "Ask before buying"
   - farm visit details for vets with Call; hectares and crop on field work and soil tests

## 7. Owner decisions (10 Dec 2026)

All recommended options were chosen:

1. **Selling by weight:** a unit on items (kg, quintal, tray, litre, head, bag, bunch, piece) shown on the card and the
   order; decimals for weight and volume; a minimum order applied on the server; availability (available now,
   pre-order from a date, sold out) with an optional pick-up or delivery day.
2. **Repeat orders:** on items the owner marks repeatable, visitors ask for every day or every week, from a start
   date, for up to 12 weeks; stored with the request; the owner prices it once.
3. **Exporters and animals:** both.
   - Lot fields for export crops (origin, process, grade, altitude, harvest, bags, score) with "Request a sample" and
     "Ask for an offer"; export quote fields (lot, quantity and unit, destination, Incoterm).
   - An "Animals for sale" section (breed, age, sex, weight, vaccinated) with "Ask about this animal" and "Book a
     viewing" stored as enquiries with no price.
4. **Batch:**
   - starter content, search data and suggested sections
   - the Agriculture topic and warnings, a registration number on items and "Ask before buying"
   - farm visit details for vets (animal, how many, problem, area, landmark, urgent) with Call
   - hectares and crop on field work and soil tests

## 8. After (10 Dec 2026)

Built for builder A as decided above. Details and the after-run are in [IMPLEMENTATION.md](IMPLEMENTATION.md)
(`evidence/after/`, 240 checks).

| Subcategory | Before | After |
|---|---|---|
| Crops & plantations | 2 / 1 | 4 / 4 (units with decimals and a minimum; pre-order from a date; pick-up or delivery day; weekly boxes; export lots with facts, "Request a sample" and "Ask for an offer"; export quotes with lot, quantity, destination and Incoterm) |
| Livestock & animal health | 2 / 2 | 4 / 4 (eggs by the tray, chicks with a minimum, daily milk; animals for sale with questions and viewings; vet visits with animals, problem and area; hero Call and "Call" on emergency services) |
| Inputs & equipment | 2 / 2 | 4 / 4 (feed by the quintal with a minimum; registration numbers and "Ask before buying"; ploughing quotes with hectares, crop and area; tractor hire kept) |
| Processing & services | 2 / 3 | 3 / 4 (soil tests ask the crop and field size; certificates with numbers and dates; how results come back is left to the owner's text) |

**Still open:**
- A lawyer's review of `/guide/agriculture` (proclamation numbers, the EUDR date, ECTA rules).
- How long farm visit details with areas are kept in Orders.
- Whether a repeat request should become one order per delivery, and payment per delivery.
- Where the tractor goes on a hire by the day when delivery is not chosen.

Builder B (EUDR traceability, ECTA and ECX links, export contracts, farm and herd management, input marketplaces with
agents, price feeds, e-vouchers, sensors, cold chain) is planned in `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.
