# What was built and how it was checked (28–29 Nov 2026)

Owner answers (28 Nov 2026):
- choose a stylist
- optional deposit
- strict rules for medical-adjacent types
- batch "as you recommended": stylist booking, deposits, gift cards and packages, portfolio from photos

The decision record is in `project-brain/DECISIONS.md`: "Beauty & Personal Care: choose a stylist, optional deposits,
gift cards and packages" and "Category template reviews: two kinds of builder".

**A** = no-code owner, built here. **B** = skilled developer or enterprise, planned only in
`docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## Findings and fixes

| Finding | Who | Fix | Flag | Before → after |
|---|---|---|---|---|
| F-001: one generic sample for all 30 types | A | Starter content per type (`frontend-next/lib/beautyStarterContent.ts`) in the category registry | `beauty_starter_content` | 1 distinct sample → 30 (test). Hair Salon "Starter Offer… Premium Package, Delivery, After-Sales Support" → "Box braids, Wash and blow-dry, Colour" |
| F-002: invented facts; claims test skipped Beauty | A | Claim-free samples; `BEAUTY_CLAIMS` (skin lightening, weight and result wording, plus the health rules) over all 60 samples | same | Hair Salon, Nail Studio, Weight Loss templates: generic offers and services → none (after-run) |
| F-003: no stylist choice | A | Staff with their services and own hours; slots per person; "anyone" assigned inside the lock (`migrate106`, `lib/slotAvailability.ts`) | `appointment_staff` | 0 of 4 service sites → 4 of 4: visitor picks a stylist, booking stored with that person |
| F-004: no deposit; pay-at-salon shown as unpaid | A | Optional deposit per service held 1–24 h; without one, `confirmed` and paid at the visit | `appointment_deposits` | Salon, nails, spa: deposit shown before booking, `awaiting_payment` for the deposit, owner confirms. Barber (no deposit): `confirmed` |
| F-005: no gift cards or packages | A | Gift offers, code issued on confirmed payment (hash only), redeem at the counter, site section | `gift_cards` | 0 of 5 sites → 4 of 4 service sites: guest orders on the site, code issued, 400 of 1,000 ETB redeemed, overdraw refused |
| F-006: generic search data | A | schema.org types for all 30 | none | `LocalBusiness` → HairSalon ×2, NailSalon, DaySpa, Store |
| F-007: service cards said "Buy Now" | A | A card whose name matches a bookable service shows "Book" and opens booking with it chosen | `appointment_booking` | Salon "Box braids": Buy Now → Book (`evidence/after/salon-375.png`); non-bookable cards keep Buy (1 Dec 2026: "Request" unless linked to a product; see `note/2026-11-30-publish-acknowledgements/`) |
| F-008: no photo consent note | A | Hint in the gallery and before & after editors | none | none → "Only post photos of clients with their permission…" (test) |
| F-009: result testimonials for medical-adjacent types | A | Service-only reviews for Weight Loss, Body Sculpting, Cosmetic Dentistry; weight-result wording refused (English and Amharic) | `health_service_reviews` | "I lost 12 kg in a month": published → refused (DB test) |
| F-010: sign-in wall before booking was set up | A | A guest goes to the contact details; a signed-in visitor can still send a request | `appointment_booking` | Sign-in dialog → contact link (test) |
| Developer apps for salons and clinics | **B** | Plan: scopes for staff, slots, bookings, gift offers; webhooks; limits | — | `DEVELOPER_PLATFORM_PLAN.md` §7a |

## After-run (`BEAUTY_AFTER=1 scripts/beauty-audit-run.mjs`, `evidence/after/`)

Five sites built from builder sections, plus three Studio templates. The before-run is in `evidence/run/`.

| Check | Before | After |
|---|---|---|
| Templates show "Starter Offer / Premium Package" or "After-Sales Support" | yes (3 of 3) | no (0 of 3) |
| Search data type | `LocalBusiness` (5 of 5) | HairSalon, HairSalon, NailSalon, DaySpa, Store |
| Visitor can choose a stylist | no (0 of 4) | yes (4 of 4) |
| Guest booking placed with a named stylist | — | yes (4 of 4: Hana, Dawit, Selam, Tsion) |
| Deposit shown before booking | — | yes on salon, nails, spa; barber shows "You pay at the visit" |
| Status after booking | — | deposit → `awaiting_payment` (owner confirmed: 200); no deposit → `confirmed` |
| Gift cards on the site | no (0 of 5) | yes (4 of 4 service sites) |
| Guest orders a gift card on the site; code issued on confirm | — | yes (4 of 4) |
| Owner redeems 400 of 1,000 ETB; taking 700 more refused | — | 200 (600 left); 409 "Only 600 ETB is left on this card" |
| Page errors / sideways scroll at 375 px | 0 / none | 0 / none |

Notes on the run:
- **Test gift codes.** The code is only ever emailed, and the local mailer logs no email body. So the script sets
  the issued code's stored hash to a known test code in the local database, standing in for the buyer reading the
  email. The DB test (`backend/test/db/giftCards.db.test.js`) reads the real code from the email instead.
- **Perfume shop.** The run gave it no gift offer, so it shows no gift section. That is intended: the section stays
  empty for visitors until the owner adds offers.
- **"Guest must sign in" in the before-run.** It read `false`, but the screenshot shows a sign-in wall
  (`evidence/run/salon-book-1440.png`), which F-010 records.

## Checks run

| Gate | Result |
|---|---|
| Frontend lint (including colour tokens), `tsc` | pass |
| Frontend Vitest | 140 files, 1,439 tests pass |
| Frontend production build and `check:css` | pass |
| Backend `tsc` and unit tests | 1,018 tests pass |
| Backend `test:db` (local Postgres) | 496 tests pass, including two guests racing for one stylist and two uses of one gift card at once |
| `migrate106` applied, then re-run | idempotent |
| OpenAPI regenerated | 424 endpoints |

## Follow-up fixes (29 Nov, before the next category)

- **Bookings paid at the visit now close.** A `confirmed` booking that nobody marked Attended or No-show is closed a
  day after its time, as Health bookings were before. Without this, they stayed open in Orders forever.
- **An unpaid deposit now has the right message.** The client is emailed and notified that the time was released;
  the owner is told the deposit was not paid. Before, the client was not told and the owner read "not marked
  attended". Both are covered by DB tests.
- **Owner screens:** the deposit hold time (1–24 hours) can be set per service, and the gift screen lists sold codes
  (last 4 characters, what is left, who it is for).
- **The client's booking page** no longer repeats the deposit deadline as a date-only "Expires on" line.
- **The audit script** reads the sign-in wall from the whole page (the before-run false negative).
- Re-checked: no Next.js dev warnings or console errors on the sites, the booking page or the gift order page;
  `npm audit` shows 0 in both packages.

## Still open for the owner

- A legal check of cosmetics advertising. No cosmetics-specific claim list was found in Proclamation 1112/2019 or
  EFDA guidance (research §3).
- Whether the platform should record client photo consent, rather than only reminding the owner.
- Later batches: monthly memberships, online gift redemption, staff photos in booking.
- Order retention for bookings that can reveal health information (still open from Health).
- Amharic drafts in `frontend-next/locales/review/am-2026-11-29.csv` await a native speaker.
- Developer platform (B): the questions in `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7 and §7a.
