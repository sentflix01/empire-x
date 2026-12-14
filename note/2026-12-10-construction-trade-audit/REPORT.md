# Construction & Trade audit: can a no-code builder, plumber, solar company, equipment renter or cleaner build a real site and take jobs?

**Date:** 10 Dec 2026
**Scope:** the 30 Construction & Trade types (5 subcategories)
**Environment:** local stack, Chromium at 1440 and 375 px
**Method:** the same as the Business & Commerce, Health, Beauty, Food, Hospitality, Professional, Education and Transport audits in `note/`
**Also in this folder:**
- [findings/](findings/) (F-001 to F-014)
- [research/market-and-rules.md](research/market-and-rules.md): from search excerpts only (direct page reads were not
  used). Each point is marked seen [S] or inferred [U].
- [scripts/construction-audit-run.mjs](scripts/construction-audit-run.mjs) and its results in `evidence/run/` (221
  checks)

**Two kinds of builder** (standing rule, `project-brain/DECISIONS.md`):
- **A. No-code owner:** a contractor, developer, architect, plumber or electrician, tile or paint shop, solar company,
  equipment renter, cleaner or security company, using a template or builder sections. Built in the next phase.
- **B. Skilled developer or enterprise:** its own project-management and client portal, estimating software, field
  dispatch, BIM or permit-system links. Planned only, in `docs/product/DEVELOPER_PLATFORM_PLAN.md`.

## 1. Summary

Construction & Trade sells **jobs at a place**: a house on a plot in Ayat, a leak in a Bole flat, a 3 kW system on a
roof, an excavator on a site for three days, a weekly cleaning. Before an owner can price any of them they need
**where, how big and what exactly**, and visitors need to trust that the business is registered and has done this
work before.

**What works (F-014):**
- A design consultation (1,500 ETB, in person, phone or video), a plumber's visit (500 ETB) and a home cleaning
  (1,200 ETB, with "the same time every week for 2–12 weeks") are booked and confirmed.
- Builder, solar and security quotes are stored in Orders.
- An excavator is hired for 3 days (84,000 ETB).
- Every site has click-to-call and WhatsApp links. All nine sites fit a 375 px phone with no page errors.

**What does not:**
- **A building quote asks none of the basics (F-002).** No site location, size, floors, drawings or permit; budget
  bands end at "Over 200,000 ETB", so a house and a small repair look the same; no site visit.
- **Projects cannot show scale, and are Premium (F-003).** No place, size, year or value on a project card.
- **A contractor grade is free text (F-004).** No category, grade, number or expiry; templates show no licence.
- **A developer's flat says "Buy Now" (F-005).** A 6,500,000 ETB apartment opens a shop order; no size, completion,
  payment plan or viewing; nothing about off-plan sales under the new developer law.
- **Home visits do not ask where to come (F-006).** The plumber's and the cleaner's bookings ask no address and no
  problem; the plumber's hero "Call now" does not dial; no site says which areas it serves.
- **Solar, equipment hire, cleaning and security get generic forms (F-007 to F-009).** No "what do you want to
  power", no operator or site for an excavator (the form calls it a "vehicle" with "pick-up"), no rooms for a
  cleaning, no guards or shifts for security.
- **Tiles per m² are ordered in pieces (F-010).**

