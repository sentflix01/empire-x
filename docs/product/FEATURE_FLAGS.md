# Nodbusiness — Feature Flags & Rollout Strategy

> How Nodbusiness ships features safely: the real flag registry, how evaluation works, and the
> rollout rules every engineer follows.
> **This page is generated against `backend/lib/featureFlags.ts` — the code is the source of
> truth. Update this doc in the same PR that changes `DEFAULT_FLAGS`.**
> Last updated: 2026-12-24

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| A/B | A/B testing — comparing two variants to measure which performs better |
| API | Application Programming Interface |
| SDK | Software Development Kit |

---

## 1. How the flag system works (actual implementation)

Priority order — highest wins:

1. **Environment variable** `FF_<FLAG_NAME>` (`true` / `1` → on; anything else → off)
2. **Redis** key `ff:<flag_name>` holding a JSON `{enabled, rollout}` payload — lets admins flip flags live without a redeploy (`setFlag()`)
3. **Hardcoded defaults** in `DEFAULT_FLAGS` (`backend/lib/featureFlags.ts`)

Evaluation semantics:

- `enabled: false` → always off.
- `rollout: 100` → on for everyone.
- Otherwise → deterministic per-user hash of `userId % 100 < rollout`, so a user's assignment never flips between requests.

API: `isEnabled(flagName, userId?)`. There is no PostgreSQL table and no frontend flag SDK;
the frontend consumes flags through `/api/flags` when needed.

**Emergency kill switch:** set the Redis key via `setFlag(name, false)` (or `redis-cli SET ff:<name> '<{"enabled":false,"rollout":0}>' EX 3600`). This takes effect immediately with no redeploy, **unless an `FF_<NAME>` env var is set for that flag**: the env var wins, and Redis or the admin panel then change nothing. `render.yaml` sets `FF_STRIPE_PAYMENTS` and `FF_CHAPA_PAYMENTS`, so those two are switched off only by changing the env var in Render and deploying (audit NB-015).
Changing an `FF_*` env var in Render triggers a redeploy — it is *not* the fast path.

---

## 2. Flag registry (matches `DEFAULT_FLAGS` exactly)

### Payments
| Flag | Default | Description |
|------|---------|-------------|
| `stripe_payments` | ✅ on (100%) | Stripe hosted checkout (automatic payment methods) |
| `chapa_payments` | ❌ off | Chapa local payment integration (ETH) |

### AI
| Flag | Default | Description |
|------|---------|-------------|
| `ai_description_gen` | ✅ on (100%) | AI product description generator |
| `stories` | ✅ on (100%) | Stories (24-hour posts). Off: lists return empty, story actions answer 503, the bar hides; nothing is deleted (`FF_STORIES`) |
| `ai_chat` | ✅ on (100%) | AI chat assistant |
| `page_guided_tours` | ❌ off | Opens the page guide by itself on a first visit (never on sign-in, register or password pages). The **Page guide** button works either way. Default off: owner decision 6 Nov 2026 (audit F-031) |

The public page guide checks only `GET /api/flags/page-guided-tours`; its completion state is stored in the user's browser. See [Page Guided Tours](PAGE_GUIDED_TOURS.md) for behavior and rollout details.

### Commerce & logistics
| Flag | Default | Description |
|------|---------|-------------|
| `delivery_tracking` | ✅ on (100%) | Delivery timeline tracking |
| `return_requests` | ✅ on (100%) | Return and refund requests |
| `invoice_generator` | ✅ on (100%) | PDF invoice generation |
| `low_stock_alerts` | ✅ on (100%) | Low-stock alerts for sellers |
| `nearby_product_search` | ✅ on (100%) | Product/shop search on Nearby map |
| `promoted_posts` | ❌ off | Promoted posts / ads system |

### Social & discovery
| Flag | Default | Description |
|------|---------|-------------|
| `personalized_feed` | ❌ off | Ranked feed algorithm instead of chronological |
| `map_clustering` | ✅ on (100%) | Map pin clustering |
| `profile_peek` | ✅ on (100%) | Profile peek modal on map markers |
| `swipe_feed` | ❌ off | TikTok-style swipe feed |
| `community_groups` | ❌ off | Community groups feature |

### Media & engagement
| Flag | Default | Description |
|------|---------|-------------|
| `video_posts` | ❌ off | Allow video uploads in posts |
| `virtual_gifts` | ❌ off | Virtual gifting on posts |
| `live_streaming` | ❌ off | Live streaming via Agora/LiveKit |

