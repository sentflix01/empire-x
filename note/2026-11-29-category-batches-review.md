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

## Second review, including Food & Beverage (29 Nov 2026, later)

The Food & Beverage code was reviewed again, and all four audit scripts were re-run.

**Fixed:**

| Area | Problem | Fix | Test |
|---|---|---|---|
| Menu orders | A dish linked to a catalogue product held no stock. Once the product sold out, it was sold at the price typed on the menu | It holds stock like product checkout, is refused as sold out, and its stock returns when the order closes | `backend/test/db/foodRequests.db.test.js` |
| Menu orders | The basket re-prices on every change but had the 20-per-15-minutes limit | The product quote's 120 | — |
| Menu orders | Expired orders said "not confirmed within 7 days" | "Not marked paid within 6 hours of its ready time"; the customer is told too | — |
| Basket screen | A ready time that passed while the sheet was open left the customer stuck | Times reload and the next one is chosen | `frontend-next/test/food/menuOrdering.test.tsx` |
| Basket screen | No code field, though the server accepts the shop's codes | Code field; a wrong code is dropped with a message | same |

**Fresh browser runs** in after mode:

| Script | Checks | Result |
|---|---|---|
| Business & Commerce | 84 | as expected |
| Health & Medical | 71 | as expected |
| Beauty & Personal Care | 110 | as expected |
| Food & Beverage | 73 | as expected |

All four had 0 page errors and no sideways scroll at 375 px.

**Checks:**
- **Frontend:** lint, `tsc`, 143 test files with 1,608 tests, production build and `check:css` all pass.
- **Backend:** `tsc`, 126 unit suites with 1,038 tests, 63 DB suites with 509 tests and the OpenAPI document all pass.

**Left for the owner** (decisions or later batches, unchanged):
- **Business & Commerce:** the plan for the live product grid, product limits, pricing wording, a property listing
  section, B2B minimums, prescription upload.
- **Health & Medical:** a legal review of Directive 1134/2026, order retention, whether booking stays Premium-only.
- **Beauty & Personal Care:** a legal check of cosmetics advertising, whether the platform records photo consent.
- **Food & Beverage:** a legal check of alcohol advertising, whether alcohol may be ordered for delivery, minimums
  for wholesale.
- **All batches:** whether profiles are public (the sitemap), the developer platform questions, Amharic (set aside),
  and the pull request to `main` (not opened yet).

## Third review, after "Before you publish" (1 Dec 2026)

Details: `note/2026-11-30-publish-acknowledgements/README.md` ("Follow-up fix" and "Review before moving on").

**Fixed:**
- **Service cards:** salon and other service cards said "Buy Now". Now they say "Book", "Request", or "Buy Now" only
  when the card is linked to a product. The Studio preview shows the "Book" visitors will see.
- **Wording warnings:** our own templates set them off ("5 kg", "Best sellers", "Best Value"; also "Teeth whitening",
  "100% cotton"). The rules are narrowed, and a test checks all 300 templates (0 warnings).
- **"Your website" panel:** saving a live site there could be refused with only a toast. It now opens the checklist.
- **Admins:** only the owner can confirm a topic, and an admin's edit is not asked to.
- **Search:** the guide pages are in the sitemap.

**Fresh runs:**
- **Category audits (after mode):** all four were run again and matched (84, 71, 110 and 73 checks). Every site
  published, with 0 page errors and no sideways scroll. Health bookings were still placed on all five sites.
- **Publish check:** 31 checks, 0 failed.

**Checks:**
- **Frontend:** lint, `tsc`, 144 test files with 1,623 tests, the production build and `check:css` all pass.
- **Backend:** `tsc`, 127 unit suites with 1,047 tests, 63 DB suites with 512 tests and the OpenAPI document all pass.

**Left for the owner** (decisions, not bugs):
- **Earlier lists:** everything above, unchanged.
- **New from "Before you publish":**
  - a lawyer's review of the guide pages
  - whether existing live sites must confirm by a date
  - whether admins should be able to edit a site's content (today the plan check refuses them with 402)

## Hospitality & Tourism batch (4 Dec 2026)

