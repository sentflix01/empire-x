# Review of the first three category batches (29 Nov 2026)

Before Food & Beverage, everything built for the first three batches was reviewed again: Business & Commerce
(27 Nov), Health & Medical (28 Nov) and Beauty & Personal Care (28 Nov). The review covered the code changed in those
batches, the "still open" lists, and a fresh browser run of all three audit scripts. English only; translation was left
aside (owner, 29 Nov).

## Fixed

| Area | Problem | Fix | Test |
|---|---|---|---|
| Checkout (B&C) | At a shop with delivery areas, an order sent with an address but no delivery choice skipped the fee. The site never sends that, but the API accepted it | Placing an order there needs pickup or an area (422 `DELIVERY_REQUIRED`); a quote may still come first | `backend/test/db/commerceCheckout.db.test.js` |
| Bookings (Health) | When the owner priced a "price on request" booking, it waited for payment for only 7 days, so a visit more than a week away was released before it happened. It also demanded a payment account | It follows the booking rules: confirmed and paid at the visit (with `appointment_deposits` on), held until a day after the visit; no payment account needed | `backend/test/db/appointmentDeposits.db.test.js` |
| Reminders (Beauty) | The reminder did not say who the visit is with | "…with Hana is on…" when a person was chosen or assigned | `backend/test/db/appointmentStaff.db.test.js` |
| Owner screens (Beauty) | A team member, service or gift offer removed after it had bookings or sales was hidden, with no way back | Restore / Show again / Offer again | `frontend-next/test/appointments/ownerRestore.test.tsx` |
| Audit script (B&C) | The coupon check placed an order without a delivery choice, which the checkout never does | It chooses pickup, like a real buyer | after-run below |
| Records | Health listed "staff calendars" as open; built in the Beauty batch | Records updated | — |

Fixed earlier on 29 Nov (`ceec3cf`): pay-at-the-visit bookings now close a day after their time; an unpaid deposit
tells the client the time was released; the deposit hold time per service; the sold gift codes list; a duplicate
expiry line on the booking page; the sign-in check in the Beauty script.

## Fresh browser runs (local stack, all three scripts in after mode)

- **Business & Commerce:**
  - Five shops: own starter content, specific search types, full price before ordering, delivery fee and coupon in
    the total.
  - Guest orders created, and options shown where the shop has them.
  - The real estate order is refused above 10M ETB, by design.
- **Health & Medical:** five sites with no sign-in wall; free times, the no-medical-details note and guest bookings
  on all five.
- **Beauty & Personal Care:** a stylist chosen on 4 of 4 service sites, deposits shown and confirmed, pay-at-the-visit
  bookings confirmed, gift cards ordered, issued and partly redeemed, and overspending refused.
- **All three:** 0 page errors and no sideways scroll at 375 px.

## Checks

- **Frontend:** lint, `tsc`, 141 test files with 1,441 tests, production build and `check:css` all pass.
- **Backend:** `tsc`, 1,018 unit tests and 499 DB tests pass.

## Left for the owner (not bugs; decisions or later batches)

- **Business & Commerce:**
  - which plan includes the live product grid
  - enforcing the plan's product limit
  - the pricing and commission wording in the docs
  - a property listing section (real estate products added from scratch still show Buy)
  - B2B minimums and volume prices
  - prescription upload
- **Health & Medical:**
  - a legal review of Directive 1134/2026
  - how long orders are kept
  - whether booking stays Premium-only
  - class seat counts, insurance lists and online lab results
- **Beauty & Personal Care:**
  - a legal check of cosmetics advertising
  - whether the platform records client photo consent
  - memberships, online gift redemption and staff photos
- **Search:** business profile pages are in the sitemap, but visitors who are not signed in see a sign-in wall
  there, so search engines see little. Whether profiles should be public is a product decision.
- **Developer platform (builder B):** the questions in `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7 and §7a.
- **Translation:** Amharic drafts await a native speaker (set aside for now).
