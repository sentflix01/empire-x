# What was built and how it was checked (10 Dec 2026)

Owner answers (10 Dec 2026), all four the recommended option:
- quotes: "Project fields + site visit" (location, m², floors, drawings and permit, a start date, budget bands up to and
  over 10,000,000 ETB, and an optional site visit on a preferred day)
- home visits: "Area + landmark + job" (kept only for the job), a hero Call for trades, Call on emergency services, and
  an "Areas we serve" line
- property and machines: "Both" (a Properties section with enquiries, and machines hired by the day)
- also in the batch: starter content, search data and suggested sections; the construction topic, off-plan rules and
  warnings; contractor grade, licence number and "valid until" with a lapse reminder, and project fields; solar, cleaning,
  security and tiles details

English only. Decision record: `project-brain/DECISIONS.md`, "Construction & Trade: job details, project quotes,
equipment hire, property enquiries".

**A** = no-code owner, built here. **B** = skilled developer or enterprise, planned only in
`docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## Findings and fixes

| Finding | Who | Fix | Flag | Before → after |
|---|---|---|---|---|
| F-001: one generic sample for all 30 types | A | Starter content per type (`frontend-next/lib/constructionStarterContent.ts`) in five subcategory packs, plus packs for 13 types with their own needs. Prices say "per m²", "per visit", "per day", "per month", "per load", or ask for a quote. Licence, project, properties, machine and FAQ lines where they apply. ETB only, no invented numbers, no warranty or savings promises | `construction_starter_content` | "Starter Offer / Best Value" on 8 of 8 samples → 0 of 8. "500+" on 4 → 0. Hero "Contact Us" on 8 of 8 → "Get a price" or "See our services" |
| F-002: a building quote has no site, size, drawings or visit; budgets stop at 200,000 ETB | A | Building and site types (19) ask where the site is, m², floors (G+0 to G+30), drawings and permit, and an optional site visit from today to 60 days ahead. The budget list goes up to "Over 10,000,000 ETB" for these types only; other types keep the old list (the server refuses a project band elsewhere) | `job_details` | No site, size or drawings → all stored in `orders.job_details`; budget "5,000,000 – 10,000,000 ETB" stored |
| F-003: finished projects have no facts | A | "Our work" items gain type, area, size, year, contract value and status, shown as one line on the site. The editor hint says to show the area, not the exact address, and ask the client first | none | Name and description only → "Residential G+2 · CMC · 320 m² · 2025 · Finished" |
| F-004: no contractor grade or licence date | A | Licences gain "Category and grade" and "Valid until". Studio warns 60 days before the date and after it. The site never shows a lapsed licence as valid: it says "Expired" | none | None → "General Contractor, grade 3 · Valid until 2028-01-14"; expired dates read "Expired" |
| F-005: an apartment says "Buy Now" | A | "Properties" section (Freemium): unit type, size, bedrooms, floor, price, ready date, payment plan and title status. "Ask about this unit" and "Book a site visit" (today to 60 days ahead) are stored as enquiries with no price; they close after 14 days; the owner cannot price one | `unit_enquiries` | "Buy Now" shop order → "Ask about this unit · Book a site visit"; visit stored as an enquiry, total 0 |
| F-006: home visits do not ask where; Call does not dial | A | 16 trades that come to the customer ask the area, a landmark (optional), what needs doing and "urgent". Emergency trades' services named "emergency", "urgent" or "24/7" say Call. Starter content turns the hero Call on for trades. Contact gains "Areas we serve" | `job_details` (visit); none (Call, areas) | Name, phone and note → area, landmark, job and urgent stored. Hero went to `#section-1` → dials `tel:`. "Request" → "Call" |
| F-007: solar quote is generic | A | Solar asks the site, what to power, the monthly bill, backup hours and the roof, and shows "Estimate only: about N–M kW of panels and N–M kWh of battery. The installer confirms the size after a site visit." The same formula runs on the server (parity test) | `job_details` | Generic → loads, hours and site stored; estimate shown |
| F-008: a machine is rented as a car | A | Rooms page tab "Equipment": operator price per day, hire without an operator allowed or not, deposit, shortest hire (1 to 90 days) and delivery to the site. The booking says Start/End, "Who operates it?", refuses less than the shortest hire and asks where the site is when delivery is chosen. Machines show in the "Rentals by day" section | `equipment_hire` (with `rentals_by_day`, `rental_options`) | Car words, 84,000 ETB, no operator or site → machine words, operator added (96,000 ETB for 3 days), deposit and site stored |
| F-009: cleaning and guards are generic | A | Cleaning visits ask the kind of place and rooms (1 to 50). Security quotes ask the kind of site, guards (1 to 200) and shifts (day, night, or day and night) | `job_details` | Not asked → "Home, 3 rooms"; "2 guards, day and night (24 h)" stored |
| F-010: tiles are sold with no m² or boxes | A | Items gain "m² per box". The card asks the floor area and shows the boxes needed, with 10% extra for cuts, rounded up | none | None → "19 boxes" for 24 m² at 1.44 m² per box |
| F-011: search data `LocalBusiness` | A | schema.org types for the 30 types (`lib/sharePreview.ts`): GeneralContractor, RoofingContractor, Plumber, HomeAndConstructionBusiness, RealEstateAgent, ProfessionalService, HomeGoodsStore, HardwareStore, Store. Machine hire, cleaning, security and waste stay `LocalBusiness`, because schema.org has no type for them | none | `LocalBusiness` on 9 of 9 → GeneralContractor, RealEstateAgent, ProfessionalService, Plumber, HomeGoodsStore, HomeAndConstructionBusiness; 3 stay `LocalBusiness` |
| F-012: no topic; warranty, energy and permit promises pass | A | Publish topic "Building, trades and property services" (`construction`) for all 30 types. Guide page `/guide/construction` (draft, awaiting legal review). The real-estate guide is now version 2 with off-plan rules, so owners acknowledge it again. A "Properties" section brings the real-estate and payments topics. New warnings for "lifetime warranty", "100% waterproof", "never pay electricity bills", "permit in N days", "guaranteed permit", "title deed guaranteed" and "guaranteed returns" | `publish_acknowledgements` | Not asked → topic asked on 9 of 9 sites. Warned on 4 of 7 phrases → 7 of 7 |
| F-013: suggested sections | A | Construction defaults: hero, services, quote request, booking, licences, Our work, Properties, rentals, before and after, FAQ, contact | none | Updated |
| F-014: booking, quotes, weekly cleaning and the phone layout work | A | Kept; checked again | — | Still works; 0 page errors and no sideways scroll at 375 px on 9 of 9 sites |
| Project management and a client portal, estimating and take-off, crew dispatch, drawings and BIM, permit and CRIS links, solar design tools | **B** | Plan only | — | `DEVELOPER_PLATFORM_PLAN.md` §7a |