### Account & platform
| Flag | Default | Description |
|------|---------|-------------|
| `two_factor_auth` | ❌ off | TOTP two-factor authentication |
| ~~`business_hours`~~ | removed 2026-11-28 | Was never checked by any code; replaced by `appointment_booking` (Health & Medical audit) |
| `business_type_picker` | ✅ on (100%) | Create/Edit Business picks Category › Subcategory › Type, and Showroom Studio's template step shows the same groups. Off: the older 9-category grid comes back; saved data is kept. Public check: `GET /api/flags/business-type-picker`. Decision 2026-11-25 |
| `studio_add_missing_words` | ✅ on (100%) | Showroom Studio Live preview: the chosen section shows an "Add …" chip for each of its empty words (a subtitle, button words, a heading …; not phone, email or link fields). A tap opens the typing box, empty, where the words will show; Esc or leaving it empty keeps the field empty with no Undo step, and a stand-in is never saved. Words a section does not draw on its own open the form at that section; with `studio_page_words` on, the words a section never shows get no chip and are in its Settings panel instead. Off: empty words are filled in on the form only. Public check: `GET /api/flags/studio-add-missing-words`. Decision 2026-12-18 (Step 5) |
| `studio_inline_details` | ✅ on (100%) | Showroom Studio Live preview: a click on a section's phone, WhatsApp, email or social link opens a small box with the right keyboard and the form's own checks instead of following the link; a wrong value keeps the box open with a message, `https://` is added to a bare link and unsafe links are refused; saving it empty removes it. Empty ones and the video link get "Add …" or "Change …" chips on the chosen section. Each save is its own Undo step. Off: these change in the form only. Public check: `GET /api/flags/studio-inline-details`. Decision 2026-12-18 (Step 5 part 2) |
| `studio_inline_settings` | ✅ on (100%) | Showroom Studio Live preview: a Settings button in the toolbar of a section with switches, dates or opening hours (the top section's Call now and WhatsApp buttons, the offer's Last day, Opening hours' Days and times, the catalogue's Show how many are left), and one in each list item's toolbar opens that item's settings ("Sell as product": the catalogue product it sells; Sold by, Availability and its date, its switches, a dish's labels; groups the form hides stay hidden), with the form's own controls: a popover on computers and tablets, a sheet from the bottom on phones. Each change shows on the page at once and is an Undo step. Off: these change in the form only. Public check: `GET /api/flags/studio-inline-settings`. Decision 2026-12-20 (Step 9) |
| `studio_page_words` | ✅ on (100%) | Showroom Studio Live preview: facts shown inside a longer line can be typed over on the page like other words (a car's year, mileage, fuel, gearbox and duty; an animal's breed, age, sex, weight and vaccinations; a unit's type, size, bedrooms and floor; a project's details; an event's date and seats; a licence number and valid-until date; a plan's price; a case study's result; the areas served; a farm item's minimum order, registration number and lot details). Inside the preview each fact is drawn in its own element; the published site is drawn as before. Words the page does not show (a room's check-in times and rules, the quote and school forms' choice lists, an item's choices, prices per choice and lot details, a branch's phone, a gallery caption, the gift cards section's words before any are on sale) are in the section's or the item's Settings panel, and the Words menu opens it at them ("Not shown on the page: opens Settings"). Off: these change in the form only. Public check: `GET /api/flags/studio-page-words`. Decision 2026-12-21 (Step 10) |
| `studio_item_drag` | ✅ on (100%) | Showroom Studio Live preview: each list item's toolbar (a product, a menu item, a plan, a question …) starts with a ⋮⋮ grip to drag the item to a new place: with a mouse or pen at once, with a finger after a short press (300 ms), so a swipe that starts on the grip still scrolls the page. A line shows where it will land (beside a card in a row, above or below one alone on its row), the preview scrolls near its edges, Esc cancels, and each drop is one Undo step announced to screen readers. The Move earlier / Move later buttons stay (keyboard and screen readers; WCAG 2.2 SC 2.5.7). Off: items move with the buttons only. Public check: `GET /api/flags/studio-item-drag`. Decision 2026-12-20 (Step 8) |
| `studio_words_menu` | ✅ on (100%) | Showroom Studio Live preview: a "Words" button in each section's toolbar opens a menu of the section's words and links (arrow keys, Enter, Esc). Each entry opens the box a click or chip opens: typing over the words, "Add …" for empty words, the box for a phone, email or link; words the section does not show on their own open the form, or the Settings panel at them with `studio_page_words` on. Focus comes back to the button when the box closes. For keyboard and screen-reader users. Off: these are reached by clicking them or in the form. Public check: `GET /api/flags/studio-words-menu`. Decision 2026-12-19 (Step 6) |
| `studio_section_drag` | ✅ on (100%) | Showroom Studio: each section has a ⋮⋮ grip to drag it to a new place with a mouse, pen or finger, in the Sections list and (computers and tablets) in its toolbar on the Live preview; a line shows where it will land, the list or preview scrolls near its edges, Esc cancels, and each drop is one Undo step announced to screen readers. Phones drag in the Sections list only. The arrow buttons stay (keyboard and screen readers; WCAG 2.2 SC 2.5.7). Off: sections move with the arrows only. Public check: `GET /api/flags/studio-section-drag`. Decision 2026-12-18 (Step 4) |
| `studio_settings_beside` | ✅ on (100%) | Showroom Studio Live preview on a computer or tablet: a section's or list item's Settings panel opens beside the section, on its left over the form column (or the Sections list with "Hide form"), level with the Settings button, when a whole panel fits there, so the page it changes stays in view. Without room (a narrow window, or a tablet showing the preview alone) it opens below the button as before. Phones keep the sheet from the bottom. Off: the panel opens below the button, over the section. Public check: `GET /api/flags/studio-settings-beside`. Decision 2026-12-21 (Step 11) |
| `studio_form_hidden_default` | ✅ on (100%) | Showroom Studio on a computer or tablet opens with the form hidden: the Sections list and the Live preview, with "Show form" in the preview header. An owner who has pressed "Show form" or "Hide form" on this device keeps that choice. Owners who never chose see a one-time hint above the preview. Needs `studio_preview_editing`; phones are not affected. Off: the form shows unless the owner hid it. Public check: `GET /api/flags/studio-form-hidden-default`. Decision 2026-12-21 (Step 13) |
| `website_history` | ✅ on (100%) | Website history: each Update of a published website keeps the version it replaces (the last 10, owner only), so its owner can bring one back in Studio (More → Website history) as unsaved changes, or delete it. Off: no new versions are kept and the history cannot be opened; versions already kept stay |
| `studio_show_problems` | ✅ on (100%) | Showroom Studio: when Publish stops, the field it stopped on opens with the focus in it, and "% filled" in the Sections list opens a list of what is left (what stops publishing first, then empty fields), each row opening its field. Off: Publish only shows a message and "% filled" is plain text. Public check: `GET /api/flags/studio-show-problems`. Decision 2026-12-21 (Step 13) |
| `studio_inline_list_items` | ✅ on (100%) | Showroom Studio Live preview: each list item on the page (a product, menu item, plan, team member, question …) gets Move earlier, Move later, Copy (right after it) and Delete (asks first), shown on the item pointed at or tapped and on keyboard focus, plus "Add item" under the last item (adds an empty item and opens it in the form, or in the one-section panel when the form is hidden, at its first field); the form's item cards get Move up, Move down and Copy too. Each is its own Undo step. Lists filled from a connected data source get no buttons. Off: items are added and removed in the form only. Public check: `GET /api/flags/studio-inline-list-items`. Decision 2026-12-18 (Step 3) |
| `studio_inline_items` | ✅ on (100%) | Showroom Studio Live preview: the words of list entries can be typed on the page too (item names, descriptions and prices; plans, team members, questions …); each change replaces only that entry in its list, with Undo. Needs `studio_inline_text`. Off: list words change in the form only (headings and photos stay). Public check: `GET /api/flags/studio-inline-items`. Decision 2026-12-18 (Step 2, part 3) |
| `studio_inline_photos` | ✅ on (100%) | Showroom Studio Live preview: each photo of the chosen (or pointed-at) section, including photos of list entries such as items, has Change photo (same checks and upload as the form: photos only, 10 MB at most) and Remove (asks first); the photo is saved through the same field as the form, with Undo. Off: photos change in the form only. Public check: `GET /api/flags/studio-inline-photos`. Decision 2026-12-18 (Step 2, part 2) |
| `studio_inline_text` | ✅ on (100%) | Showroom Studio Live preview: a click on a section's words (headings, descriptions, the line about you, button words, the address) opens a typing box over them in the page's own lettering; each change goes to the same field as the form, Enter (Ctrl+Enter for several lines) or a click elsewhere keeps it, Esc puts it back. Only plain text fields with words in them; phone, email and links stay in the form. Off: words change in the form only (section tools stay, flag `studio_preview_editing`). Public check: `GET /api/flags/studio-inline-text`. Decision 2026-12-18 |
| `studio_preview_editing` | ✅ on (100%) | Showroom Studio step 3: each section in the Live preview has Edit, Move up, Move down, Add a section below and Delete (asks "Remove …?" first); the preview, the Sections list and the form stay in step; "Hide form" (computer and tablet) hides only the form, and Edit then opens that one section beside the preview. Off: the preview is view-only and the form always shows. Public check: `GET /api/flags/studio-preview-editing`. Decision 2026-12-17 |
| `commerce_starter_content` | ✅ on (100%) | Showroom Studio opens each Business & Commerce type on its own section order and sample items, with no claims on the owner's behalf (audit F-001, F-002). Off: the older shared sample. Public check: `GET /api/flags/commerce-starter-content`. Audit 2026-11-27 |
| `checkout_coupons` | ✅ on (100%) | Buyers enter the seller's coupon code in checkout; the server checks seller, dates, limit and minimum order and lowers the total; usage counts when the seller confirms payment (F-005). Off: the code field hides and codes are refused (503). Public check: `GET /api/flags/checkout-coupons`. Audit 2026-11-27 |
| `product_variants` | ✅ on (100%) | Owners add options (size, colour…) with their own stock and optional price; buyers pick one with buttons in checkout and the order records it (F-006). Off: editor and picker hide; orders naming an option are refused (503). Public check: `GET /api/flags/product-variants`. Audit 2026-11-27 |
| `checkout_delivery` | ✅ on (100%) | Owners set pickup and delivery zones (fee, free-over amount, time); buyers choose in checkout and the fee is part of the total (F-004). Off: no choice shown and orders carry no delivery fee. Public check: `GET /api/flags/checkout-delivery`. Audit 2026-11-27 |
| `multi_item_checkout` | ✅ on (100%) | The cart checks out all items from one shop as a single order with line items, one payment and one delivery (F-003). Off: the cart shows one Buy per item again. Public check: `GET /api/flags/multi-item-checkout`. Audit 2026-11-27 |
| `health_starter_content` | ✅ on (100%) | Showroom Studio opens each Health & Medical type on its own sections and sample services, with no outcome, cure or superiority wording (audit H-001, H-002). Off: the older shared sample. Public check: `GET /api/flags/health-starter-content`. Audit 2026-11-28 |
| `health_service_reviews` | ✅ on (100%) | Reviews of Health & Medical businesses describe the service only: new comments with treatment-outcome wording are refused (422 `HEALTH_OUTCOME_REVIEW`) and older ones are hidden; stars still count. Owner decision 2026-11-28, to revisit after a legal review of Ministry of Health Directive 1134/2026. Off: reviews as for other businesses. Public check: `GET /api/flags/health-service-reviews` |
| `appointment_booking` | ✅ on (100%) | Owners list bookable services (duration, price) and weekly hours; visitors pick a free time and book as guests, with no double booking; no health details are asked (audit H-005). Off: the booking button sends a message as before and booking routes answer 503; existing bookings are kept. Public check: `GET /api/flags/appointment-booking` |
| `appointment_reminders` | ✅ on (100%) | About 24 hours before a confirmed appointment the patient or customer gets an email reminder (and Telegram when linked) (audit H-006). Off: no reminders are sent. Public check: `GET /api/flags/appointment-reminders` |
| `publish_acknowledgements` | ✅ on (100%) | Before a website is published, the owner sees only the topics it touches (health, alcohol, client photos, bookings, deposits, offers, payments…), each linked to its page in "Rules for your website" (`/guide`), and confirms each one; the server records who, when and which guide version, and asks again when a guide changes or a new topic appears (owner decision 29 Nov 2026). Off: sites publish without acknowledgements. Public check: `GET /api/flags/publish-acknowledgements` |
| `hospitality_starter_content` | ✅ on (100%) | New Hospitality & Tourism sites start from a sample for their type: rooms with check-in/out times and a stay rule, tours with dates, day trips with booking, a date request for wedding venues, vehicles for car rental; prices in ETB (Hospitality audit F-001). Off: the generic sample. Public check: `GET /api/flags/hospitality-starter-content`. Audit 2026-12-04 |
| `tour_departures` | ✅ on (100%) | Tours with departure dates and seats: the owner adds tours and dates at `/business/tours`; visitors book seats at a price per person, held 48 hours (F-002). Off: the tours section is hidden and no seats are booked. Public check: `GET /api/flags/tour-departures`. Audit 2026-12-04 |
| `fixed_start_times` | ✅ on (100%) | A bookable service may list fixed start times (up to 12), e.g. 09:00 and 14:00 for a day tour (F-003). Off: start times are ignored and slots follow the hours. Public check: `GET /api/flags/fixed-start-times`. Audit 2026-12-04 |
| `date_requests` | ✅ on (100%) | The "Check a date" website section asks for a date, guests and the kind of event; the owner prices it as a request (F-004). Off: the section is hidden and no requests are taken. Public check: `GET /api/flags/date-requests`. Audit 2026-12-04 |
| `rentals_by_day` | ✅ on (100%) | Vehicles (rooms with `kind = 'vehicle'`) rented by the day with pick-up and return dates and no double-booking; Vehicles tab on the rooms page and a "Rentals" section (F-005). Off: no new vehicles and no rental bookings. Public check: `GET /api/flags/rentals-by-day`. Audit 2026-12-04 |
| `professional_starter_content` | ✅ on (100%) | New Professional Services sites start from a sample for their type: licences and a quote request for legal types, monthly packages for accountants, IT support and agencies, open jobs for recruiters, "Check a date" for planners, calm wording for funeral services; prices in ETB (Professional Services audit F-001). Off: the generic sample. Public check: `GET /api/flags/professional-starter-content`. Audit 2026-12-05 |
| `memberships` | ✅ on (100%) | The Memberships website section (Pro): customers order a plan and pay the business directly. Off: no new orders for a plan; paid periods and their reminders go on |
| `loyalty_card` | ✅ on (100%) | The Loyalty card website section (Pro): a stamp for each paid order, a reward when the card is full. Off: nobody can take a new card; earlier cards still count and rewards can still be given |
| `waiting_list` | ✅ on (100%) | The Waiting list website section (Pro): visitors ask to be told once, the owner tells them with one button. Off: nobody can join and no messages are sent; owners still see their list |
| `latest_news` | ✅ on (100%) | The Latest news website section shows the owner's 3 newest feed posts to every visitor, once the owner adds it. Off: the section shows nothing |
| `quote_requests` | ✅ on (100%) | Guests ask for a quote with what they need, a budget range and a deadline, from the "Request a quote" section or a "Get Quote" card; it lands in Orders to be priced (F-002). Off: the section is hidden, "Get Quote" opens the signed-in message, and the server refuses quote requests. Public check: `GET /api/flags/quote-requests`. Audit 2026-12-05 |
| `job_applications` | ✅ on (100%) | "Apply" on job cards: name, contact, a note and an https link, no CV upload; stored in Orders, closed after 30 days without an answer (F-005). Off: "Contact us to apply" and no applications. Public check: `GET /api/flags/job-applications`. Audit 2026-12-05 |
| `meeting_modes` | ✅ on (100%) | A bookable service lists how it can take place (in person, phone, video) and the client chooses one (F-003). Off: the owner's checkboxes are hidden and the choice is not required. Public check: `GET /api/flags/meeting-modes`. Audit 2026-12-05 |
| `education_starter_content` | ✅ on (100%) | New Education sites start from a sample for their type: programs and fees per term with "Apply for a place" for schools, next courses and a placement test or trial for tutoring, language, vocational and arts schools, licences for kindergartens, driving and nursing schools, products for supply shops; ETB, no invented numbers (Education audit F-001). Off: the generic sample. Public check: `GET /api/flags/education-starter-content`. Audit 2026-12-09 |
| `class_enrolment` | ✅ on (100%) | Classes with a class size (owner page "Classes", "Classes" section) and "Enrol" / "Sign up" on schedule rows of Education sites; seats counted on the server, a waiting list when full, "Offer the place" for the owner (F-002, F-003). Off: the page and section are hidden, rows say "Book" (a shop request) and the server refuses enrolments. Public check: `GET /api/flags/class-enrolment`. Audit 2026-12-09 |
| `school_applications` | ✅ on (100%) | The "Apply for a place" section: program, start, the child's first name and date of birth, the parent's details and consent; an application with no price, closed after 60 days without an answer (F-004). Off: the section is hidden and no applications are taken. Public check: `GET /api/flags/school-applications`. Audit 2026-12-09 |
| `learner_details` | ✅ on (100%) | Bookings with teaching businesses ask "For me / For my child" (first name, optional age, parent's consent) (F-005). Off: not asked. Public check: `GET /api/flags/learner-details`. Audit 2026-12-09 |
| `weekly_lessons` | ✅ on (100%) | A paid service without a deposit may let visitors book the same weekly time for 2 to 12 weeks; every week must be free and within the 90 days bookings open. Off: the owner's setting is hidden and only one-time bookings are taken. Public check: `GET /api/flags/weekly-lessons`. Audit 2026-12-09 |
| `transport_starter_content` | ✅ on (100%) | New Transport sites start from a sample for their type: rides, deliveries, cars, washes or tyres with what each price is for (per trip, per km, per day, per parcel, per wash), a booking, quote or rental, a licence line where it applies; Call and WhatsApp in the hero for roadside help; ETB, no invented numbers (Transport audit F-001). Off: the generic sample. Public check: `GET /api/flags/transport-starter-content`. Audit 2026-12-09 |
| `transport_details` | ✅ on (100%) | Ride bookings ask pick-up, drop-off, passengers, bags and an optional flight; car-service bookings the vehicle type and plate; courier and moving quotes from, to, weight and size or home size, floors and lift; shown in Orders (F-002, F-003, F-006); ride services take as many bookings at one time as the business's "bookings at the same time". Off: not asked, and one ride booking per time. Public check: `GET /api/flags/transport-details`. Audit 2026-12-09 |
| `parcel_tracking` | ✅ on (100%) | Owners give a delivery a reference number (owner page "Deliveries") and move it through booked → picked up → on the way → delivered; anyone with the number sees the status on `/track`; the "Track your parcel" section. No live location (F-003). Off: the pages, the section and the owner list are closed. Public check: `GET /api/flags/parcel-tracking`. Audit 2026-12-09 |
| `rental_options` | ✅ on (100%) | A rental vehicle can offer a driver for a price per day, a deposit and a licence rule; the renter chooses self-drive or with a driver and ticks "I have a valid driving licence"; no licence number stored (F-004). Off: not shown or asked. Public check: `GET /api/flags/rental-options`. Audit 2026-12-09 |
| `vehicle_enquiries` | ✅ on (100%) | The "Vehicles for sale" section shows year, mileage, fuel, gearbox and duty; "Ask about this car" and "Book a viewing" are stored as enquiries in Orders with no price, not shop orders (F-005). Off: the cars are shown without the enquiry form. Public check: `GET /api/flags/vehicle-enquiries`. Audit 2026-12-09 |
| `construction_starter_content` | ✅ on (100%) | New Construction & Trade sites start from a sample for their type: what each price is for (per m², per visit, per day, per month, per load) or a quote, a licence with grade and "valid until", finished projects, properties or machines where they apply; a hero Call for trades and emergency types; ETB, no invented numbers, no warranty or savings promises (Construction audit F-001). Off: the generic sample. Public check: `GET /api/flags/construction-starter-content`. Audit 2026-12-10 |
| `job_details` | ✅ on (100%) | Home-visit bookings at trades ask the area, a landmark, what needs doing and "urgent" (cleaning also place and rooms); building and site quotes ask the site, m², floors, drawings and permit, an optional site visit and budgets over 10,000,000 ETB; solar quotes the loads, bill, hours and roof with an estimate; security quotes guards and shifts; shown in Orders (F-002, F-006, F-007, F-009). Off: not asked. Public check: `GET /api/flags/job-details`. Audit 2026-12-10 |
| `equipment_hire` | ✅ on (100%) | Machines (rooms with `kind = 'equipment'`) hired by the day: Equipment tab, operator price, deposit, shortest hire 1–90 days and delivery to the site, shown in the "Rentals by day" section (F-008). Needs `rentals_by_day`. Off: no new machines and no machine hires; visitors do not see machines; owners can still hide or reorder them. Public check: `GET /api/flags/equipment-hire`. Audit 2026-12-10 |
| `unit_enquiries` | ✅ on (100%) | The "Properties" section's "Ask about this unit" and "Book a site visit" are stored as enquiries in Orders with no price, closed after 14 days (F-005). Off: the units are shown without the enquiry form. Public check: `GET /api/flags/unit-enquiries`. Audit 2026-12-10 |
| `agriculture_starter_content` | ✅ on (100%) | Studio starts each of the 30 Agriculture & Farming types on its own sections: products with a unit and a minimum, a season or next batch, export lots, animals, services per visit or hectare, registration and certificate lines; no invented numbers (F-001). Off: the older shared sample. Public check: `GET /api/flags/agriculture-starter-content`. Audit 2026-12-10 |
| `farm_units` | ✅ on (100%) | Website items can be sold by a unit (kg, quintal, tonne, litre, tray, dozen, piece, head, bag, box, bunch, crate, stem, metre), with decimals for weight, volume and length, a minimum order, availability (now, pre-order from a date, sold out), a pick-up or delivery day, a registration number and "Ask before buying" (an enquiry instead of Buy); the server applies them (F-002 to F-004, F-009). Off: whole quantities as before. Public check: `GET /api/flags/farm-units`. Audit 2026-12-10 |
| `repeat_orders` | ✅ on (100%) | Items marked repeatable can be requested every day or every week from a first day for up to 12 weeks; the owner prices one delivery and the total counts them all (F-005). Off: one-time requests only. Public check: `GET /api/flags/repeat-orders`. Audit 2026-12-10 |
| `export_lots` | ✅ on (100%) | Export lots show origin, process, grade, altitude, harvest, bags and score with "Request a sample" and "Ask for an offer" instead of Buy; exporters' quotes ask the lot, quantity and unit, destination, port and Incoterm (F-006). Off: lots are ordinary items and quotes are generic. Public check: `GET /api/flags/export-lots`. Audit 2026-12-10 |
| `animal_enquiries` | ✅ on (100%) | The "Animals for sale" section: breed, age, sex, weight and vaccinations; "Ask about this animal" and "Book a viewing" are stored as enquiries with no price, closed after 14 days (F-008). Off: the animals are shown without the enquiry form. Public check: `GET /api/flags/animal-enquiries`. Audit 2026-12-10 |
| `farm_details` | ✅ on (100%) | Vet visits ask the animals, how many, what is wrong, the area, a landmark and "urgent"; soil tests, adviser and irrigation visits ask the crop, hectares and area; ploughing and irrigation quotes ask the hectares, crop and area (F-007, F-010, F-011). Off: not asked. Public check: `GET /api/flags/farm-details`. Audit 2026-12-10 |
| `item_choices` | ✅ on (100%) | A website item can list up to two choices (for example Size: S, M, L and Colour: Black, Navy); the buyer must pick one of each, the server refuses a value not on the list (422) and the order title shows them, such as "Linen shirt (Size: M · Colour: Navy)". The owner may set a price for each value of the first list (paint 4 L or 20 L); the request records the price for the picked value (2026-12-11). Off: items order without choices. Public check: `GET /api/flags/item-choices`. Reference-sites review 2026-12-10 |
| `catering_requests` | ✅ on (100%) | The "Catering request" website section sends a request with the event date, number of guests and what is wanted; the owner sets the price as for any request (Food audit F-006). Off: the section is hidden and no requests are taken. Public check: `GET /api/flags/catering-requests`. Audit 2026-11-29 |
| `order_times` | ✅ on (100%) | Menu orders ask when they should be ready: times inside the website's opening hours, starting after the business's preparation time (default 30 minutes), today and tomorrow; the server refuses a time outside the hours (Food audit F-004). Off: no time is asked. Public check: `GET /api/flags/order-times`. Audit 2026-11-29 |
| `menu_ordering` | ✅ on (100%) | Visitors add several dishes from a website menu to one order, priced by the server from the published menu (plain numeric prices only), with pickup or the business's delivery areas; paid to the business directly or on collection (Food audit F-002). Off: "Order" on a dish sends a one-dish request the owner prices. Public check: `GET /api/flags/menu-ordering`. Audit 2026-11-29 |
| `food_starter_content` | ✅ on (100%) | Showroom Studio opens each Food & Beverage type on its own menu in groups (with fasting, spicy and allergen labels), products or catering packages; never shisha; alcohol listed plainly with an 18+ note and no offers (Food audit F-001, F-003, F-007, F-008). Off: the older shared sample. Public check: `GET /api/flags/food-starter-content`. Audit 2026-11-29 |
| `gift_cards` | ✅ on (100%) | Owners sell gift cards (a value) and packages (a number of visits). Buyers pay the business directly; a code is emailed when the owner confirms the payment, and the owner redeems it at the visit (Beauty audit F-005). Off: the section and owner screens are hidden and no new codes are sold. Public check: `GET /api/flags/gift-cards`. Audit 2026-11-28 |
| `appointment_deposits` | ✅ on (100%) | A bookable service can ask for a deposit, paid directly to the business; the time is held for a few hours and released if no payment is reported. Without a deposit a booking is a request paid at the visit (Beauty audit F-004). Off: priced bookings wait for the full payment as before. Public check: `GET /api/flags/appointment-deposits`. Audit 2026-11-28 |
| `appointment_staff` | ✅ on (100%) | Owners list staff (display name only) with the services they do and their working days; visitors choose a person or "anyone available", and each person has their own free times (Beauty audit F-003). Off: one shared calendar with "bookings at the same time". Public check: `GET /api/flags/appointment-staff`. Audit 2026-11-28 |
| `beauty_starter_content` | ✅ on (100%) | Showroom Studio opens each Beauty & Personal Care type on its own menu and section order (salons: team and gallery; shops: products), with no skin-lightening, weight or result wording (Beauty audit F-001, F-002). Off: the older shared sample. Public check: `GET /api/flags/beauty-starter-content`. Audit 2026-11-28 |
| `business_integrations` | ❌ off | Business webhooks and API keys. Off: `POST /api/business-webhooks`, `PUT /api/business-webhooks/:id` and `POST /api/business-api-keys` answer `503 FEATURE_DISABLED`; listing and revoking stay open and existing rows are kept. Plans show these as "Coming soon, not included yet". Turn on only once delivery (webhooks) or key authentication (API keys) is built (`FF_BUSINESS_INTEGRATIONS`). Decision 2026-12-09 App batch, decision 6; audit NB-003, NB-034 |
| `navigation_v2` | ✅ on (100%) | Navigation redesign: Social \| Business tabs at the top of the feed; sidebar top section Home, Profile, Messages (Friends, Businesses and Marketplace under Discover; Explore and the sidebar Personal \| Business pills removed); phone bottom bar More (with the unread-messages count), Businesses, Friends, Marketplace, Settings (opens the settings menu; the More drawer's footer keeps only Log out); no Messages icon in the phone top bar. Off: the earlier navigation. Public check: `GET /api/flags/navigation-v2`. Decision 2026-11-26 |
| `language_picker` | ✅ on (100%) | Language picker, opened from Settings → Language on every device (no top-bar button since 28 Nov 2026; the landing page keeps its EN ⇄ አማ switch): choose by country or by language, each row with a flag (🇪🇹 ET AM (አማ) አማርኛ); suggestions from the visitor's location (asked once; only the country is kept, on the device) or from their profile and browser language; the Settings row shows the chosen short form (አማ, OM, EN). Only English and Amharic translate the app today; other choices are saved and shown in English. Off: Settings → Language flips English ⇄ Amharic. Public check: `GET /api/flags/language-picker`. Decision 2026-11-26 |

---

## 3. Rollout rules (engineering standard)

1. New features ship with the flag defaulting to **off** and registered in `DEFAULT_FLAGS`.
2. Rollout ladder: internal → 1% → 10% → 50% → 100%. Spend at least one day at each step and watch the error feed (`/admin/devops`) between steps.
3. Every flag has a documented owner. A flag at 100% for two consecutive releases gets its check removed (flag-cleanup PR).
4. Flags are not A/B tests: they gate availability; experiments need assignment + measurement (see `product/A_B_TESTING.md`).
5. Changing a flag's default or adding/removing a flag requires updating §2 of this document in the same PR.

---

## 4. Related documents

- `product/A_B_TESTING.md` — experiment design and statistics
- `backend/lib/featureFlags.ts` — implementation
- `operations/ENVIRONMENT_VARIABLES.md` — `FF_*` overrides
