# What was built and how it was checked (29 Nov 2026)

Owner answers (29 Nov 2026):
- rename "Shisha Lounge" to "Lounge & Café"
- plain alcohol listing with an 18+ note
- a menu basket
- batch "do all as you recommended": table reservations, order times and hours, catering requests, dietary and
  allergen labels

English only (translation set aside by the owner). Decision record: `project-brain/DECISIONS.md`, "Food & Beverage:
menu basket, ready times, tables, catering; no shisha; alcohol plainly with 18+".

**A** = no-code owner, built here. **B** = skilled developer or enterprise, planned only in
`docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## Findings and fixes

| Finding | Who | Fix | Flag | Before → after |
|---|---|---|---|---|
| F-001: one generic sample, no menu | A | Starter content per type (`frontend-next/lib/foodStarterContent.ts`): menus in groups with labels; shops sell products; caterers get a request form | `food_starter_content` | 1 distinct sample → 30. Ethiopian Restaurant: "Signature Plate, Family Combo" → "Special kitfo, Beef tibs, Beyaynetu, Shiro, Ethiopian coffee" |
| F-002: one-dish request, priced by hand | A | Menu basket priced by the server from the published menu, with pickup or delivery areas; one order with lines (`backend/lib/menuOrders.ts`, `components/food/MenuOrderSheet.tsx`) | `menu_ordering` | "Request to order… the seller confirms the price" → 4 of 4 menu sites: 3 dishes in one order at menu prices (for example 1,220 ETB, 2 lines) |
| F-003: "Shisha Lounge" | A | Type renamed "Lounge & Café" (`migrate107` moves existing businesses); claims test refuses shisha wording | none | Template mentioned shisha → no |
| F-004: no time, hours ignored | A | Ready times from the site's hours after the preparation time; closed times refused | `order_times` | No time → time offered and stored on 4 of 4 sites |
| F-005: no table booking | A | Free bookings (`is_free`) with a party size; owner preset "Use table booking" | `appointment_booking` | Button jumped to contact → table for 4 booked: confirmed, 0 ETB |
| F-006: no catering request | A | `catering` section and `POST /api/direct-orders/catering` (date, guests, details), priced by the owner | `catering_requests` | None → request stored: requested, 120 guests, date set |
| F-007: no labels | A | Label picker on dishes, chips on the menu, fasting filter | `food_starter_content` | 0 labels → shown on the restaurant, bakery and tej sites |
| F-008: alcohol with no age note | A | "Alcohol 18+" label adds "Alcohol is sold to adults 18 and over only"; alcohol types get no offers; claims test | `food_starter_content` | No note → note shown (tej house) |
| F-009: generic search data | A | schema.org types for all 30 | none | `LocalBusiness` → Restaurant, CafeOrCoffeeShop, Bakery, FoodEstablishment, BarOrPub |
| Developer apps (POS, kitchen display, riders) | **B** | Plan: menu and order scopes, kitchen webhooks, limits | — | `DEVELOPER_PLATFORM_PLAN.md` §7a |

## After-run (`FOOD_AFTER=1 scripts/food-audit-run.mjs`, `evidence/after/`)

| Check | Before | After |
|---|---|---|
| Templates show "Signature Plate / Family Combo" | yes (3 of 3) | no (0 of 3) |
| Template mentions shisha | yes ("Shisha Lounge") | no ("Lounge & Café") |
| Search data type | `LocalBusiness` (5 of 5) | Restaurant, CafeOrCoffeeShop, Bakery, FoodEstablishment, BarOrPub |
| Several dishes in one order | no | yes (4 of 4 menu sites) |
| Full price before ordering; order stored with lines, ready time, menu prices | — | yes (4 of 4) |
| Pickup time offered | no | yes (4 of 4) |
| Table for 4 (free, confirmed) | no booking | yes |
| Catering request with date and guests | no | yes |
| Dish labels / 18+ note | none | shown |
| Page errors / sideways scroll at 375 px | 0 / none | 0 / none |

Notes on the run:
- **Cakes still say "Order".** The bakery's "Birthday cake · From 1,200 ETB" keeps "Order" (a request the business
  prices), because the price is not fixed. That is intended.
- **Coffee shop labels.** The run gave the coffee shop's dishes no labels, so none show there.

## Bugs found and fixed during the batch

- **The catering site could not be published at first.** The server keeps its own list of allowed sections, and
  `catering` was missing from it. The frontend–backend parity test should have caught this, but its file had stopped
  loading: `builderSections.ts` imported `@/lib/dishTags`, an alias the backend tests cannot resolve. The import is now
  relative, the test runs again (126 of 126 backend unit suites), and I now check the "Test Suites" line as well as the
  test count.
- **Table times stepped every 90 minutes.** Booking times stepped by the full visit length, so a 90-minute table could
  not start at 19:00. Services with more than one place per time now start every 30 minutes, and seats are counted
  across overlapping bookings.

## Review fixes (29 Nov, before the next category)

- **Sold-out products were sold at the menu price.** A dish linked to a catalogue product did not hold the product's
  stock, and once the product sold out, the order fell back to the price typed on the menu. Now the dish holds stock
  like product checkout, is refused as sold out when the product is, and its stock comes back when the order closes
  (DB test in `backend/test/db/foodRequests.db.test.js`).
- **The basket could hit the rate limit.** It re-prices on every change, and its limit was the 20-per-15-minutes report
  limit. It now uses the product quote's 120.
- **Expired menu orders had the wrong message.** It said "not confirmed within 7 days". It now says "not marked paid
  within 6 hours of its ready time", and tells the customer too.
- **A stale ready time left the customer stuck.** If the sheet stayed open past the chosen time, ordering failed and
  the list never refreshed. Now the times reload and the next one is chosen.
- **No code field in the basket.** The server accepted the shop's coupon codes on menu orders, but the basket had no
  field for them. It has one now; a wrong code is dropped with a message instead of blocking the order.

## Checks run

| Gate | Result |
|---|---|
| Frontend lint, `tsc`, Vitest | pass (143 files, 1,607 tests) |
| Frontend production build, `check:css` | pass (466 source files) |
| Backend `tsc`, unit tests | 126 suites, 1,038 tests pass |
| Backend `test:db` (local Postgres) | 63 suites, 508 tests pass |
| `migrate107` applied, edited before release, and re-run with `--rerun` | idempotent |

## Still open for the owner

- A legal check of the current alcohol advertising rules (sources differ; research §3).
- Whether alcohol may be ordered for delivery at all (an age check at the door).
- B2B minimum orders and volume prices for wholesale (a later batch).
- Order retention (still open from Health).
- Developer platform (B): the questions in `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7 and §7a.