Fifth batch, same method. Record: `note/2026-12-04-hospitality-tourism-audit/` (REPORT, IMPLEMENTATION).
- **Built (A):** tours with departure dates and seats; fixed start times; "Check a date" for venues; rentals by day;
  stay rules in the booking sheet; starter content for all 30 types; search data; the tourism publish topic and guide.
- **Planned (B):** channel manager and OTA sync, iCal, tour-system API (`DEVELOPER_PLATFORM_PLAN.md` §7a).
- **Checks:** backend unit 127 suites / 1,052 tests, DB 64 / 522; frontend 146 files / 1,803 tests, build and
  `check:css` pass. After-run: 5 of 5 sites published, 0 page errors, no sideways scroll.
- **Left for the owner:** a lawyer's review of the tourism guide; checking the NBE and Ministry of Tourism links.

## Fourth review, after Hospitality & Tourism (5 Dec 2026)

The Hospitality code was reviewed again, and every audit script was re-run in after mode.

**Fixed** (`57e3120`):

| Area | Problem | Fix | Test |
|---|---|---|---|
| Confirming a request | A tour request showed an empty "Price per item" box; a car rental said "per night" | Priced per person (tours) and per day (rentals), starting from the listed price, with the total shown | `frontend-next/test/hospitality/hospitalityBooking.test.tsx` |
| Requests not answered | A room, rental or tour request closed after 48 hours said "no price within 7 days" | "Not confirmed within 48 hours, so the seats are free again"; the traveller is told nothing was charged | `backend/test/db/hospitality.db.test.js` |
| Departure dates | Visitors saw a departure leaving today, but booking it was refused; owners could add one for today | Departures are listed and added from tomorrow, the same rule as booking | same |
| Owner's own site | Closed and past dates appeared as "next dates" | Only bookable dates are shown | — |

**Fresh runs** (after mode; results compared check by check with the committed evidence):

| Script | Checks | Result |
|---|---|---|
| Business & Commerce | 83 | as expected; the delivery fee now shows on the checkout too. One-shop cart checkout confirmed by `cart-shop-check.mjs` |
| Health & Medical | 71 | as expected; the date and time picker now opens on all five sites (recorded as missing before) |
| Beauty & Personal Care | 110 | identical |
| Food & Beverage | 73 | identical |
| Hospitality & Tourism | 107 | identical |
| Publish check | 31 | 0 failed, 0 page errors |

**Checks:** backend `tsc`, 127 unit suites / 1,052 tests, 64 DB suites / 523 tests; frontend lint, `tsc`, 146 files /
1,805 tests, production build and `check:css` pass.

**Left for the owner** (decisions, not bugs):
- **Legal:** a lawyer's review of all guide pages (health, cosmetics, alcohol, tourism and the rest).
- **Links:** the NBE and Ministry of Tourism links on the tourism page; both sites were still unreachable from
  this environment, so they need checking by hand.
- **Hospitality:** deposits or online payment for tours; child and group prices; whether travellers may cancel a
  tour or room request themselves (today they ask the business, as for rooms).
- **Earlier lists:** unchanged (live product grid plan, product limits, property listings, B2B minimums,
  prescriptions, order retention, Premium-only booking, photo consent, alcohol delivery, public profiles, existing
  sites confirming by a date, admins editing content, developer-platform questions, Amharic).
- **Repository:** GitHub reports 7 moderate dependency alerts on `main`. Dependency fixes made earlier are on this
  branch only; whether they cover all 7 is to be checked when the pull request is opened.

## Professional Services batch (5–9 Dec 2026)

Sixth batch, same method. Record: `note/2026-12-05-professional-services-audit/` (REPORT, IMPLEMENTATION).
- **Built (A):** guest quote requests with a budget range and deadline; "Apply" on job cards (no CV upload); meeting
  choice on consultations; a "don't send confidential details yet" note for legal and financial types; "Choose
  package" keeping the period; licence numbers; starter content for all 30 types; search data; the
  licensed-professions publish topic and guide.
- **Planned (B):** client portal, secure documents and e-signature, practice-management and CRM sync, applicant
  tracking (`DEVELOPER_PLATFORM_PLAN.md` §7a).
