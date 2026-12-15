# Business & Commerce audit — can a no-code owner build a real store and sell?

**Date:** 27–28 Nov 2026 · **Scope:** the 30 Business & Commerce types (5 subcategories) ·
**Environment:** local stack (Postgres, Redis, backend :3001, frontend :3002), Chromium at 1440 px and 375 px ·
**Method and files:** [README.md](README.md) · **Findings:** [findings/](findings/) (F-001 to F-013) ·
**Research:** [research/competitors.md](research/competitors.md)

## 1. Summary

A shop owner can publish a clean, phone-friendly website and take orders without an account. Buyers pay
the owner directly by telebirr or bank, and only buyers who completed an order can leave reviews. That is
the right base for Ethiopia, where the main problem in online selling is trust: Telegram shopping scams
are rising (The Reporter).

The owner still can't build a site that sells the way real stores do. There are four reasons, each
confirmed on the running app:

1. **Every type starts from the same template.** After removing the type name, 29 of the 30 types get
   identical Studio content (`evidence/template-sameness.json`). A pharmacy, a gas station and a real
   estate agency all start with "*<type> Standard — From 2,100 ETB*" (F-001). The shared sample also
   contains invented claims such as "500+ customers served" and "24h response", which can be published
   unchanged (F-002).
2. **Buying stops at one item.** The cart has a separate Buy button for each product (F-003).
3. **The real cost isn't shown.** Delivery fees shown on the site never reach the checkout total (F-004).
   Coupons that owners create are ignored (F-005). Baymard finds that 40% of shoppers who abandon a cart
   do so because of extra costs.
4. **Shop basics are missing.**
   - Size and colour options exist only in the backend (F-006).
   - A site's catalogue shows products from all of the owner's businesses (F-007).
   - Search data has no address, phone or hours (F-008).
   - Business pages are missing from the sitemap (F-009).
   - Below Pro, a site has no live product grid (F-010).
   - Property listings get a "Buy" button (F-011).

All five sites built from scratch had no page errors and no sideways scroll on a 375 px phone (F-013).

**After this batch (28 Nov, same browser run, [IMPLEMENTATION.md](IMPLEMENTATION.md)):**
- every type starts from its own content without claims
- checkout offers options, pickup or delivery areas and a discount code, and shows the full price before ordering
- a cart checks out one shop's items as one order
- each site lists only its own business's products
- search data names the shop type with its public phone, address and hours
- business pages are in the sitemap

## 2. Two kinds of owner

| | A. No-code owner (this audit, built now) | B. Developer or enterprise (future) |
|---|---|---|
| Builds with | Templates and builder sections in Studio, plus the Business page | Their own landing page or app inside the platform and feed, in the style of Telegram Mini Apps |
| This work | Audit (this report) and the improvements in §7 | Detailed plan only: [docs/product/DEVELOPER_PLATFORM_PLAN.md](../../docs/product/DEVELOPER_PLATFORM_PLAN.md) |

## 3. How real stores are built (the bar)

The reference sites come from [../template-reference-sites/README.md](../template-reference-sites/README.md).
The research sources are in [research/competitors.md](research/competitors.md).

| Subcategory | Real-store section order | Selling actions they offer |
|---|---|---|
| Fashion & Lifestyle (Zara, Uniqlo) | Announcement/offer → hero "new season" → new arrivals → shop by category → why us (returns) → delivery & returns → FAQ (sizing) → contact | Size/colour buttons, size guide, basket, discount code, delivery or pickup |
| Home, Tech & Hobbies (Best Buy, Currys) | Deals bar → hero → best sellers → brands → warranty/installation → delivery → store hours/map | Basket, options (storage/colour), delivery + installation fee |
| Daily Essentials (Tesco, Boots) | Free-delivery threshold → aisles/categories → offers → delivery zones/slots → how to pay → hours | Basket of many items, delivery fee by zone, free over a threshold; pharmacy: prescription upload (MYDAWA, Med-Direct) |
| Auto & Hardware (AutoZone, Halfords) | Hero "find your part" → popular parts → services with prices → book a service → brands → hours/map | Basket, book a service time, pickup in store |
| Trade, B2B & Property (Knight Frank, Costco, Vistaprint) | Real estate: listings → stats → agents → book a viewing → licence → FAQ. Wholesale: categories → minimum order/volume prices → request a quote | Real estate: enquiry/viewing, never cart. B2B: minimum order quantity, volume price, quote (Shopify B2B) |

