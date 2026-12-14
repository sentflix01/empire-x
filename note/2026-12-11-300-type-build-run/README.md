# 300-type build run (11 Dec 2026)

**Question (owner):** can a no-code business owner (builder A) build a working site for each of the 300 business
types with Showroom Studio, and does each site's layout and functional system work for a visitor? Photos were out
of scope; they were handled in a separate photo session.

**Where:** local stack only (`local-stack.sh up`), with the frontend as a production build (`next start`).
No hosted service or production data was used.

## How the run works

`scripts/build-run.mjs <samples.json> <out> [workers] [filter]` builds both samples of every type, 600 sites in all.

- **Owner set-up:** each site gets a fresh owner and business (Pro plan, telebirr payment account), created in the
  local database.
- **Starter sample (300 sites), built in the Studio UI as an owner would:**
  1. sign in and open the template;
  2. press Publish first, which must stop on the sample contact details;
  3. replace the name and contact details;
  4. write over the template's example text;
  5. set opening hours;
  6. remove the sample photos;
  7. press Publish and confirm "Before you publish".
- **Premium sample (300 sites):** built through the same API Studio uses, with the same owner edits.
- **Visitor checks on every site, at 1440 px and 375 px:**
  - page status and sections shown;
  - sideways scrolling, broken text (`undefined`, `NaN`, …) and empty headings;
  - dead links, call and WhatsApp links, the hero button's target;
  - page and console errors, 5xx responses.
- **Action checks:** every action button is pressed, its dialog or inline form is filled in, and it is sent. The
  server's answer is recorded.

`scripts/dump.ts` writes the 600 samples to JSON. It checks them offline first: unknown sections, field rules,
risky wording, placeholders and photos.

Results, screenshots and the log stay in the session scratchpad (they hold generated test accounts). This note
keeps the summary.

## Run 1 (old build, before the fixes below)

| Check | Result |
|---|---|
| Sites published | 597 / 600. The other 3 Studio sign-ins timed out: the harness clicked Sign in before the page was interactive, so it was not a product fault |
| Visitor page status | 200 on all 597, at both widths |
| Sideways scroll, broken text, empty headings, dead links, page errors | none |
| Action buttons pressed | 1,814 |
| Requests that reached the server | 3,209. All 2xx: orders, quote requests, enrolments, lot requests, unit, animal and vehicle enquiries, event requests, catering, job applications |
| 5xx | 1. A `GET /api/flags/repeat-orders` returned 500 once, through the proxy, with no backend error. Over 7,500 other requests were fine |

## Findings and fixes (builder A)

| # | Finding | Fix |
|---|---|---|
| F1 | Template example text ("Add a name", "Add the price", "Add who issued it") went live on 578 of 600 sites. A class was even orderable at "Add the price" | Studio marks example text in the form ("Example text") and refuses to publish until it is written over or the row is deleted (`lib/sampleText.ts`) |
| F2 | 20 section types were not addable from the Sections panel (quote request, rooms, tours, classes, delivery, branches, …) | The panel lists every section type (`SectionsPanel.tsx`, `test/showroom/sectionsCatalogue.test.tsx`) |
| F3 | Buttons read "Add dishe", "Add branche", "Add classe", "Add people" | `singular()` in `BuilderForm.tsx` |
| F4 | The solar quote Send button stayed grey with no reason; the "what should it power" checkboxes had no group label | "To send, add …" under the button; the group is a `fieldset` with a legend |
| F5 | The same silent grey button on 10 more visitor forms (school application consent, catering, property and vehicle enquiries, job applications, farm forms, gift cards, tour, room and class bookings) | Shared `components/ui/MissingHint.tsx` |
| F6 | 137 of 600 samples include an Opening hours section with no days and times. The public page hides it, so the site went live without hours and nobody was told | Studio stops Publish and points to "Use these hours" or removing the section (`unsetHoursSection` in `lib/openingHours.ts`) |
| F7 | The school application said "add the child's date of birth" when a date was filled in but impossible | It now asks for "a date of birth before today, for a child under 19" |

### Not product faults

These were harness limits, fixed in the script:
- the menu basket's "Add" button;
- "Buy Now" with size or colour choices;
- the consent box;
- signing in before hydration;
- example text in list items.

Parcel tracking ("Track") needs a real tracking code and was not exercised. The signing-in case is safe: the
login inputs have no `name`, so an early native submit sends nothing.