- **Found on the way:** the committed API reference had stale line numbers from the backend commit (regenerated);
  the owner's Orders list never showed what a client wrote with a request (now shown, with https links opened
  safely); the before-run had checked the risky phrases in one text (corrected, see IMPLEMENTATION).
- **Checks:** see IMPLEMENTATION "Gates". After-run: 6 of 6 sites published, 147 checks, 0 page errors, no sideways
  scroll.
- **Left for the owner:** a lawyer's review of the professions guide and its AABE, NBE and ECMA links; how long
  application and quote details are kept in Orders; whether portfolio items should record the client's permission.

## Fifth review, after Professional Services (9 Dec 2026)

The Professional Services code was reviewed again (backend quote and application routes, the meeting choice, the new
sheets), and every audit script was re-run in after mode. The backend routes had no bugs.

**Fixed:**

| Area | Problem | Fix | Test |
|---|---|---|---|
| Meeting choice | With the `meeting_modes` flag off, the server ignores meeting modes, but the booking sheet still asked for one and kept Continue disabled until it was chosen | The sheet reads the same flag and asks nothing when it is off | `frontend-next/test/professional/professionalSite.test.tsx` |
| Keyboard focus (WCAG 2.4.3) | None of the hand-made sheets on the website moved focus into the dialog when it opened or back to the button when it closed, so keyboard and screen-reader users stayed behind the overlay | New `hooks/useDialogFocus.ts`, used by the quote and application sheet, the booking, room, tour, menu-order and gift-card sheets and the purchase dialog | same (quote sheet and booking sheet) |

Hand-made dialogs in the owner's tools (messaging dialogs, emoji picker, page guide, photo viewer, Studio panel)
still have no focus handling; they are outside the templates review and are listed for a later accessibility pass.

**Fresh runs** (after mode; results compared check by check with the committed evidence):

| Script | Checks | Result |
|---|---|---|
| Business & Commerce | 84 | as in the fourth review: only the delivery fee, now shown at checkout, differs from the committed run. `cart-shop-check.mjs` passes |
| Health & Medical | 71 | as in the fourth review: only the date and time picker, now opening on all five sites, differs |
| Beauty & Personal Care | 110 | identical |
| Food & Beverage | 73 | identical |
| Hospitality & Tourism | 107 | identical |
| Professional Services | 147 | identical |
| Publish check | 30 | 0 failed, 0 page errors |

Every site in every script had 0 page errors. The evidence files that `cart-shop-check.mjs` and
`publish-check-run.mjs` rewrite were restored to the committed versions.

**Checks:** backend `tsc`, 127 unit suites / 1,056 tests, 65 DB suites / 529 tests; frontend lint, `tsc`, 148 files /
1,986 tests, production build and `check:css` pass.

**Known limit (not a bug):** meeting modes, like fixed start times, are set when a service is created; there is no
edit screen for them yet.

**Left for the owner** (decisions, not bugs):
- **Legal:** a lawyer's review of all guide pages, the professions page included.
- **Links:** the AABE, NBE, ECMA and Ministry of Tourism links, which could not be reached from this environment.
- **Professional:** how long application and quote details are kept in Orders (PDPP); whether portfolio items
  should record the client's permission.
- **Hospitality:** tour deposits, child prices, travellers cancelling themselves.
- **Earlier lists** and the 7 dependency alerts on `main`: unchanged.

## Education batch (9 Dec 2026)

Seventh batch, same method. Record: `note/2026-12-09-education-audit/` (REPORT, IMPLEMENTATION).
- **Built (A):** "Enrol" / "Sign up" on schedule rows with the course date and the learner, stored at the listed price
  and confirmed by the owner; classes with a class size, places left and a waiting list; "Apply for a place" for a
  child with the parent's consent; "For me / For my child" on bookings; weekly lessons for a term; starter content for
  all 30 types; search data with courses; the Education publish topic, guide and wording warnings.
- **Planned (B):** LMS, school management, parent portal, fee instalments (`DEVELOPER_PLATFORM_PLAN.md` §7a).
- **Found on the way:** a site's category can come from the showroom or the business's main category (the schedule
  rows first kept "Book" for that reason); the before-run's "Name" label check also matched "Child's first name"
  (exact labels now).