## 4. Gap matrix: real-store pattern compared with our builder sections

✅ fully supported · ◐ partly supported · ✗ missing. Each rating cites the code.

| # | Pattern | Our closest section | Rating | Evidence |
|---|---|---|---|---|
| 1 | Hero with offer and button | `hero` | ✅ | `builderSections.ts:51-62` |
| 2 | Announcement or offer with an end date | `offer` on the site, `feed_ticker` in the feed | ✅ | `builderSections.ts:501-510, 571-590` |
| 3 | Best sellers or new arrivals linked to real products | `items` with "Sell as product" | ◐ manual, one at a time | `builderSections.ts:73-87` |
| 4 | Live catalogue with search and categories | `inventory_catalog` (Pro only) | ◐ Pro only, mixes businesses | F-010, F-007 |
| 5 | Size and colour options, size guide | none | ✗ | F-006 |
| 6 | Brands | `brands` | ✅ | `builderSections.ts:451-464` |
| 7 | Trust: verified reviews, licence, returns | platform reviews, `certifications`, `features` | ✅ / ◐ | F-013, `builderSections.ts:436-449` |
| 8 | Delivery zones and fees | `delivery` (text only) | ◐ shown but not charged | F-004 |
| 9 | How to pay (telebirr or bank) | `payment_info`, always up to date | ✅ | `builderSections.ts:521-527` |
| 10 | Hours ("open now") and map | `hours`, `map` (Premium) | ✅ | `builderSections.ts:512-519, 294` |
| 11 | Basket of many items, one checkout | cart, but one item per order | ✗ | F-003 |
| 12 | Discount code | coupons exist but checkout ignores them | ✗ | F-005 |
| 13 | Pickup or delivery choice | none | ✗ | F-004 |
| 14 | Book a service or viewing time | `booking` (message only, sign-in) | ◐ | F-012 |
| 15 | Request a quote, price on request | "requested" orders where the seller sets the price | ✅ | `directOrders.ts:244, 604` |
| 16 | Minimum order and volume prices (B2B) | none | ✗ | later batch |
| 17 | Prescription upload (pharmacy) | none (only payment receipts can be uploaded) | ✗ | later batch; needs a privacy decision |
| 18 | Property listing cards (beds, area, location) | items or catalogue (generic) | ◐ | F-011 |
| 19 | Search data for the shop | `LocalBusiness` with only name and URL | ◐ | F-008 |
| 20 | Newsletter or save for later | `newsletter` (Premium), `save_showroom` (Pro) | ✅ | `builderSections.ts:272, 554` |
| 21 | WhatsApp, Telegram, phone | `contact`, `social`, WhatsApp button | ✅ | `builderSections.ts:119-140` |

## 5. Scorecard by subcategory (today)

Scores are out of 5 for "can a no-code owner build a convincing store and sell well".

| Subcategory | Build | Sell | Main gaps |
|---|---|---|---|
| Fashion & Lifestyle | 2 | 2 | Same template as every other type (F-001); no size or colour options (F-006); one item per order (F-003) |
| Home, Tech & Hobbies | 3 | 2 | Same template (F-001); no basket (F-003); delivery and installation fee not charged (F-004) |
| Daily Essentials | 2 | 1 | Grocery and pharmacy run on baskets and delivery fees (F-003, F-004); no prescription upload |
| Auto & Hardware | 3 | 2 | Booking is a message (F-012); no basket (F-003) |
| Trade, B2B & Property | 2 | 1 | Real estate has "Buy" on properties (F-011); no minimum order or volume prices for B2B |