**Templates:** all four types checked start from one generic shop sample ("Starter Offer / Best Value / Premium
Package" with "Buy Now", hero "Contact Us"). Premium adds an invented "500+" (F-001).

**Search data:** every site is `LocalBusiness` (F-011).

**Rules:** no Construction topic. "Lifetime warranty on every roof", "100% waterproof forever" and "Never pay an
electricity bill again" pass without a warning (F-012).

## 2. How real construction and trade sites work (the bar)

| Subcategory | Real-site order | What visitors do |
|---|---|---|
| Builders & contractors | 1. Hero "Get a free quote"<br>2. What we build (per m² or "from")<br>3. Projects with place, size, year<br>4. Grade and licences<br>5. Quote form or site visit<br>6. Contact | Ask for a quote with location, size, drawings and budget; ask for a site visit |
| Real estate developers | 1. Projects and units (type, m², floor, price)<br>2. Ready date and payment plan<br>3. Title and licence<br>4. Site visit | Ask about a unit; book a site visit |
| Design & inspection | 1. Portfolio<br>2. Fees (per m²)<br>3. Consultation booking | Book a consultation (studio, site or video) |
| Specialist trades | 1. "Call now" / emergency<br>2. Services and call-out fee<br>3. Areas served<br>4. Book a visit (address, problem, photos)<br>5. Products per m² (tile, paint) | Call; book a visit at home; order by m² |
| Energy, equipment & safety | 1. Packages by kW / kWh with specs<br>2. Sizing estimate<br>3. Quote<br>4. Machines by day / week, with or without operator, delivery to site | Ask for a solar quote; hire a machine for dates with the site |
| Property services | 1. Prices per visit or month<br>2. Book once or every week (rooms, m²)<br>3. Guards and shifts quote<br>4. Licence | Book a cleaning; ask for guards |

## 3. Gap matrix (before)

| Pattern | Our closest piece | Rating | Who | Evidence |
|---|---|---|---|---|
| Book a visit or consultation | `booking` + services (meeting modes) | ✅ | A | F-014 |
| The same time every week | weekly series (Education) | ✅ | A | F-014 |
| Quote requests | `quote_request` | ◐ (generic fields) | A | F-002 |
| Hire by the day | `rentals` (vehicle) | ◐ (car words) | A | F-008 |
| Click-to-call, WhatsApp | contact; hero Call toggle (Transport) | ◐ (off in templates) | A | F-006 |
| **Location, size, drawings, permit on a building quote; budgets in millions** | free text, bands to 200,000 | ✗ | A | F-002 |
| Site visit request | none | ✗ | A | F-002 |
| Projects with place, size, year | portfolio (Premium), free text | ◐ | A | F-003 |
| **Contractor grade, number, expiry** | certifications free text | ◐ | A | F-004 |
| **Apartments with m², ready date, payment plan; viewing** | product card, "Buy Now" | ✗ | A | F-005 |
| **Address and problem on home visits; areas served** | note field only | ✗ | A | F-006 |
| Solar quote fields, size estimate, kit specs | free text | ✗ | A | F-007 |
| Operator, minimum hire, site on equipment hire | car options | ✗ | A | F-008 |
| Rooms on cleaning; guards and shifts on security | free text | ✗ | A | F-009 |
| m² to boxes on tiles | quantity in pieces | ✗ | A | F-010 |
| Starter content per type | one generic sample | ✗ | A | F-001 |
| schema.org trade types | `LocalBusiness` | ✗ | A | F-011 |
| Registration, permit, off-plan, energy and claim rules | general rules; real_estate topic | ◐ | A | F-012 |
| Suggested sections | no quote or booking | ◐ | A | F-013 |
| Project management, client portal with progress photos and approvals, estimating | none | plan only | **B** | `DEVELOPER_PLATFORM_PLAN.md` |
| Field dispatch of crews, BIM / drawings viewer, permit-system and CRIS links, solar design tools | none | plan only | **B** | `DEVELOPER_PLATFORM_PLAN.md` |

## 4. Scorecard (before)

Each pair of scores is "build a site / take a job online", each out of 4.

| Subcategory | Before |
|---|---|
| Builders & contractors | 2 / 1 (quote stored without location, size or budget that fits; developers sell flats with "Buy Now") |
| Design & inspection | 2 / 3 (consultation books with studio, phone or video; no project details) |
| Specialist trades | 2 / 2 (visit books without an address; tiles in pieces; hero does not dial) |
| Energy, equipment & safety | 2 / 2 (generic solar quote; excavator hired as a car) |
| Property services | 2 / 2 (weekly cleaning books without rooms or address; generic guard quote) |

## 5. Recommendations

| Change | Fixes | Who |
|---|---|---|
| Construction starter content for all 30 types: services with what each price is for, quote or visit, projects, licence lines, areas served; no invented numbers | F-001, F-013 | A |
| **Project quote fields** by type: site location, size (m², floors), drawings / permit status, start; budget bands up to and over 10,000,000 ETB; "Ask for a site visit" with a preferred day | F-002 | A |
| **Home-visit details** on bookings of home-service types: address (area and landmark) and what needs doing, kept only for the job; hero Call on in trade templates; emergency services say Call; "Areas we serve" | F-006 | A |
| Project fields (type, area, size, year, value optional, finished / under construction) | F-003 | A |
| Contractor registration line (category, grade, number, valid until) with a lapse reminder; not verified by the platform | F-004 | A |
| **Properties section** for developers: unit type, m², bedrooms, ready date, payment plan, title status; "Ask about this unit" and "Book a site visit" as enquiries (like cars for sale) | F-005 | A |
| Solar quote fields and a size estimate (labelled "estimate"); spec fields on packages | F-007 | A |
| **Equipment hire**: with or without operator, minimum days, delivery to the site, deposit; "Start" / "End" words | F-008 | A |
| Rooms or m² on cleaning; guards, shifts and site on security quotes | F-009 | A |
| m² per box on items; the order asks m² and rounds up to boxes | F-010 | A |
| schema.org types for all 30 | F-011 | A |
| "Construction and trades" publish topic and guide page (draft, awaiting legal review); warnings for lifetime / forever warranties, "100% waterproof", "no electricity bills", guaranteed permits and title deeds; off-plan rules in the real-estate guide | F-012 | A |
| Project management and client portal, estimating, crew dispatch, drawings viewer, permit and CRIS links, solar design tools | — | **B** (plan only) |

## 6. Questions for the owner

1. **Quotes and visits:** add project fields (location, size, drawings / permit, start) and larger budget bands to
   Construction quotes, with "Ask for a site visit" (recommended), or keep the generic form?
2. **Home visits:** should bookings at trade and cleaning businesses ask the address and the problem (recommended:
   area and landmark only, kept for the job), or leave it to a phone call?
3. **Developers and equipment:** a "Properties" section with enquiries and site visits for developers, and an
   "equipment" kind of rental (operator, minimum days, site) (recommended), one of them, or neither?
4. **Batch:** which of these go in?
   - starter content, search data and suggested sections
   - the Construction topic and warnings, with off-plan rules in the real-estate guide
   - contractor grade with number and expiry, and project fields
   - solar quote fields and estimate, cleaning rooms, security guards and shifts, tiles m² to boxes

## 7. Owner decisions (10 Dec 2026)

All recommended options were chosen:

1. **Quotes and visits:** project fields on Construction quotes (site location, size in m² and floors, drawings and
   permit status, start), budget bands up to and over 10,000,000 ETB for builders, and an optional "Ask for a site
   visit" with a preferred day.
2. **Home visits:** bookings at trade and cleaning businesses ask the area, a landmark and what needs doing, kept only
   for the job. Trade templates turn the hero Call button on, emergency services say "Call", and sites can say which
   areas they serve.
3. **Developers and equipment:** both.
   - A "Properties" section (unit type, m², bedrooms, ready date, payment plan, title status) with "Ask about this
     unit" and "Book a site visit" stored as enquiries, not shop orders.
   - An equipment kind of rental: with or without an operator, a minimum number of days, delivery to the site with
     its location, and a deposit.
4. **Batch:**
   - starter content, search data and suggested sections
   - the Construction topic and warnings, with off-plan rules in the real-estate guide
   - contractor category, grade, number and "valid until" with a lapse reminder; project fields
   - solar quote fields and an estimate, rooms on cleaning, guards and shifts on security, tiles m² to boxes

## 8. After (10 Dec 2026)

Built for builder A as decided above. Details and the after-run are in [IMPLEMENTATION.md](IMPLEMENTATION.md)
(`evidence/after/`, 221 checks).

| Subcategory | Before | After |
|---|---|---|
| Builders & contractors | 2 / 1 | 4 / 3 (site, m², floors, drawings and permit, budgets over 10M ETB and a site visit; flats as Properties with enquiries; grade and "valid until"; project facts) |
| Design & inspection | 2 / 3 | 3 / 3 (project quote fields; the consultation booking still asks no site or size) |
| Specialist trades | 2 / 2 | 4 / 4 (visits ask area, landmark and job; hero Call dials; "Call" on emergency services; areas served; tile boxes from m²) |
| Energy, equipment & safety | 2 / 2 | 4 / 4 (solar loads with an estimate; machines with operator, shortest hire, deposit and delivery to the site) |
| Property services | 2 / 2 | 4 / 3 (cleaning asks place and rooms; guards and shifts on security quotes) |

**Still open:**
- A lawyer's review of `/guide/construction` and the real-estate v2 page.
- How long job details with addresses are kept in Orders.
- Whether the architect's consultation booking should ask the site and size.
- Tile orders counted in m² (today the calculator tells the visitor how many boxes to order).

Builder B (project management and client portal, estimating and BOQ, crew dispatch, drawings and BIM, permit and CRIS
links, solar design tools, payment protection) is planned in `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.