- **Checks:** see IMPLEMENTATION "Gates". After-run: 6 of 6 sites published, 178 checks, 0 page errors, no sideways
  scroll.
- **Left for the owner:** a lawyer's review of the Education guide; how long a child's details are kept in Orders;
  whether typed schedule rows should count seats; "Book" on schedule rows in other categories.

## Sixth review, after Education (9 Dec 2026)

The Education code was reviewed again by an independent reader (backend routes, the class and enrolment rules, the new
sheets and Orders), and every audit script was re-run in after mode.

**Fixed:**

| Area | Problem | Fix | Test |
|---|---|---|---|
| Weekly lessons | Bookings open 90 days ahead, so weeks 14 to 16 of a series could never be booked; the visitor saw "Week 14 is not free" | Up to 12 weeks; the server checks the last week is within 90 days and says how many weeks fit | `backend/test/db/educationBookings.db.test.js` |
| Classes | A class that had started could not be edited at all (its unchanged start date was refused as "in the past") | An unchanged start date is not checked again | same |
| Classes | Moving a class's start date left its enrolments on the old date: the waiting list closed on the old day, titles showed the old start | Open enrolments move with the class: title, date and holds | same |
| Classes | The class size was public next to places left, so anyone could work out how many had enrolled | Visitors no longer get the size (nor the business id or active flag) | same, `frontend-next/test/education/educationSite.test.tsx` |
| Classes | The size check on edit read seats without the class lock | Checked under the lock, as enrolments are | DB suite |
| Schedule rows | Two rows with the same title (January and March) both enrolled into the first one, with its date and price | The row's date is sent and matched | both |
| Schedule rows | Any site's schedule row could be enrolled through the API; an empty price became a free, confirmed sign-up | Education sites only (not supply shops); an empty price is "Price on request" for the owner to price | both |
| School applications | An impossible date of birth (31 February) gave a server error | Refused with a message (422) | DB |
| Waiting list | A place could be offered in a class that had already started or closed | Refused (`CLASS_CLOSED`) | DB |
| Enrolments | An enrolment whose 7-day hold had lapsed (its seat possibly taken) could still be confirmed, overfilling the class | Refused (`HOLD_LAPSED`); the learner enrols again | DB |
| Enrolments | Learners could not cancel or leave a waiting list; the owner saw shipping steps ("Processing", "Shipped") on enrolments and applications | "Cancel enrolment" / "Leave the waiting list" on Orders and the order page, before the class starts; no shipping steps | DB (cancel by link) |
| Consent | The parent's consent said "first name and age", but the application asks for a date of birth | The consent covers the details on the form | — (wording) |
| Accessibility | The send buttons of the enrol and application forms lost their name while sending; the application form was not a labelled section and its button colour was not contrast-checked | "Sending" for screen readers; a labelled section; the checked button colour | — |
| Classes section | Places left did not refresh after enrolling; "Show again" on the owner's page failed silently | Refreshed when the form closes; an error message | — (checked by hand in code) |
| Bookable services | Fixed start times, meeting choice and weekly lessons could only be set when a service was created (known limit since Hospitality) | "Edit" on each service; emptied settings are cleared | `frontend-next/test/appointments/serviceEdit.test.tsx` |
| Dependencies | `npm audit`: 7 issues in the backend and 6 in the frontend (1 critical, Windows-only `cross-spawn`; high: `ws` and `engine.io` memory-exhaustion DoS, `dompurify` sanitiser bypass; low: `minimatch`) | Updated within their ranges; `ws` and `dompurify` pinned by overrides as `socket.io-client` and `jspdf` hold older ones | `npm audit`: 0 in both |

**Fresh runs** (after mode; compared check by check with the committed evidence):

| Script | Checks | Result |
|---|---|---|
| Business & Commerce | 84 | as in the fifth review (only the delivery fee, now shown at checkout, differs); `cart-shop-check.mjs` passes |
| Health & Medical | 71 | as in the fifth review (only the date and time picker differs) |
| Beauty & Personal Care | 110 | identical |
| Food & Beverage | 73 | identical |
| Hospitality & Tourism | 107 | dates that move with the calendar only |
| Professional Services | 147 | the hour-dependent count of consultation times only |
| Education | 178 | identical, also after the fixes above |
| Publish check | 30 | 0 failed, 0 page errors |