## After-run (`CONSTRUCTION_AFTER=1 scripts/construction-audit-run.mjs`, `evidence/after/`, 10 Dec 2026, 221 checks)

| Check | Before | After |
|---|---|---|
| Templates show generic packages | 8 of 8 | 0 of 8 |
| Templates show "500+" | 4 of 8 | 0 of 8 |
| Template hero button | "Contact Us" (8 of 8) | "Get a price" or "See our services" |
| Templates include a licence or grade | 0 of 8 | 7 of 8 (see notes) |
| Templates include finished projects | 0 of 8 | 3 of 8 (Premium) |
| Builder quote asks site, size, drawings and permit | no | yes; stored in `job_details` |
| Building budget bands | up to "Over 200,000 ETB" | up to "Over 10,000,000 ETB" |
| Builder site visit | no | yes; preferred day stored |
| Project facts and licence grade with "valid until" | no | yes |
| Apartment | "Buy Now", shop order | "Ask about this unit" / "Book a site visit", enquiry with no price |
| Listing shows size, bedrooms, ready date, payment plan | no | yes |
| Plumber visit asks where and what | no | area, landmark and job stored |
| Plumber hero dials; emergency service | `#section-1`; "Request" | `tel:`; "Call" |
| Areas we serve | no | yes (plumber, cleaning) |
| Tiles: m² to boxes | no | "19 boxes" for 24 m² |
| Solar quote asks loads; estimate | no; no | yes; "Estimate only: about 1.5–2.5 kW … 4–6 kWh" |
| Machine: operator, shortest hire, site | no (car words) | yes; operator price, deposit and site stored |
| Cleaning asks rooms | no | yes |
| Security quote asks guards and shifts | no | yes |
| Construction publish topic | — | 9 of 9 sites |
| Construction wording warnings | 4 of 7 phrases | 7 of 7 |
| Search data type | `LocalBusiness` (9 of 9) | 6 specific types; 3 stay `LocalBusiness` |
| Page errors / sideways scroll at 375 px | 0 / none | 0 / none |

Notes on the evidence:
- "Prices say what they are for" stays false for the Construction Company and Solar samples, by design. Their lines are
  "Get Quote" because a building or a solar system is priced after a site visit.
- "Includes a warranty or guarantee line" turns true for the Plumbing and Solar Premium samples. It is an FAQ question
  that asks the owner to add their written warranty, not a claim.
- The Cleaning Starter has no licence line; the Cleaning Premium has one.
- "A visitor can size a system (calculator)" stays false. The check reads the form before any load is ticked; the
  estimate appears once one is ticked, as the next check shows.
- The architect's consultation booking does not ask the project's site or size. The architect is a project type, so
  its quote asks them; the consultation booking was not in the owner's decision.
- "Says which areas it serves" is true only where the after-run's owner filled "Areas we serve" (plumber, cleaning).
- The tile card keeps its "Buy Now" for a linked product. The calculator tells the visitor how many boxes to order; an
  order counted in m² is open for the owner.
- "Times offered in a day" depends on the hour of the run.
- The first after-run gave four false negatives, fixed in the script:
  - the visit's "What needs doing?" and the quotes' "Where does the system go?" and "Where are the guards needed?"
    did not match the script's word lists;
  - the delivery check looked for "Deliver to", and the sheet says "Deliver it to my site";
  - the hero "Call now" check picked up the owner's scroll button (now limited to `hero-contact`).

## Gates (10 Dec 2026)

- Frontend: lint, `tsc --noEmit`, Vitest 155 files / 2,458 tests, production build, `check:css`.
- Backend: `tsc --noEmit`, Jest 129 suites / 1,080 tests, DB tests 73 suites / 574 tests (with `constructionJobs` and
  `equipmentAndUnits`), `npm run docs:api`; migrate102 ran twice.