**After this batch (28 Nov):**

| Subcategory | Build | Sell | What remains |
|---|---|---|---|
| Fashion & Lifestyle | 4 | 4 | Size guide is FAQ text only |
| Home, Tech & Hobbies | 4 | 4 | Installation is a service line, not a checkout add-on |
| Daily Essentials | 4 | 3 | Prescription upload (owner decision on health data); delivery time slots |
| Auto & Hardware | 4 | 3 | Booking with times (F-012) |
| Trade, B2B & Property | 3 | 2 | Minimum order and volume prices; property listing section (F-011) |

## 6. Market comparison

The details and sources are in [research/competitors.md](research/competitors.md). The practices we adopt, and which
market each comes from:

| Practice | From | Our version |
|---|---|---|
| Full cost before ordering (delivery fee, discount) | Global: Baymard, Shopify local delivery | Delivery zones and a coupon applied in checkout (§7) |
| One cart message per shop; the seller confirms | WhatsApp carts | Basket checkout gives one order per shop, which fits "pay the seller directly" |
| Size and colour buttons with stock | Global: Baymard; Square free plan | Variants |
| Discount codes with dates, checked by the server | Africa: Bumpa | Coupons in direct orders |
| Trust first | Ethiopia: Telegram scams; Zemen Gebeya escrow | Keep verified reviews and the payment transparency; no invented claims in templates (F-002) |
| Industry starter content | Global: Shopify industry themes | Starter content per subcategory and special types |

**Where we already beat the market:** Shopify Starter has no full storefront, Paystack Storefront
covers only Nigeria, Ghana and South Africa, and Zemen Gebeya is a marketplace that doesn't give the
seller their own site. We offer an own website, a social feed card, telebirr or bank details, Amharic and
ETB pricing.

## 7. Recommendations (owner chose all six for this batch, 27 Nov 2026)

| # | Change | Fixes | Size | Flag |
|---|---|---|---|---|
| 1 | Starter content per subcategory and special types, with no claims | F-001, F-002, F-011 (F-010 worked around) | M | `commerce_starter_content` |
| 2 | Search data (specific type, address, phone, hours) and business pages in the sitemap | F-008, F-009 | S | none: it fixes incomplete data |
| 3 | Coupons in the direct checkout | F-005 | S | `checkout_coupons` |
| 4 | Size and colour variants | F-006 | M | `product_variants` |
| 5 | Pickup or delivery zones with fees in checkout | F-004 | M | `checkout_delivery` |
| 6 | Basket checkout: one order per shop with line items | F-003 | L | `multi_item_checkout` |
| bug | Catalogue limited to the site's business | F-007 | S | none: bug fix |

**Later batches, which need owner decisions:**
- Appointment slots (F-012).
- B2B minimum order and volume prices.
- Prescription upload. This handles health data, so it needs a privacy decision.
- A real estate listing section.
- Which plan includes the live product grid (F-010).

What was built and how it was checked is in [IMPLEMENTATION.md](IMPLEMENTATION.md).

## 8. Conflicts raised for the owner (not resolved here)

- **Pricing and commission in the docs contradict the code and decisions.**
  [docs/growth/MONETIZATION.md](../../docs/growth/MONETIZATION.md) describes a "Transaction Commission (LIVE)"
  of 5–8% and Pro at ETB 650, and `docs/strategy/COMPETITIVE_ANALYSIS.md` describes plans at $19–99. Both
  conflict with `backend/lib/subscriptionPlans.ts` (ETB 100 / 500 / 1,000) and DECISIONS 2026-10-16
  (subscriptions only, no commission). Not changed here.
- **The plan's product limit is defined but never enforced** (`backend/lib/subscriptionPlans.ts:61-64`).
  Enforcing it could block existing owners, so the owner needs to decide.
