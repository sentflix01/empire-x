# What was built and how it was checked (28 Nov 2026)

Owner choice, 27 Nov 2026: build all six recommendations in this batch for the no-code
owner (A), and write the developer platform (B) as a plan only.

## Findings and fixes

| Finding | Fix | Flag | Before → after (local run) |
|---|---|---|---|
| F-001: 29 of 30 types got the same Studio sample | Starter content per type: real-store section order, sample items that fit the type, and special packs for pharmacy, gas station, real estate and printing (`frontend-next/lib/commerceStarterContent.ts`) | `commerce_starter_content` | 2 distinct samples → 30 (test). The Pharmacy starter showed "Pharmacy & Drugstore Standard"; now it shows "Paracetamol 500 mg" |
| F-002: Studio samples stated facts for the owner | Business & Commerce samples carry no claims. The claims test now covers every Business & Commerce Studio sample (`test/businessTemplateClaims.test.ts`) | same | "500+ Customers served" etc. removed (test) |
| F-003: one product per order | `POST /api/direct-orders/cart`, line items (`order_items`), and a cart grouped by shop with one checkout per shop | `multi_item_checkout` | Two items from one shop: two Buy buttons → one "Check out these 2 items" dialog, total 1,730 ETB (`evidence/after/cart-shop-check.json`) |
| F-004: delivery fees never reached the total | Owner pickup and delivery areas (Edit Business); the buyer chooses in checkout; the server adds the fee, free above a set amount | `checkout_delivery` | Supermarket 2 × 950: total 1,900.00 → 1,980.00 with the Bole fee |
| F-005: coupons ignored | Seller's code checked on the server (dates, limit, minimum); counted when the seller confirms payment | `checkout_coupons` | Code NEW15 on 2,400: 2,400.00 → 2,040.00 |
| F-006: no size or colour options | Owner options editor (product edit); option buttons in checkout (sold-out options disabled); option stock held with the order | `product_variants` | Fashion checkout: no picker → Size S / M / L buttons (`evidence/after/fashion-buy-1440.png`) |
| F-007: catalogue mixed the owner's businesses | Catalogue, Studio preview and business page ask for the site's business (`for_business`) | bug fix | Pharmacy product on the electronics site: yes → no |
| F-008: bare LocalBusiness search data | Specific schema.org type per business type, with public phone, address and opening hours (and the exact pin only when the address is public) | none: completes the data | `LocalBusiness` with name only → e.g. `ElectronicsStore` with address, phone and hours |
| F-009: business pages missing from the sitemap | `GET /api/share-preview/sitemap/businesses`, added to `app/sitemap.ts` | none | `/profile/` pages: absent → listed |
| F-010: live product grid only on Pro | Not changed (owner decision). Starter content uses "Things you sell", which works on every plan | — | — |
| F-011: real estate sold with Buy | Real estate starter content sells by enquiry (all listings "Get Quote", a "Book a viewing" request). Orders above 10M ETB now say why they are refused | — | "Product price is invalid" → "Orders above 10,000,000 ETB are arranged with the seller directly". A site built from scratch with catalogue products still shows Buy; a listing section is a later batch |
| F-012: Book is a message only | Fixed in the Health & Medical batch (28 Nov): appointment booking works for any business that lists bookable services, on its website and its business page (`note/2026-11-28-health-medical-audit/IMPLEMENTATION.md`) | `appointment_booking` | Sign-in message → guest picks a free time and books (checked on 5 sites and a business page) |

**Notes on the after-run.**
- The browser run gave every test shop the same two delivery areas, so the real estate site
  also showed delivery. That comes from the test setup, not the product.
- The check "delivery fee shown" in `results.json` used an older text match ("delivery
  fee") and reads `false` (the script now also matches "Delivery (area) fee", 28 Nov). The checkout shows the fee as "Delivery (Bole) 80 ETB" (see the
  "full price shown before ordering" rows).
- The check "one checkout for a shop's items" in `results.json` reads `false` because that
  cart held items from two different businesses, which correctly get one checkout each.
  `scripts/cart-shop-check.mjs` checks the one-shop case.

## Commits (branch `ccr-fd6b2a39-rdpj1z`)

1. Audit: real-store patterns, gap matrix and findings.
2. Starter content per Business & Commerce type, plus the flag registry.
3. Each site's own products, complete search data, business pages in the sitemap.
4. Server-side checkout pricing: baskets, coupons, delivery zones, options (`migrate104`).
5. Buyer and owner screens for the checkout.
6. This record, the after-run evidence and the developer platform plan.

## Checks run

| Gate | Result |
|---|---|
| Frontend `npm run lint` (including colour tokens) | pass |
| Frontend `npx tsc --noEmit` | pass |
| Frontend `npm test` (Vitest) | 136 files, 1,043 tests pass |
| Frontend `npm run build` (production) and `npm run check:css` | pass |
| Backend `npm run typecheck` | pass |
| Backend unit tests (`jest`) | 123 suites, 987 tests pass |
| Backend `npm run test:db` (local Postgres) | 56 suites, 454 tests pass |
| `migrate104` applied, then re-run (`--rerun`) | idempotent |
| Browser run before and after (`scripts/bc-audit-run.mjs`, `BC_AFTER=1`) | `evidence/run/`, `evidence/after/` |

## Still open for the owner

- Which plan includes the live product grid (F-010).
- Enforcing the plan's product limit (`backend/lib/subscriptionPlans.ts:61-64`).
- The pricing and commission conflict between `docs/growth/MONETIZATION.md`,
  `docs/strategy/COMPETITIVE_ANALYSIS.md`, the code and DECISIONS (REPORT §8).
- Later batches: B2B minimum orders and volume prices, prescription
  upload (a health-data decision), and a property listing section.
- Amharic for the new cart wording: drafts in
  `frontend-next/locales/review/am-2026-11-28.csv`, awaiting a native speaker.
- Developer platform: the questions in `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7.