Every site in every script had 0 page errors. The evidence files that `cart-shop-check.mjs` and
`publish-check-run.mjs` rewrite were restored to the committed versions.

**Checks:** backend `tsc`, 127 unit suites / 1,056 tests, 68 DB suites / 551 tests, `npm run docs:api`; frontend lint,
`tsc`, 151 files / 2,184 tests, production build and `check:css`.

**Not changed (decisions):**
- Typed schedule rows still do not count seats; only Classes do.
- A seat can be over-held for at most the 15 minutes between expiry runs; the lapsed-hold check closes the main case.
- GitHub's own alert list could not be read from here (no permission); `npm audit` is the check used.

**Left for the owner** (decisions, not bugs):
- **Legal:** a lawyer's review of all guide pages, Education included.
- **Education:** how long a child's details are kept in Orders; whether typed schedule rows should count seats; what
  "Book" on schedule rows should do in other categories.
- **Earlier lists:** unchanged (professions and tourism links, application retention, portfolio permission, tour
  deposits and child prices, live product grid plan, product limits, property listings, B2B minimums, prescriptions,
  order retention, Premium-only booking, photo consent, alcohol delivery, public profiles, developer-platform
  questions, Amharic).

## Transport & Logistics batch (10 Dec 2026)

Eighth batch, same method. Record: `note/2026-12-09-transport-logistics-audit/` (REPORT, IMPLEMENTATION).
- **Built (A):** trip details on ride bookings and several rides at the same time by number of vehicles; the vehicle
  on car-service bookings; from, to and the load on courier and moving quotes; parcel tracking by reference number
  (owner page "Deliveries", public `/track`); rental options (driver, deposit, licence tick, no licence number); a
  "Vehicles for sale" section with viewing enquiries; a tyre-size filter; Call and WhatsApp in the hero and "Call"
  for roadside services; starter content for all 30 types; search data; the Transport publish topic, guide and
  wording warnings.
- **Planned (B):** dispatch and driver app, live GPS, fleet and routes, proof of delivery, carrier and customs links
  (`DEVELOPER_PLATFORM_PLAN.md` §7a).
- **Found on the way:** the showroom profile has no phone, so hero and service Call buttons on published sites now use
  the phone in the Contact section (falling back to the business profile); the claims test caught "same-day" and
  "delivery within the city" in the first starter drafts.
- **Checks:** see IMPLEMENTATION "Gates". After-run: 8 of 8 sites published, 196 checks, 0 page errors, no sideways
  scroll.
- **Left for the owner:** a lawyer's review of the Transport guide; how long trip details are kept in Orders; a live
  location for roadside help; booking a tyre fitting with the tyres.

## Construction & Trade batch (10 Dec 2026)

Ninth batch, same method. Record: `note/2026-12-10-construction-trade-audit/` (REPORT, IMPLEMENTATION).
- **Built (A):** project quotes with site, m², floors, drawings and permit, a site visit and budgets over 10,000,000
  ETB; home visits with area, landmark and job (cleaning: place and rooms); solar quotes with an estimate; guard
  quotes; a "Properties" section with unit enquiries and site visits; machines hired by the day with an operator,
  shortest hire and delivery; licence grade and "valid until" with "Expired"; project facts on Our work; tile boxes
  from m²; a hero Call, "Call" on emergency services and "Areas we serve"; starter content for all 30 types; search
  data; the Construction publish topic, guide and wording warnings; real-estate guide v2 (off-plan).
- **Planned (B):** project management and client portal, estimating and BOQ, crew dispatch, drawings and BIM, permit
  and CRIS links, solar design tools, payment protection (`DEVELOPER_PLATFORM_PLAN.md` §7a).
- **Found on the way:** the first after-run had four false negatives from the script's word lists, fixed in the
  script; the solar estimate only shows once a load is ticked.
- **Checks:** see IMPLEMENTATION "Gates". After-run: 9 of 9 sites, 221 checks, 0 page errors, no sideways scroll.
- **Left for the owner:** a lawyer's review of the Construction and real-estate v2 guides; how long job details with
  addresses are kept in Orders; the architect's consultation booking; orders of tiles in m².

