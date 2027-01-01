/**
 * lib/featureFlags.ts — Runtime feature flag system
 *
 * Priority:
 *   1. Env var  FF_<FLAG_NAME>=true|false   (highest)
 *   2. Redis    ff:<flag_name>               (real-time admin updates)
 *   3. Hardcoded defaults
 *
 * Supports percentage rollouts keyed on userId (deterministic hash).
 *
 * Usage:
 *   import { isEnabled } from './lib/featureFlags';
 *   if (await isEnabled('stripe_payments', userId)) { ... }
 */
import logger from './logger';
import { getRedis } from './redis';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface FlagDefinition {
  enabled: boolean;
  rollout: number;      // 0–100 percentage
  description: string;
}

export interface FlagStatus extends FlagDefinition {
  env_override: boolean | null;
  effective: boolean;
}

type FlagName = keyof typeof DEFAULT_FLAGS;

// ── Hardcoded defaults ────────────────────────────────────────────────────────

const DEFAULT_FLAGS = {
  personalized_feed:     { enabled: false, rollout: 0,   description: 'Ranked feed algorithm instead of chronological' },
  video_posts:           { enabled: false, rollout: 0,   description: 'Allow video uploads in posts' },
  chapa_payments:        { enabled: false, rollout: 0,   description: 'Chapa local payment integration (ETH)' },
  stripe_payments:       { enabled: true,  rollout: 100, description: 'Stripe hosted checkout (automatic payment methods)' },
  promoted_posts:        { enabled: false, rollout: 0,   description: 'Promoted posts / ads system' },
  community_groups:      { enabled: false, rollout: 0,   description: 'Community groups feature' },
  ai_description_gen:    { enabled: true,  rollout: 100, description: 'AI product description generator' },
  ai_chat:               { enabled: true,  rollout: 100, description: 'AI chat assistant' },
  page_guided_tours:     { enabled: false, rollout: 0,   description: 'Open the page guide by itself on a first visit (the Page guide button always works) — F-031' },
  map_clustering:        { enabled: true,  rollout: 100, description: 'Map pin clustering' },
  delivery_tracking:     { enabled: true,  rollout: 100, description: 'Delivery timeline tracking' },
  return_requests:       { enabled: true,  rollout: 100, description: 'Return and refund requests' },
  invoice_generator:     { enabled: true,  rollout: 100, description: 'PDF invoice generation' },
  low_stock_alerts:      { enabled: true,  rollout: 100, description: 'Low stock notifications for sellers' },
  nearby_product_search: { enabled: true,  rollout: 100, description: 'Product/shop search on Nearby map' },
  profile_peek:          { enabled: true,  rollout: 100, description: 'Profile peek modal on map markers' },
  two_factor_auth:       { enabled: true,  rollout: 100, description: 'TOTP two-factor sign-in: people can turn it on in Settings (F-017)' },
  swipe_feed:            { enabled: false, rollout: 0,   description: 'TikTok-style swipe feed' },
  virtual_gifts:         { enabled: false, rollout: 0,   description: 'Virtual gifting on posts' },
  live_streaming:        { enabled: false, rollout: 0,   description: 'Live streaming via Agora/LiveKit' },
  // Kept switchable while the owner checks patents on the stories format (DECISIONS 2026-11-24).
  stories:               { enabled: true,  rollout: 100, description: 'Stories (24-hour posts). Off: lists come back empty, story actions answer 503, the stories bar hides; nothing is deleted' },
  // New business type picker (DECISIONS 2026-11-25). Off brings back the older category grid without a deploy.
  business_type_picker:  { enabled: true,  rollout: 100, description: 'Create/Edit Business picks Category › Subcategory › Type, and Studio\'s template step shows the same groups. Off: the older 9-category grid; saved data is kept' },
  // Business & Commerce audit 2026-11-27 (note/2026-11-27-business-commerce-audit). Each is switchable without a deploy.
  studio_inline_items: { enabled: true, rollout: 100, description: 'Studio Live preview: type the words of list entries on the page (item names, descriptions, prices, plans, questions); only that entry changes. Needs studio_inline_text. Off: list words change in the form only' },
  studio_inline_settings: { enabled: true, rollout: 100, description: 'Studio Live preview: a Settings button in the toolbar of a section with switches, dates or opening hours (Call now and WhatsApp buttons, Show how many are left, the offer\'s Last day, Days and times), and one in each list item\'s toolbar opens its settings (the catalogue product it sells, Sold by, Availability and its date, its switches, a dish\'s labels), with the form\'s own controls; a sheet from the bottom on phones. Each change shows on the page at once and is an Undo step. Off: these change in the form only' },
  studio_settings_beside: { enabled: true, rollout: 100, description: 'Studio Live preview on a computer or tablet: a section\'s or list item\'s Settings panel opens beside the section, on its left over the form column, level with the button, when a whole panel fits there, so the page it changes stays in view. Without room it opens below the button. Phones keep the sheet from the bottom. Off: the panel opens below the button, over the section' },
  account_deletion_erase_shop: { enabled: true, rollout: 100, description: 'Deleting an account also erases its website, products, business page and every photo the person uploaded that nobody else uses; items in past orders are emptied instead (DECISIONS 2026-12-23). Erased data cannot be restored. Off: they stay stored but hidden from everyone but admins. Cancelling the Stripe plan and retrying failed files do not depend on it' },
  website_history: { enabled: true, rollout: 100, description: 'Website history: each Update of a published website keeps the version it replaces (the last 10), and its owner can bring one back in Studio, where it opens as unsaved changes. Off: no new versions are kept and the history cannot be opened; versions already kept stay' },
  studio_show_problems: { enabled: true, rollout: 100, description: 'Studio: when Publish stops, the field it stopped on opens with the focus in it, and "% filled" in the Sections list opens a list of what is left (what stops publishing first, then empty fields), each row opening its field. Off: Publish only shows a message and "% filled" is plain text' },
  studio_form_hidden_default: { enabled: true, rollout: 100, description: 'Studio on a computer or tablet opens with the form hidden: the Sections list and a wider Live preview, with Show form in the preview header. An owner who has pressed Show form or Hide form on this device keeps that choice. Needs studio_preview_editing. Phones are not affected. Off: the form shows unless the owner hid it' },
  studio_page_words: { enabled: true, rollout: 100, description: 'Studio Live preview: the facts shown inside a longer line can be typed over on the page like other words (a car\'s year, mileage, fuel, gearbox and duty; an animal\'s breed, age, sex, weight and vaccinations; a unit\'s type, size, bedrooms and floor; a project\'s details; an event\'s date and seats; a licence number and valid-until date; a plan\'s price; a case study\'s result; the areas served; a farm item\'s minimum order, registration number and lot details). Inside the preview each fact is drawn in its own element; the published site is drawn as before. Words the page does not show (a room\'s check-in times and rules, the quote and school forms\' choice lists, an item\'s choices, prices per choice and lot details, a branch\'s phone, a gallery caption, the gift cards section\'s words before any are on sale) are in the section\'s or the item\'s Settings panel, and the Words menu opens it at them. Off: these change in the form only' },
  studio_item_drag: { enabled: true, rollout: 100, description: 'Studio Live preview: each list item\'s toolbar (products, menu items, plans, questions …) has a grip to drag the item to a new place (on a touch screen after a short press, so a swipe still scrolls), with a drop line, edge scrolling, Esc to cancel and one Undo step per drop, announced to screen readers. The Move earlier / Move later buttons stay. Off: items move with the buttons only' },
  studio_words_menu: { enabled: true, rollout: 100, description: 'Studio Live preview: a Words button in each section\'s toolbar opens a menu of the section\'s words and links (arrow keys, Enter, Esc). Each entry opens the box a click or chip opens: typing over the words, Add for empty words, the contact detail box; words the section does not show on their own open the form, or the Settings panel with studio_page_words on. For keyboard and screen-reader users. Off: these are reached by clicking them or in the form' },
  studio_inline_details: { enabled: true, rollout: 100, description: 'Studio Live preview: a click on a section\'s phone, WhatsApp, email or social link opens a small box with the right keyboard and the form\'s own checks (a wrong value keeps it open with a message; https:// is added to bare links); empty ones and the video link get Add or Change chips on the chosen section. Each save is its own Undo step. Off: these change in the form only' },
  studio_add_missing_words: { enabled: true, rollout: 100, description: 'Studio Live preview: the chosen section shows "Add …" for each of its empty words (a subtitle, button words …); a tap opens the typing box where they will show, empty, and Esc or leaving it empty keeps the field empty with no Undo step. Words a section does not show on its own open the form; with studio_page_words on, the words a section never shows get no "Add …" and are in its Settings panel instead. Off: empty words are filled in on the form only' },
  studio_section_drag: { enabled: true, rollout: 100, description: 'Studio Sections list: each section on the page has a grip to drag it to a new place (mouse, pen or touch), with a drop line, edge scrolling, Esc to cancel and one Undo step per drop. The arrow buttons stay for keyboard and screen readers. Off: sections move with the arrows only' },
  studio_inline_list_items: { enabled: true, rollout: 100, description: 'Studio Live preview: Move earlier, Move later, Copy and Delete (asks first) on each list item on the page (products, menu items, plans, team members, questions …), with Undo. Off: list items are moved, copied and deleted in the form only' },
  studio_inline_photos: { enabled: true, rollout: 100, description: 'Studio Live preview: each photo of the chosen section has Change photo (same checks and upload as the form) and Remove (asks first). Off: photos change in the form only' },
  studio_inline_text: { enabled: true, rollout: 100, description: 'Studio Live preview: click a section\'s words (headings, descriptions, button words) and type over them; each change goes to the same field as the form. Off: words change in the form only' },
  studio_preview_editing: { enabled: true, rollout: 100, description: 'Studio step 3: each section in the Live preview has Edit, Move, Delete (asks first) and Add below, and a toggle hides the form. Off: the preview is view-only as before' },
  commerce_starter_content: { enabled: true, rollout: 100, description: 'Studio starts each Business & Commerce type on its own sections and sample items (F-001). Off: the older shared sample' },
  checkout_coupons:      { enabled: true,  rollout: 100, description: 'Buyers enter a seller\'s coupon code in checkout; the server checks it and lowers the total (F-005). Off: codes are refused with 503 and the field hides' },
  product_variants:      { enabled: true,  rollout: 100, description: 'Owners add size/colour options with their own stock and price; buyers pick one in checkout (F-006). Off: option editor and picker hide; orders with an option are refused' },
  checkout_delivery:     { enabled: true,  rollout: 100, description: 'Owners set pickup and delivery zones with fees; buyers choose in checkout and the fee is in the total (F-004). Off: no choice shown; orders ignore delivery' },
  multi_item_checkout:   { enabled: true,  rollout: 100, description: 'The cart checks out all items from one shop as one order with line items (F-003). Off: the cart goes back to one Buy per item' },
  // Health & Medical audit 2026-11-28 (note/2026-11-28-health-medical-audit).
  health_starter_content: { enabled: true, rollout: 100, description: 'Studio starts each Health & Medical type on its own sections and sample services, with no medical claims (H-001). Off: the older shared sample' },
  health_service_reviews: { enabled: true, rollout: 100, description: 'Reviews of Health & Medical businesses describe the service only: outcome wording is refused and hidden (owner decision 2026-11-28, Directive 1134/2026). Off: reviews as for other businesses' },
  appointment_booking:   { enabled: true,  rollout: 100, description: 'Owners list bookable services and hours; visitors book a free time slot as guests (H-005). Off: the booking button sends a message as before; existing bookings are kept' },
  beauty_starter_content: { enabled: true, rollout: 100, description: 'Studio starts each Beauty & Personal Care type on its own menu and sections, with no skin, weight or result claims (Beauty F-001, F-002). Off: the older shared sample' },
  appointment_staff: { enabled: true, rollout: 100, description: 'Owners list staff with their services and days; visitors choose a stylist or anyone available, each with their own free times (Beauty F-003). Off: one shared calendar' },
  appointment_deposits: { enabled: true, rollout: 100, description: 'A service can ask for a deposit paid directly to the business; unpaid deposits release the time after a short hold. Bookings without a deposit are paid at the visit (Beauty F-004). Off: the full price is due as before' },
  gift_cards: { enabled: true, rollout: 100, description: 'Owners sell gift cards and packages of visits; a code is issued when the owner confirms payment and redeemed at the visit (Beauty F-005). Off: hidden' },
  food_starter_content: { enabled: true, rollout: 100, description: 'Studio starts each Food & Beverage type on its own menu or products, with dish labels, no shisha and no alcohol promotion (Food F-001, F-003, F-008). Off: the older shared sample' },
  menu_ordering: { enabled: true, rollout: 100, description: 'Visitors add several dishes from a site menu to one order at the menu prices, with pickup or delivery (Food F-002). Off: one-dish requests the owner prices' },
  order_times: { enabled: true, rollout: 100, description: 'Menu orders ask when to collect or deliver, from the site\'s opening hours after the preparation time; nothing is ordered while closed (Food F-004). Off: no time asked' },
  catering_requests: { enabled: true, rollout: 100, description: 'The Catering request section sends a request with the event date and number of guests, priced by the owner (Food F-006). Off: the section shows nothing' },
  publish_acknowledgements: { enabled: true, rollout: 100, description: 'Publishing a site needs the owner to confirm each legal or sensitive topic it touches, after reading its guide page (29 Nov 2026). Off: sites publish without it' },
  // Hospitality & Tourism audit 2026-12-04 (note/2026-12-04-hospitality-tourism-audit).
  hospitality_starter_content: { enabled: true, rollout: 100, description: 'Studio starts each Hospitality & Tourism type on its own sections: rooms, tours, rentals or a date request, with no invented numbers or star grades (Hospitality F-001). Off: the older shared sample' },
  tour_departures: { enabled: true, rollout: 100, description: 'Tour operators list tours of 1 to 60 days with a price per person and fixed departure dates with seats; travellers book seats, held 48 hours (Hospitality F-002). Off: the Tours section and booking hide; existing bookings are kept' },
  fixed_start_times: { enabled: true, rollout: 100, description: 'A day tour or activity can start only at the owner\'s fixed times, e.g. 09:00 and 14:00 (Hospitality F-003). Off: a start every step as before' },
  date_requests: { enabled: true, rollout: 100, description: 'The "Check a date" section sends a venue or event request with the date, guests and event type, priced by the owner (Hospitality F-004). Off: the section shows nothing' },
  rentals_by_day: { enabled: true, rollout: 100, description: 'Car rentals list vehicles with a price per day; visitors choose pick-up and return dates with no double-booking (Hospitality F-005). Off: vehicles cannot be added or booked' },
  professional_starter_content: { enabled: true, rollout: 100, description: 'Studio starts each Professional Services type on its own sections: services and fees, licences, consultation or quote request, past work; calm wording for funeral services (Professional F-001). Off: the older shared sample' },
  site_pages: { enabled: true, rollout: 100, description: 'With Pro a website can have several pages: Home and up to six named ones, each with its own address (DECISIONS 2026-12-30). Off: Studio offers no pages; websites that have them keep them' },
  section_copies: { enabled: true, rollout: 100, description: 'With Premium the owner can use 23 section types up to five times each, such as two photo sections (DECISIONS 2026-12-30). Off: Studio offers no more copies; the ones on a page stay' },
  section_layouts: { enabled: true, rollout: 100, description: 'The owner picks a layout for the cards of a website section: grid or list on every level, slides with Premium (DECISIONS 2026-12-25). Off: Studio hides the choice and every section shows as designed; the choices stay saved' },
  section_backgrounds: { enabled: true, rollout: 100, description: 'The owner picks a background for each website section: seven named colours on every level, a photo with Premium (DECISIONS 2026-12-25). Off: Studio hides the choice and every section shows as designed; the choices stay saved' },
  memberships: { enabled: true, rollout: 100, description: 'The Memberships section (Pro): signed-in customers order a plan and pay the business directly; the period starts when the seller confirms (DECISIONS 2026-12-24). Off: no new orders for a plan; paid periods and their reminders go on' },
  loyalty_card: { enabled: true, rollout: 100, description: 'The Loyalty card section (Pro): signed-in customers collect a stamp for each paid order and the owner gives the reward (DECISIONS 2026-12-24). Off: nobody can take a new card; cards already taken still count and rewards can still be given' },
  waiting_list: { enabled: true, rollout: 100, description: 'The Waiting list section (Pro): visitors ask to be told once when an item is back or a place is free, and the owner tells them with one button (DECISIONS 2026-12-24). Off: nobody can join and no messages are sent; owners still see their list' },
  latest_news: { enabled: true, rollout: 100, description: 'The Latest news section shows the owner\'s 3 newest feed posts on their public website, also to visitors without an account, once the owner adds it (DECISIONS 2026-12-24). Off: the section shows nothing' },
  quote_requests: { enabled: true, rollout: 100, description: 'Visitors, signed in or not, request a quote with what they need, a budget range and a deadline; the owner prices it in Orders (Professional F-002). Off: the older message form for signed-in visitors' },
  job_applications: { enabled: true, rollout: 100, description: 'Job cards have Apply: name, contact, a short note and an optional link, no CV upload (Professional F-005). Off: "Contact us to apply"' },
  meeting_modes: { enabled: true, rollout: 100, description: 'A bookable service may offer in person, phone or video; the client chooses when booking (Professional F-003). Off: not asked' },
  // Education audit 2026-12-09 (note/2026-12-09-education-audit).
  education_starter_content: { enabled: true, rollout: 100, description: 'Studio starts each Education type on its own sections: programs and fees, classes or intakes, teachers, trial lessons, apply for a place; no invented numbers or pass promises (Education F-001). Off: the older shared sample' },
  class_enrolment: { enabled: true, rollout: 100, description: 'Schools list classes with a start date, size and price; visitors enrol with the learner\'s name (a parent for children), seats are counted and a full class takes a waiting list. Schedule rows open an enrolment form instead of a shop request (Education F-002, F-003). Off: classes hide; schedule rows use the older request' },
  school_applications: { enabled: true, rollout: 100, description: 'The Apply for a place section: a parent applies for a child (first name, date of birth, program, start term) with their consent; no price (Education F-004). Off: the section shows nothing' },
  learner_details: { enabled: true, rollout: 100, description: 'Lesson bookings at Education businesses ask who the lesson is for: me, or my child (first name, age) with the parent\'s consent (Education F-005). Off: not asked' },
  weekly_lessons: { enabled: true, rollout: 100, description: 'A service can let visitors book the same weekly time for 2 to 12 weeks in one go; every week must be free and within the 90 days bookings open (Education decision 4, review 2026-12-09). Off: one time only' },
  // Transport & Logistics audit 2026-12-09 (note/2026-12-09-transport-logistics-audit, decisions 10 Dec 2026).
  transport_starter_content: { enabled: true, rollout: 100, description: 'Studio starts each Transport type on its own sections: rides, deliveries, cars, washes or tyres with what each price is for; booking, quote or rental; no invented numbers (Transport F-001). Off: the older shared sample' },
  transport_details: { enabled: true, rollout: 100, description: 'Ride bookings ask pick-up, drop-off, passengers, bags and flight; car-service bookings the vehicle and plate; courier and moving quotes from, to, weight or home size and floors (Transport F-002, F-003, F-006). Off: not asked' },
  parcel_tracking: { enabled: true, rollout: 100, description: 'Owners give a delivery a reference number and move it through booked, picked up, on the way, delivered; anyone with the number sees the status on /track (Transport F-003). Off: tracking pages and the owner list are closed' },
  rental_options: { enabled: true, rollout: 100, description: 'A rental vehicle can offer a driver for a price per day, a deposit and a licence rule; the renter chooses and confirms a valid licence, no licence number stored (Transport F-004). Off: not shown or asked' },
  vehicle_enquiries: { enabled: true, rollout: 100, description: 'The Vehicles for sale section: year, mileage, fuel, gearbox and duty; Ask about this car or Book a viewing are stored as enquiries in Orders, not shop orders (Transport F-005). Off: the section shows the cars without the enquiry form' },
  // Construction & Trade audit 2026-12-10 (note/2026-12-10-construction-trade-audit, decisions 10 Dec 2026).
  construction_starter_content: { enabled: true, rollout: 100, description: 'Studio starts each Construction & Trade type on its own sections: services with what each price is for, quote or visit, projects, licence and areas served; no invented numbers (Construction F-001). Off: the older shared sample' },
  job_details: { enabled: true, rollout: 100, description: 'Home-service bookings ask the area, a landmark and what needs doing (rooms for cleaning); project quotes the site, m², floors, drawings and permit and a site visit day, with budgets in millions; solar quotes what to power, the bill and the roof; guard quotes the site, guards and shifts (Construction F-002, F-006, F-007, F-009). Off: not asked' },
  equipment_hire: { enabled: true, rollout: 100, description: 'Machines hired by the day: with or without an operator, a minimum hire, delivery to the site and a deposit (Construction F-008). Off: machines cannot be added or hired' },
  unit_enquiries: { enabled: true, rollout: 100, description: 'The Properties section: unit type, m², bedrooms, ready date, payment plan and title status; Ask about this unit or Book a site visit are stored as enquiries in Orders, never shop orders (Construction F-005). Off: the section shows the units without the enquiry form' },
  agriculture_starter_content: { enabled: true, rollout: 100, description: 'Studio starts each Agriculture & Farming type on its own sections: products with a unit, a season or next batch, sample or bulk requests, licence and certificate lines; no invented numbers (Agriculture F-001). Off: the older shared sample' },
  farm_units: { enabled: true, rollout: 100, description: 'Website items can be sold by a unit (kg, quintal, tray, litre, head…) with decimals for weight and volume, a minimum order, availability (now, pre-order from a date, sold out), a pick-up or delivery day, a registration number and "Ask before buying" (an enquiry instead of Buy); the server applies them (Agriculture F-002 to F-004, F-009). Off: whole quantities as before' },
  repeat_orders: { enabled: true, rollout: 100, description: 'Items the owner marks repeatable can be requested every day or every week from a first day for up to 12 weeks; the owner prices one delivery and the total counts them all (Agriculture F-005). Off: one-time requests only' },
  export_lots: { enabled: true, rollout: 100, description: 'Export lots show origin, process, grade, altitude, harvest, bags and score with Request a sample and Ask for an offer; export quotes ask the lot, quantity and unit, destination and Incoterm (Agriculture F-006). Off: lots are ordinary items and quotes are generic' },
  animal_enquiries: { enabled: true, rollout: 100, description: 'The Animals for sale section: breed, age, sex, weight and vaccinations; Ask about this animal and Book a viewing are stored as enquiries with no price (Agriculture F-008). Off: the animals are shown without the enquiry form' },
  farm_details: { enabled: true, rollout: 100, description: 'Farm vet visits ask which animals, how many, what is wrong and where the farm is; soil tests and adviser visits the crop and field size; ploughing and irrigation quotes the hectares, crop and place (Agriculture F-007, F-010, F-011). Off: not asked' },
  item_choices: { enabled: true, rollout: 100, description: 'Website items can list up to two choices (for example Size: S, M, L and Colour: Black, Navy); the buyer picks one of each in the order dialog and the server checks it against the item and adds it to the order title (reference-sites review, Dec 2026). Off: no choices are shown or accepted' },
  appointment_reminders: { enabled: true,  rollout: 100, description: 'Email (and Telegram when linked) reminder about 24 hours before a confirmed appointment (H-006). Off: no reminders are sent' },
  map_location_notices:  { enabled: true,  rollout: 100, description: 'One message in the app to the owner of each business customers can see that has no place on the map (DECISIONS 2027-01-01). Off: no such messages are sent' },
  // Navigation redesign (DECISIONS 2026-11-26). Off restores the earlier sidebar, bottom bar and Home pill.
  navigation_v2:         { enabled: true,  rollout: 100, description: 'Social | Business tabs at the top of the feed; sidebar top Home, Profile, Messages (Friends, Businesses, Marketplace under Discover); phone bottom bar More, Businesses, Friends, Marketplace, Settings. Off: the earlier navigation' },
  my_business:           { enabled: true,  rollout: 100, description: 'My business: one menu entry (Start a business without one) that opens the owner page /business, with the number of orders waiting on it, and Analytics in Settings for owners only. Off: the entry hides and Analytics shows to everyone; the page itself still opens' },
  quick_actions:         { enabled: true,  rollout: 100, description: 'Quick actions: signed-in people get a round + button above the AI Assistant with a short menu (owners: Orders, Add a product, Create a post, Edit website, Analytics; others: Create a post, Add a story, New message, Start a business) and the Page guide inside it. Off: the Page guide button comes back in its place' },
  // Language picker in the top bar (DECISIONS 2026-11-26). Off hides it; English ⇄ Amharic stays in Settings.
  language_picker:       { enabled: true,  rollout: 100, description: 'Top-bar language picker: by country or by language, with flags, suggestions from location (with consent) or profile/browser. Only English and Amharic translate the app today. Off: hidden; the English ⇄ Amharic switch stays in Settings' },
  // Phone sign-up (DECISIONS 2027-01-01). Off also stops sign-in that way: an account with no email then cannot be opened.
  phone_signup_telegram: { enabled: false, rollout: 0,   description: 'Sign up and sign in with a phone number shared by Telegram. Needs TELEGRAM_LOGIN_CLIENT_ID and TELEGRAM_LOGIN_CLIENT_SECRET. Off: hidden, and accounts made with Telegram cannot sign in unless they added an email' },
  phone_signup_whatsapp: { enabled: false, rollout: 0,   description: 'Sign up and sign in by sending a WhatsApp message and tapping a matching number. Needs the WHATSAPP_* settings. Off: hidden, and accounts made with WhatsApp cannot sign in unless they added an email' },
  // Business webhooks and API keys (DECISIONS 2026-12-09 App batch, decision 6; NB-003, NB-034).
  // Nothing sends webhooks or accepts keys yet, so creating them is off until they are built.
  business_integrations: { enabled: false, rollout: 0,   description: 'Business webhooks and API keys: create and update endpoints. Off: they answer 503 FEATURE_DISABLED; existing rows are kept and can still be listed and revoked' },
} as const satisfies Record<string, FlagDefinition>;

