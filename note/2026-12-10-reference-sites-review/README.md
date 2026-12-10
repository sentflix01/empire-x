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
| Beauty & Personal Care | to do | — |