## Agriculture & Farming batch (10 Dec 2026)

Tenth and last batch, same method. Record: `note/2026-12-10-agriculture-farming-audit/` (REPORT, IMPLEMENTATION).
- **Built (A):** units on items (kg, quintal, litre, tray, head…) with decimals for weight and volume and a minimum
  order applied on the server; availability (now, pre-order from a date, sold out) and a pick-up or delivery day;
  repeat requests every day or week for up to 12 weeks; export lots with facts, "Request a sample" and "Ask for an
  offer", and export quotes with lot, quantity, destination and Incoterm; an "Animals for sale" section with questions
  and viewings; registration numbers and "Ask before buying"; vet visits with animals, problem and area, a hero Call
  and "Call" on emergency services; hectares and crop on ploughing quotes and soil tests; starter content for all 30
  types; search data; the Agriculture publish topic, guide and wording warnings.
- **Planned (B):** EUDR traceability, ECTA and ECX links, export contracts, farm and herd management, input
  marketplaces with agents, price feeds, e-vouchers, sensors, cold chain (`DEVELOPER_PLATFORM_PLAN.md` §7a).
- **Found on the way:** Orders called any untitled enquiry "Question about a vehicle" (construction and transport
  too); it now says "A question (no price)". The first after-run showed the exporters' quote without a lot to pick:
  the form was not given the site's lots; fixed and run again. With Agriculture done, the commerce and health starter
  tests use the "Other" category for "leaves other categories unchanged".
- **Checks:** see IMPLEMENTATION "Gates". After-run: 10 of 10 sites, 240 checks, 0 page errors, no sideways scroll.
- **Left for the owner:** a lawyer's review of the Agriculture guide; how long farm visit details are kept in Orders;
  one order per delivery for repeats; payment per delivery.

