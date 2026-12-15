# Reference websites review (started 10 Dec 2026)

The owner's list of 300 business types with two reference websites each
(`note/template-reference-sites/sites.csv`, 600 links) is opened as a visitor
and compared, type by type, with what a no-code owner (builder A) can build
from our Showroom template and sections. What only an app could do (builder B)
goes to `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## Method

1. `scripts/capture.mjs <outDir>` opens each site in Chromium at 1440 px and as
   an iPhone 13, takes screenshots, and records the menu, headings, buttons,
   form fields, booking or shop widgets and about 45 features (cart, booking,
   quote, tracking, branches, gift cards…). It follows up to four inner pages
   (shop, book, quote, track, contact). The output (screenshots, JSON) stays
   outside Git: it is the sites' content.
2. `scripts/brief.py <captureDir> <ourside.json> <outDir>` writes one brief per
   category: each site's state and findings beside our free and premium
   starter for that type.
3. `comparison/NN-<category>.md` is the reviewed result: what the sites do,
   what our template has, and the gap (**A** builder, **B** developer plan,
   **—** matches).

## Blocked sites

Many large brands refuse automated browsers (Akamai, Cloudflare, "Access
denied", bot checks). These are recorded as **blocked by the site** and are not
worked around (no disguised browser, no archive copies). Where both sites of a
type are blocked, public web search fills in and the row says *(search)*. The
owner may replace blocked links with sites that open.

Final result (all 600 links opened on 10 Dec 2026): **462 opened**, **123 blocked by the site**, **15 not reached**
(bad URL, name not resolving, timeout or connection refused). Three more opened on the wrong page (a gambling page,
a domain for sale, a parked page). In 22 types neither site could be viewed. The full list, for the owner to
replace, is in [`links-to-replace.md`](links-to-replace.md).

## Status

| Category | Comparison | A fixes |
|---|---|---|
| Business & Commerce | `comparison/01-business-commerce.md` | done (photos, choices, branches, metre, 30 starters) |
| Health & Medical | `comparison/02-health-medical.md` | done (insurance, branches, offers, 9 own starters) |
| Food & Beverage | `comparison/03-food-beverage.md` | done (gift cards, branches, private dining, cuts and sizes, 13 own starters) |
| Construction & Trade | `comparison/04-construction-trade.md` | done (branches, offers, design visits, models, packages, paint choices, samples) |
| Transport & Logistics | `comparison/05-transport-logistics.md` | done (branches, plans, gift cards, fuel prices, container choices) |
| Education & Training | `comparison/06-education.md` | done (centres, trial classes, visits, packages, gift cards, information requests) |
| Professional Services | `comparison/07-professional-services.md` | done (offices, published prices) |
| Agriculture & Farming | `comparison/08-agriculture-farming.md` | done (where to buy, farm visits, stores and dealers, gift cards, plans) |
| Hospitality & Tourism | `comparison/09-hospitality-tourism.md` | done (offers, vouchers, properties, groups, private trips, timetables) |
| Beauty & Personal Care | `comparison/10-beauty-personal-care.md` | done (salons, memberships, products with choices, subscriptions) |

## Eighth review (11 Dec 2026)

Every row of the ten comparison files was checked against a fresh dump of all 600 samples (Starter and Premium) by four
independent reviewers, then fixed category by category.

| Category | Promised A fixes missing | Content faults fixed (examples) |
|---|---|---|
| Business & Commerce | 0 (gift cards added to Thrift, Textile, Pet, Religious and Auto Parts per the category header) | Cosmetics booking; baby gift set and safety FAQ; fabric swatch and real colours; sports sizes; camera hire by the day; occasions for religious goods; repeat orders and minimums on supplies; no car questions at hardware, car care or chemical shops; Incoterm on import/export quotes |
| Health & Medical | 0 | Frame colours and herb sizes were placeholder text shown as choices; lab supplies as items; blood bank and medical waste titles; physiotherapy and chiropractic FAQs |
| Food & Beverage | 0 | Cooking classes out of the menu; no double mince; honey and spice size per price; Coffee Export About and FAQ |
| Construction & Trade | 1 (Concrete Cutting branches and offer, added) | Fire extinguisher quote choice split by a comma; own heroes and FAQs for architect, surveyor, inspector, demolition, scaffolding, pool, security, waste; paint sizes and colours; visitor wording for hire |
| Transport & Logistics | 0 | Example fuel prices per litre; charter, rental and car-wash choices split by commas; fuel, livestock, boat, Bajaj, charter, container and bicycle texts |
| Education & Training | 0 | Study Abroad and Scholarship Info rewritten as advice services; driving lesson prices agree; camp, open-day, shop and adult-course wording |
| Professional Services | 0 | Premium quote forms back for legal and advisory types; notary, registration, translation and assistant prices agree; translation and voice-over steps |
| Agriculture & Farming | 0 | Flower, spice and oilseed exporters no longer use coffee text; own heroes for poultry, fish, bees, dairy, seed and feed; drip line per roll; shade net per metre; weekly-order FAQ only where items repeat |
| Hospitality & Tourism | 0 | Camp and lodge wording; Premium stays keep activities; tour FAQs per tour; car rental not listed twice; units on prices; distinct facilities |
| Beauty & Personal Care | 0 | Wig Shop starter lists wigs; Beauty Box prices agree; hair and oil choices were placeholder text; shop FAQs, gift text and offers; tattoo and makeup-agency wording |

Guard: `frontend-next/test/business/sampleChoices.test.ts` fails if any sample choice is placeholder text or a fragment
of a choice split by a comma.

Resolved (owner decision, 11 Dec 2026): an item can now hold a price for each value of its first choice list
("Price for each choice" in Studio). The order dialog shows the picked size's price and the server records it from the
published item. Paint, white honey and berbere samples use it. Tests: `backend/test/itemChoices.test.ts`,
`backend/test/db/referenceSites.db.test.js` ("price per size"), `frontend-next/test/referenceSites/shopBasics.test.tsx`.

Ninth review (11 Dec 2026): price per size now also orders an item priced only per size, hides size prices while
`item_choices` is off, matches sizes without case in Studio, and takes prices on the `options` list only.