// ── In-process flag cache ─────────────────────────────────────────────────────
// Flag definitions change very rarely (only via setFlag() or a redeploy).
// Cache them in-process for 60s to avoid a Redis GET on every isEnabled() call.
// setFlag() busts this cache so real-time admin updates still propagate quickly.

const FLAG_LOCAL_TTL = 60_000; // ms
const localFlagCache = new Map<string, { flag: FlagDefinition; expiresAt: number }>();

function localFlagGet(flagName: string): FlagDefinition | undefined {
  const entry = localFlagCache.get(flagName);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) { localFlagCache.delete(flagName); return undefined; }
  return entry.flag;
}

function localFlagSet(flagName: string, flag: FlagDefinition): void {
  localFlagCache.set(flagName, { flag, expiresAt: Date.now() + FLAG_LOCAL_TTL });
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function simpleHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function evaluateFlag(flag: FlagDefinition, userId: string | null): boolean {
  if (!flag.enabled) return false;
  if (flag.rollout >= 100) return true;
  if (flag.rollout <= 0) return false;
  if (!userId) return false;
  return (simpleHash(userId) % 100) < flag.rollout;
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Check if a feature flag is enabled for the given user.
 * userId is used for percentage rollouts — pass null for anonymous checks.
 *
 * Priority:
 *   1. Env var  FF_<FLAG_NAME>=true|false   (zero Redis commands)
 *   2. In-process cache (60s TTL)           (zero Redis commands on cache hit)
 *   3. Redis    ff:<flag_name>              (real-time admin updates)
 *   4. Hardcoded defaults
 */
export async function isEnabled(flagName: string, userId: string | null = null): Promise<boolean> {
  // 1. Env var override (highest priority, zero Redis)
  const envKey = `FF_${flagName.toUpperCase()}`;
  if (process.env[envKey] !== undefined) {
    return process.env[envKey] === 'true' || process.env[envKey] === '1';
  }

  // 2. In-process cache (avoids a Redis round-trip on every call)
  const localFlag = localFlagGet(flagName);
  if (localFlag !== undefined) {
    return evaluateFlag(localFlag, userId);
  }

  // 3. Redis override (real-time; only reached on cache miss ~once per 60s)
  const redis = getRedis();
  if (!redis.isNoOp) {
    try {
      const cached = await (redis as import('ioredis').default).get(`ff:${flagName}`);
      if (cached !== null) {
        const flag = JSON.parse(cached) as FlagDefinition;
        localFlagSet(flagName, flag);
        return evaluateFlag(flag, userId);
      }
    } catch (err) {
      logger.warn({ err: (err as Error).message }, 'Feature flag Redis read failed');
    }
  }

  // 4. Hardcoded defaults
  const flag = (DEFAULT_FLAGS as Record<string, FlagDefinition>)[flagName];
  if (!flag) {
    logger.warn({ flagName }, 'Unknown feature flag — defaulting to false');
    return false;
  }
  // Cache the hardcoded default too so repeated calls don't fall through every time
  localFlagSet(flagName, flag);
  return evaluateFlag(flag, userId);
}

/** Returns all flags with their effective values — used by admin panel. */
export async function getAllFlags(): Promise<Record<string, FlagStatus>> {
  const result: Record<string, FlagStatus> = {};
  for (const [name, defaults] of Object.entries(DEFAULT_FLAGS)) {
    const envKey = `FF_${name.toUpperCase()}`;
    const envOverride = process.env[envKey];
    result[name] = {
      ...defaults,
      env_override: envOverride !== undefined ? envOverride === 'true' : null,
      effective: envOverride !== undefined ? envOverride === 'true' : defaults.enabled,
    };
  }
  return result;
}

/** Update a flag in Redis for real-time changes without a redeploy. */
export async function setFlag(
  flagName: string,
  enabled: boolean,
  rollout: number | null = null,
): Promise<boolean> {
  const redis = getRedis();
  if (redis.isNoOp) {
    logger.warn('Cannot set flag — Redis not configured');
    return false;
  }
  const current = (DEFAULT_FLAGS as Record<string, FlagDefinition>)[flagName] ?? {};
  const updated: FlagDefinition = {
    ...(current as FlagDefinition),
    enabled,
    rollout: rollout ?? (current as FlagDefinition).rollout ?? 0,
    description: (current as FlagDefinition).description ?? '',
  };
  await (redis as import('ioredis').default).setex(`ff:${flagName}`, 3600, JSON.stringify(updated));
  // Bust the in-process cache so the new value takes effect immediately on this pod
  localFlagCache.delete(flagName);
  logger.info({ flagName, enabled, rollout }, 'Feature flag updated');
  return true;
}

module.exports = { isEnabled, getAllFlags, setFlag };