This completes the review of all ten template categories for builder A. Builder B's needs for every category are in
`docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a, to be built later.

## Seventh review, after Transport, Construction and Agriculture (10 Dec 2026)

With all ten categories done, the code of the last three batches was reviewed again by two independent readers (one
for the frontend, one for the backend), the 300 business types were checked against their templates, and every audit
script was re-run in after mode.

**Coverage of the 300 business types** (checked with a one-off test over the template data, not committed):
- all 300 types (10 categories × 30, no duplicates) have their own starter content, none uses the generic "Starter
  Offer", every type is in a subcategory, and no template names an unknown section;
- a specific schema.org type for search: Food, Education, Hospitality and Beauty 30 of 30; Professional 29; Business &
  Commerce 28; Health 27; Construction 25; Transport 16; Agriculture 13 (the rest use the category's general type);
- the category's publish topic covers every type in Health, Food, Construction, Transport, Agriculture and
  Hospitality, and only the sensitive types elsewhere (Business & Commerce 3, Education 28, Professional 13, Beauty 8);
- the first categories' suggested sections are shorter: Health has no booking section by default, Business & Commerce
  and Beauty have no FAQ or booking; owners can add them.
- About 67 published sites were run end to end in a browser across the ten audits; the other types are covered by the
  unit tests only.

**Fixed:**

| Area | Problem | Fix | Test |
|---|---|---|---|
| Orders API | Cars, flats and animals (enquiry-only sections) could become priced orders through `/requests` | `/requests` never matches items in those sections | `backend/test/db/seventhReview.db.test.js` |
| Parcel tracking | The public page showed the business phone even when the owner had hidden it, and showed hidden businesses | The phone follows the contact settings; name and phone are empty when the business is not visible | same |
| Dates | Impossible dates (31 February) were accepted for farm order days, availability and site visits | Real dates only (422) | same |
| Repeat orders | The order day was lost on repeat requests | Kept | same |
| Parcel tracking | Two quick clicks could add two tracking numbers to one order | One per order (`migrate104`, 409 `ALREADY_TRACKED`) | same (parallel requests) |
| Set price | A huge price gave a server error | 422 with a message | same |
| Rides | With `transport_details` off, rides could still overlap | One per time when off | — (flag path) |
| Equipment hire | With `equipment_hire` off, visitors still saw machines and owners could not hide them | Hidden from visitors; owners can still hide or reorder | — (flag path) |
| Farm amounts | 1.1 kg or 1.1 ha were refused (rounding) | Checked with a small tolerance | `frontend-next/test/agriculture/agricultureSite.test.tsx` |
| Buy button | "Ask before buying", sold-out and export-lot items linked to a product still showed Buy | Checked before the product link | same |
| Feature flags | With the farm flags off, items could not be ordered or the dialog sent fields the server refuses | The dialog follows `farm_units` and `repeat_orders` | same |
| Delivery | Choosing Delivery did not ask for an address | Required | same |
| Orders | Property enquiry details were hidden | Shown | same |
| Quote forms | Out-of-range sizes, floors, bills and hours passed the form and failed at the last step | Checked in the form | same |
| Studio | The section fold-out snapped shut while editing | Opens once, then stays as the owner leaves it | — |
| Accessibility | The compact tracking box pointed to a missing description | Only when shown; `aria-invalid` | — |

**Fresh runs** (after mode; compared check by check with the committed evidence):

| Script | Checks | Result |
|---|---|---|
| Business & Commerce | 84 | as in the sixth review |
| Health & Medical | 71 | as in the sixth review |
| Beauty & Personal Care | 110 | identical |
| Food & Beverage | 73 | identical |
| Hospitality & Tourism | 107 | dates that move with the calendar only |
| Professional Services | 147 | dates and hour-dependent times only |
| Education | 178 | the date only |
| Transport & Logistics | 196 | hour-dependent times only |
| Construction & Trade | 221 | hour-dependent times only |
| Agriculture & Farming | 240 | identical |
| Publish check | 31 | 0 failed |

Every site had 0 page errors. The evidence files that `cart-shop-check.mjs` and `publish-check-run.mjs` rewrite were
restored to the committed versions.

**Checks:** backend `tsc`, 130 unit suites / 1,097 tests, 76 DB suites / 587 tests, `npm run docs:api`, `migrate104` run twice;
frontend lint, `tsc`, 157 files / 2,523 tests, production build and `check:css`; `npm audit` 0 in both.

**Not changed (decisions):**
- A parcel's status can still move backwards: owners use it to correct a mistake.
- Hand-made dialogs in the owner tools still lack full focus handling (an accessibility item for a later pass).

**Left for the owner** (decisions, not bugs): a lawyer's review of every guide page; how long job, trip, child and
farm visit details are kept; repeat orders as one order per delivery and payment per delivery; B2B minimums on
catalogue products and the cart; and the earlier lists above (unchanged).

## Reference-sites reviews (10 Dec 2026)

After the reference-websites work (`note/2026-12-10-reference-sites-review/`), five review passes (the first two are item 1):

1. Reference packs had dropped Premium sections by accident; `frontend-next/lib/starterMerge.ts` restores them (all categories, Business & Commerce in the second pass). Plan periods normalised.
2. Premium keeps each Starter section or the fuller section that replaces it (`test/business/starterMerge.test.ts`).
3. Every section of all 600 sample templates renders without errors (`test/business/samplesRender.test.tsx`).
4. Every audit script re-run in after mode on the local stack, compared check by check with the committed evidence:

| Script | Checks | Result |
|---|---|---|
| Business & Commerce | 84 | as in the seventh review (delivery fee now shown at checkout); `cart-shop-check.mjs` passes |
| Health & Medical | 71 | as in the seventh review (the date and time picker now opens) |
| Beauty & Personal Care | 110 | identical |
| Food & Beverage | 73 | identical |
| Hospitality & Tourism | 107 | moving dates; the Hotel Premium template now has room booking and a date request (reference work) |
| Professional Services | 147 | dates and hour-dependent times only |
| Education | 178 | the date only |
| Transport & Logistics | 196 | hour-dependent times; the Car Wash Starter shows monthly wash plans instead of questions (reference work), so the descriptive "vehicles or fleet" check no longer matches |
| Construction & Trade | 221 | hour-dependent times only |
| Agriculture & Farming | 240 | identical |
| Publish check | 31 | 0 failed |

Every site had 0 page errors. Evidence files rewritten by `publish-check-run.mjs` and `cart-shop-check.mjs` were restored. Backend: `tsc`, 131 unit suites / 1,103 tests.