## Builder B (skilled developer)

Nothing to build now. The plan lives in `docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a. Apps that publish sites
through the API must pass the same publish checks: sample photos and topic acknowledgements on the server; example
text and empty opening hours are Studio checks to be added to the server before the API opens.

## Run 2 (new production build with F1–F7, run 9d106a)

| Check | Result |
|---|---|
| Sites published | **600 / 600**. All 300 starters through the Studio UI |
| Studio's first Publish | Stopped on the sample contact details on all 300 starters |
| Owner edits | 1,312 example-text fields written over; "Use these hours" pressed on 56 Studio sites; all sample photos removed. Every site then published |
| Visitor page status | 200 on all 600, at 1440 px and 375 px |
| Sideways scroll, broken text, empty headings, dead links, page errors, missing sections | none |
| Action buttons pressed | 1,877 |
| Requests that reached the server | 3,536, all 2xx. Menu basket orders, orders with size or colour choices, the solar quote and school applications now complete too |
| Forms that sent nothing | Only "Track" (parcel tracking), on 11 sites. It needs a real tracking code |
| 5xx | 1. The local frontend proxy lost its connection to the backend once (ECONNRESET); the backend logged no error. Same one-off as in run 1 |

**Gates after the fixes** (`frontend-next/`):
- `npm run lint` passes;
- `npx tsc --noEmit` is clean;
- `npm test`: 170 files, 3,059 tests pass;
- `npm run build` and `npm run check:css` pass.

No backend code changed.

## Review after run 2 (owner: "keep both blocks", then review once again)

An independent code review of the changes found these, all fixed:

| Finding | Fix |
|---|---|
| **Unmarked blocked fields when editing.** Edit and continue links (`?edit=<id>`) carry no template, so Studio marked no field while Publish still refused the example text | The form now marks with the same list Publish checks (all templates), built once after the first paint |
| **Hidden fields could block Publish.** With the `export-lots`, `farm-units` or `item-choices` flag off, example text in the hidden list-item fields blocked Publish, though the owner could not see or clear it | Those fields are not checked while hidden (`groupFieldKeys`, per section and field) |
| **Missing generic samples.** The full list did not include the generic samples used when a category's starter content is switched off | Both sets are collected |
| **Vague or misleading hints** | Class enrolment now names the child's first name or the consent box (not "the learner's details"); the farm viewing hint says "a date in the next 60 days"; the quote form uses the shared hint, whose live region is always present, and no longer lists an item twice |
| **Studio could stay stuck on "Working…".** A publish check that stopped early after "create your Business profile" left it there | Fixed |

Kept as decided by the owner:
- **Live sites.** Updating a site published before these checks also needs its example text cleared. The fields are now marked, so the owner sees where.
- **Business-profile hours.** The Opening hours check stays when only the business profile has hours. The website page hides an empty section; only the business profile page shows the profile's hours. The message now says "your website hides it while it is empty".

## Checks after the review (what the run did not cover)

- **Owners receive what visitors send.** For all 600 run-2 sites, the number of
  requests in the owner's orders list equals the number of visitor POSTs the run
  sent (orders, quotes, enrolments, applications, enquiries, event and catering
  requests, job applications; the menu price check `menu/quote` is not an order).
  Mismatches: 0.
- **Parcel tracking** on all 11 sites with the tracking section, at 375 px: the
  owner creates a delivery (201) and sets "On the way" (200); the visitor's
  number typed in lower case finds it, and `/track/REF` shows "On the way" with
  times; an unknown number in the right format shows "No delivery has this
  number"; no sideways scroll.
- **F8 (fixed): Track stayed grey with no reason** when the number was mistyped
  (10 characters, or any O, 0, I, 1 or other character a number never has). The
  Track box now marks itself invalid and says "A tracking number has 10 letters
  and numbers, never O, 0, I or 1." in a polite live region
  (`components/transport/TrackParcel.tsx`, test in
  `test/transport/transportSite.test.tsx`).

## Owner's side: Orders (signed in as 10 run owners)

One owner for each kind of request (school application, job application, catering,
event, menu order, quote, enrolment, enquiry, service request, farm order by the metre),
at 375 and 1440 px. Every request in the database showed as a card, with no broken text
and no sideways scroll. The owner then acted on one request of each kind on the phone:
set a price, confirm a payment, offer an enrolment place, close an enquiry, "No place
available", "Not taken forward". Each action gave its message, and the database moved
to the right status (`requested` to `awaiting_payment`, `paid` or `cancelled`).

Fixed:
- **F9: on a phone, a school-application card hid its title.** The long "Application
  for …, born …, starts …" line sat in a right-hand column that could not shrink, so
  the title column was squeezed to one word per line. The column is now capped at half
  the card and wraps (`views/Orders.tsx`).
- **F10: no-price requests were badged "Request: price to confirm".** School
  applications, job applications and enquiries never get a price; their badge now says
  "Request: awaiting reply".
- **F11: "1 guests".** Catering and event requests with one guest now say "1 guest" in
  the request title, the owner's notification and email (`backend/routes/directOrders.ts`)
  and on the card.

Tests: `frontend-next/test/orders/ownerOrderCards.test.tsx`,
`backend/test/db/foodRequests.db.test.js` (one guest). Frontend lint, tsc and all
3,063 tests pass; backend typecheck and the food and hospitality DB tests pass.

## Owner set-ups the run skipped: appointments, rooms, tours (12 Dec)

The run's owners never set up bookable services, rooms or tour dates, so no timed
bookings, stays or tours reached Orders. Three run-2 owners did it in the owner screens at
375 px, then a visitor booked on the public site and the owner handled it in Orders:

| Business | Owner set-up | Visitor | Owner in Orders |
|---|---|---|---|
| Dental clinic | Business → Online booking: "Check-up", 30 min, 600 ETB; "Use these hours", Save booking hours | Book a time → Mon 10:00 → details → "Booked" (`201 /appointments`) | Card "Check-up · Mon 14 Dec, 10:00 · paid at the visit · Confirmed"; once the time had passed (moved in the local DB): Attended → Completed, with Invoice |
| Hotel | Rooms → Add a room type: Double room, 2,500 ETB, 2 guests, 3 rooms | Check availability → 2 nights, 1 guest → "Booking request sent" (`201 /bookings`) | Card shows dates, nights, rooms and guests, total 5,000 ETB; Confirm at this price → Awaiting payment |
| Tour operator | Tours → Add a tour (1 day, 3,000 ETB per person) → departure date with 12 seats | Book seats → 2 people → "Booking request sent" (`201 /tour-bookings`) | Card "Leaves 1 Jan 2027 · 2 people", total 6,000 ETB; Confirm at this price → Awaiting payment |

No errors or failed requests, and no sideways scrolling. A closed day (Sunday) is still listed
in the day picker and says "No free times on this day. Try another day."

Fixed:
- **F12: a dental clinic's booking set-up said "Weekly lessons … Learners can book…".**
  The weekly repeat is offered to every business, so the option now reads "Repeat every
  week (optional)" and "People can book the same time every week, for example 8 driving
  lessons or weekly therapy sessions." Which business types should get it is unchanged
  (a product choice). If an owner turns it on, visitors still read "per lesson"
  (translated strings; left as is).

Production build and `check:css` pass (the gap noted after F9–F11).

## The visitor's payment loop through the private link (12 Dec)

A tour booking was followed from the visitor's "View my booking" link at 375 px: request
sent → the owner confirms the price in Orders → the page shows the owner's telebirr
account and "I've paid" → the visitor reports it with a reference → the owner's card shows
"Payment reported" and the reference → "Confirm payment received" → the visitor's page shows
the payment as confirmed. All requests 2xx, no sideways scroll.

Fixed:
- **F13: US-style dates on the visitor's page** ("Expires on 12/19/2026" next to "1 January
  2027"). Expiry, hold and gift-card dates are now day first in Addis Ababa time
  ("19 Dec 2026").
- **F14: the visitor's page called every business "the seller"**, also for tour operators,
  hotels and clinics ("Pay the seller directly", "Seller contact"). It now says "the
  business" throughout.

Test: `frontend-next/test/orders/orderLinkPage.test.tsx`.

**For the owner to decide (not changed):** after a tour, stay, event or catering request is
paid, the owner's only next button is "Mark as processing", then "Mark as shipped" and "Mark
as delivered". Those steps fit goods; the server (`backend/routes/orders.ts`) allows nothing
else from `paid`. Suggested: for services (tours, stays, rentals, events, catering, quotes)
let the owner go from paid straight to "Mark as completed" (which also offers the Invoice).

**Decided and done (owner, 12 Dec: "yes, let paid services go to completed"):** paid or confirmed tour, stay,
rental, event, catering and quote orders now show "Mark as completed", and the server allows it (goods keep the
shipping steps; the customer cannot complete). Checked in the browser on the paid tour: "Mark as completed" →
Completed, with Invoice. Recorded in DECISIONS 2026-12-12.

## Owner set-ups the run skipped: classes, equipment hire, gift cards (12 Dec)

Signed in as run owners (driving school, camera rental, beauty salon), each owner added the
item through their own pages, then a guest booked from the public site, and the owner
confirmed the price and the payment in Orders.

- **Classes:** owner adds a class with a start date and places → visitor enrols → owner
  confirms the price and the payment → the visitor's page shows it paid. No fault.
- **Gift card:** owner adds a gift card → visitor buys one for a friend → owner confirms the
  payment → the code ending is shown and emailed.
- **Equipment hire (camera kit):** owner adds the kit and a price per day → visitor picks two
  days and sends → owner confirms → payment confirmed → "Mark as completed" → Completed, with
  Invoice. All requests 2xx, no sideways scroll.

Fixed:
- **F15: a camera, tool or event-hire business was sent to "Vehicles".** With nothing listed
  yet, the rentals section linked the owner to "Manage vehicles" and told visitors "Vehicles
  will be listed here soon". Outside Transport and Hospitality the section now starts on
  machines: "Manage equipment" opens the Equipment page, and the empty text is "Nothing to
  hire yet…" (owner) or "What you can hire will be listed here soon." (visitor).
- **F16: a new machine required an operator's licence by default.** The form ticked "licence
  required" for every new item, so a visitor hiring a camera could only send after ticking
  "Our operator holds a valid licence". It is now ticked by default for vehicles only.
- **F17: a paid gift card offered "Mark as processing".** A gift card is finished once the
  code is sent; the owner now sees only "Re-send code".
- **F18: a hired machine was counted as "1 vehicle"** on the owner's card, the visitor's page
  and the "request closed" notice. It now says "1 machine".

Tests: `frontend-next/test/rooms/roomBooking.test.tsx`, `test/rooms/rentalLicenceDefault.test.tsx`,
`test/orders/ownerOrderCards.test.tsx`.

Small wording, fixed afterwards (F19):
- the enrolment price box was read out as "Price per item"; it is now "Price per place";
- the equipment booking form asked for "People"; a machine carries no passengers, so the box is
  hidden and one is sent;
- a weekly booking at a clinic or salon said "per lesson" and "a link for each lesson"; it now
  says "each week" and "a link for each week".

Tests: `test/construction/constructionSite.test.tsx`, `test/education/educationSite.test.tsx`.
Full frontend suite: 173 files, 3,071 tests passed.

## Salon with stylists and a deposit; a visitor cancels (12 Dec)

As the run's hair-salon owner: added "Box braids" (180 min, 1,500 ETB, deposit 500 ETB held 3 h), booking
hours, and two stylists (Hana, Meron). A guest booked Box braids with Hana; the summary said "with Hana ·
1,500 ETB · Deposit 500 ETB, paid to the business; the rest at the visit". The owner confirmed the deposit;
the visitor's page said "Deposit confirmed — the rest at the visit". A second guest booked with Meron and
cancelled from the private link: the page and the owner's card say Cancelled, and 08:00 is free again for
Meron. All requests 2xx, no sideways scroll.

Fixed:
- **F20: the owner's card did not say who the booking was with** until the owner had acted on it: the Orders
  list did not return the stylist's name (`backend/routes/orders.ts`, test in `appointmentStaff.db.test.js`).
- **F21: a deposit was confirmed as "payment received", then the booking showed "Paid"**, though the rest is
  paid at the visit. The button is now "Confirm deposit received" and the status "Deposit paid".
- **F22: the owner's card showed "1500.00 ETB"** once a price was set (also "2400.00 ETB" on the rental). It
  now shows "1,500 ETB".
- **F23: one tap cancelled a booking or enrolment**, with the button right under the payment details. It now
  asks "Cancel this booking? This cannot be undone." with "Yes, cancel" and "Keep it". Once a deposit is paid
  the visitor can no longer cancel from the link (unchanged), and the page now says "To change or cancel,
  contact the business."

Tests: `frontend-next/test/orders/ownerOrderCards.test.tsx`, `test/orders/orderLinkPage.test.tsx`,
`backend/test/db/appointmentStaff.db.test.js`. Full frontend suite: 173 files, 3,074 tests passed; backend
typecheck and the appointment, staff and service-completion DB tests pass.

## Packages of visits, sold and used at the counter (12 Dec)

As the hair-salon owner: added a package "5 braiding visits" (6,000 ETB, for Box braids). It showed on the site
as "5 visits · Box braids · valid 365 days"; a guest bought it, the owner confirmed the payment, and a code was
issued. At the counter the owner checked the code (typed in lower case with spaces), used 1 visit (5 → 4), and
asking for 9 was refused by the server (409). Locally the email is only logged by subject, so the test gave the
run's package a known code in the local database (`r300/own/counter.mjs`); the server tests read the real
emailed code (`giftCards.db.test.js`).

Fixed:
- **F24: a package was called a "Gift card"** on the owner's order card and in the owner's notification
  ("Gift card ordered"). The orders list now returns `gift_kind`; the card says "Package of visits" and the
  notification "Package ordered". Error texts say "gift card or package".
- **F25: a refused use showed no message where the owner was looking.** The error appeared at the bottom of the
  section, under the sold-codes list (off screen on a phone), and the old "Used" message stayed up. It now shows
  right under the Use button ("Only 3 visits left in this package") and clears when the owner types.
- **F26: dates on the gift screen were "12/12/2027"**; they are now "12 Dec 2027". "visit(s)" is now "1 visit"
  or "3 visits" (owner screen, visitor page, server message).

Tests: `frontend-next/test/gifts/giftCards.test.tsx`, `test/orders/ownerOrderCards.test.tsx`,
`backend/test/db/giftCards.db.test.js`. Full frontend suite: 173 files, 3,076 tests passed (a first run had 3
timing failures in unrelated feed and photo tests under load; they passed alone and on the re-run).

## A signed-in visitor (14 Dec)

The run's visitors were all guests. Signed in with the seeded test account, a visitor booked the salon's Box
braids with Hana (deposit 500 ETB), then opened Orders. The booking was linked to the account and every request
was 2xx, with no sideways scroll, but the visitor had to work around several things.

Fixed:
- **F27: ten visitor forms asked a signed-in visitor for their name and email again** (booking a time, menu
  order, catering, gift cards, quote request, job application, school application, vehicle and property
  enquiries, farm forms). They now start filled in from the account (`lib/useSignedInContact.ts`); the visitor
  can still change them. Rooms, tours, enrolment and checkout already did this. After merging `main` (14 Dec),
  they also fill in when the account arrives after the form opened (the page was still loading), using main's
  `useAccountPrefill`; what the visitor already typed is kept (`usePrefillSignedIn`).
- **F28: Orders opened on an empty "My Sales"** for someone who sells nothing. It now opens on "My Purchases"
  when there are no sales.
- **F29: the visitor's card said "Seller: <the owner's personal name>"**, "Message seller", "Waiting for the
  seller's price". It now says "From: <business name>" (the list returns `business_name`), "Message the
  business", "Waiting for the business's price" (as on the private link, F14).
- **F30: one tap on "Cancel booking" or "Cancel enrolment" in Orders cancelled it**; it now asks first (as on the
  private link, F23). A deposit booking says "I've paid the deposit".
- **F31: an appointment's details showed "Delivery Tracking 1 2 3 4 5"**. Tracking now shows only for orders
  that are delivered (not bookings, services, enrolments, applications, enquiries or gift cards).
- The booking, quote, school-application and gift forms say "It also shows in your Orders" to a signed-in
  visitor instead of "No account needed".

Tests: `frontend-next/test/professional/signedInContact.test.tsx`, `test/orders/ownerOrderCards.test.tsx`,
`backend/test/db/giftCards.db.test.js`. Full frontend suite: 174 files, 3,080 tests passed.

Open (not caused by this work): three tests (`test/feed/PhotoViewer.test.tsx` twice,
`test/showroom/samplePhotos.test.tsx` once) failed in two of four full runs under load and passed alone and on
re-runs. They look timing-sensitive; worth giving them more time or less work per test.

