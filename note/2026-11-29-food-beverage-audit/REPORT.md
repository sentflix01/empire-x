# Food & Beverage audit — can a no-code restaurant, café, bakery or caterer build a real site and take orders?

**Date:** 29 Nov 2026
**Scope:** the 30 Food & Beverage types (5 subcategories)
**Environment:** local stack, Chromium at 1440 and 375 px
**Same method as:** the Business & Commerce, Health & Medical and Beauty & Personal Care audits in `note/`
**Also in this folder:** [findings/](findings/) (F-001 to F-010), [research/market-and-rules.md](research/market-and-rules.md), [IMPLEMENTATION.md](IMPLEMENTATION.md)

**Two kinds of builder** (standing rule, `project-brain/DECISIONS.md`):
- **A. No-code owner:** a restaurant, café, bakery or caterer using a template or builder sections. Implemented in
  this batch.
- **B. Skilled developer or enterprise:** its own ordering app or landing page in the business feed. Planned only, in
  `docs/product/DEVELOPER_PLATFORM_PLAN.md`.

Each item below is labelled **A** or **B**.

## 1. Summary

Restaurants sell **an order of several dishes for a time**. On our sites, "Order" on a dish opens "Request to order…
the seller confirms the price before you pay", one dish at a time (F-002). There is no basket, no pickup or delivery
time, and no link to opening hours (F-004).

Other findings:
- **Templates are generic.** All 30 types start from one sample with no menu section (F-001).
- **The law:**
  - The "Shisha Lounge" type advertises a product whose sale is banned under Proclamation 1112/2019 (F-003).
  - Alcohol has no age note, and the claims test skips Food (F-008).
- **Missing features:**
  - no table reservations (F-005)
  - no catering requests with a date and number of guests (F-006)
  - no fasting or allergen labels (F-007)
  - generic search data (F-009)

The good news: menus already group dishes with prices and photos, and all five sites fit a 375 px phone with no page
errors (F-010).

## 2. Owner decisions (29 Nov 2026)

1. **Shisha:** rename the type to "Lounge & Café"; never mention shisha.
2. **Alcohol:** list drinks plainly, with an "18+ only" note and no promotion or discounts on alcohol.
3. **Menu basket:** several dishes in one order at the menu prices, pickup or delivery, and a time while the place is
   open.
4. **Batch:** table reservations, order times and opening hours, catering requests, dietary and allergen labels,
   starter content and search data.

## 3. How real food sites work (the bar)

| Subcategory | Real-site order | What visitors do |
|---|---|---|
| Restaurants & Cafés | Hero "Order" → menu by group → order online → reserve a table → hours → map | Basket, pickup or delivery, time; book a table |
| Drinks & Desserts | Menu → order ahead (bakery: a cake for a date) → hours; brewery or tej: drinks list, 18+ | Order; order a cake |
| Catering, Delivery & Classes | Packages → request a quote with date and guests → past events | Send a request |
| Food Shops | Products with weight and price → delivery | Buy (Business & Commerce checkout) |
| Wholesale & Supply | Catalogue → minimum order → request a quote | Request (B2B minimums are a later batch) |

## 4. Gap matrix (before)

| Pattern | Our closest piece | Rating | Who | Evidence |
|---|---|---|---|---|
| Menu by group with prices and photos | `menu` | ✅ | A | `builderSections.ts:497` |
| **Order several dishes at menu prices** | one-dish request, priced by hand | ✗ | A | F-002 |
| Pickup or delivery with a fee | delivery areas exist for products only | ◐ | A | F-002 |
| **A time while the place is open** | none | ✗ | A | F-004 |
| Book a table (people, time, free) | booking (priced or on request; no party size) | ✗ | A | F-005 |
| Catering request (date, guests) | generic request | ✗ | A | F-006 |
| Fasting and allergen labels | none | ✗ | A | F-007 |
| Alcohol 18+, no promotion | none | ✗ | A | F-008 |
| No shisha | a "Shisha Lounge" type | ✗ | A | F-003 |
| Search data as a food type | `LocalBusiness` | ✗ | A | F-009 |
| Hours, map, gallery, offers | `hours`, `map`, `gallery`, `offer` | ✅ | A | — |
| A chain's own ordering app or POS link in the feed | none | plan only | **B** | `DEVELOPER_PLATFORM_PLAN.md` |

## 5. Scorecard

| Subcategory | Before (build / take orders) | After (see IMPLEMENTATION.md) |
|---|---|---|
| Restaurants & Cafés | 2 / 1 | 4 / 4 (basket, ready time, tables) |
| Drinks & Desserts | 2 / 1 | 4 / 4 (cakes "From …" stay a request) |
| Catering, Delivery & Classes | 2 / 1 | 4 / 4 (catering requests with date and guests) |
| Food Shops | 2 / 3 (product checkout works) | 4 / 3 (products as before) |
| Wholesale & Supply | 2 / 2 | 4 / 2 (B2B minimums are a later batch) |

## 6. Recommendations

| Change | Fixes | Who | Flag |
|---|---|---|---|
| Food starter content per type, with menus, labels and no claims | F-001, F-008 | A | `food_starter_content` |
| Rename "Shisha Lounge" to "Lounge & Café" | F-003 | A | none (taxonomy) |
| Menu basket at menu prices, pickup or delivery | F-002 | A | `menu_ordering` |
| Ready times from opening hours and preparation time | F-004 | A | `order_times` |
| Free table bookings with a party size | F-005 | A | `appointment_booking` |
| Catering request section | F-006 | A | `catering_requests` |
| Dish labels and a fasting filter; 18+ note for alcohol | F-007, F-008 | A | `food_starter_content` |
| schema.org food types | F-009 | A | none |
| Menu and order API, kitchen webhooks, POS and delivery-partner integrations | — | **B** (plan only) | — |

**Later (owner decisions):**
- B2B minimum orders for wholesale
- a legal check of the current alcohol advertising rules
- whether the platform may list alcohol for delivery at all
