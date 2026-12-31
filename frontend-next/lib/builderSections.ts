import { withCopies } from './sectionCopies';
import { UNITS } from "./agriculture";
/**
 * builderSections.ts
 * The Showroom Studio section catalogue: what each section is called, which
 * plan it needs, and the fields its form shows. Owners are everyday social
 * media users, so fields are things they already do: write, add a photo,
 * paste a link, switch something on. No colour codes, icon codes or embeds.
 *
 * Field and section keys are stored in published sites: rename labels freely,
 * never keys. A field the form no longer shows becomes "hidden" so saved
 * values are kept (see serializeShowroomSections).
 */
// Relative, not "@/": the backend parity test loads this file too.
import { DISH_TAGS } from "./dishTags";
import { GOOD_TO_KNOW_KINDS } from "./goodToKnow";

export interface RepeaterItemField {
  key: string;
  label: string;
  /** "product": pick one of the owner's catalogue products; Buy Now then sells it. "image": Add photo. "tags": tick labels from `options`. */
  /** "choicePrices": a price box for each value of the item's first choice list (price per size). */
  /** "file": a PDF or a photo to open or save. */
  type: "text" | "textarea" | "product" | "image" | "file" | "tags" | "select" | "toggle" | "date" | "choicePrices";
  options?: readonly string[];
  placeholder?: string;
  /**
   * Fields shown in a fold-out under each item (Agriculture audit F-002 to F-006, F-009):
   * "sell" = More selling options (unit, minimum, season, repeat, ask first, registration);
   * "lot" = Export lot details;
   * "choices" = Sizes, colours or other choices the buyer picks.
   */
  group?: "sell" | "lot" | "choices";
}

export interface BuilderField {
  key: string;
  label: string;
  /**
   * "image": Add photo (uploaded); "toggle": on/off switch; "hidden": kept but not shown (set elsewhere, e.g. Style);
   * "date": a day picker; "hours": the weekly opening-hours picker.
   */
  type: "text" | "textarea" | "color" | "repeater" | "image" | "toggle" | "hidden" | "date" | "hours";
  placeholder?: string;
  /** One line under the field explaining it in plain words. */
  hint?: string;
  itemFields?: RepeaterItemField[];
}

export interface SectionType {
  key: string;
  label: string;
  icon: string; // lucide icon name
  /** The level that includes this type. Keep in step with backend/lib/builderSectionRequirements.js (a test compares them). */
  tier: "freemium" | "premium" | "pro";
  /** One plain sentence: what this section does on the website. */
  purpose?: string;
  tierLabel?: string;     // e.g. "Premium feature" — shown in locked state
  tierFeatures?: string[]; // bullet points shown in upgrade prompt
  fields: BuilderField[];
}

const TITLE = (placeholder: string): BuilderField => ({ key: "", label: "Section heading", type: "text", placeholder });

export const SECTION_TYPES: SectionType[] = [
  {
    key: "hero", label: "Top of your page", icon: "Sparkles", tier: "freemium",
    purpose: "The first thing visitors see: your name, one line about you, and a button.",
    fields: [
      { key: "title",    label: "Business name",          type: "text", placeholder: "Your Business Name" },
      { key: "subtitle", label: "One line about you",     type: "text", placeholder: "Fresh bread every morning" },
      { key: "cta",      label: "Button words",           type: "text", placeholder: "Contact Us", hint: "The button takes visitors to what you sell." },
      { key: "heroImage", label: "Background photo", type: "image", hint: "A wide photo of your shop, work or products. Text stays readable on top of it." },
      { key: "heroBg",   label: "Colour 1", type: "hidden" },
      { key: "heroBg2",  label: "Colour 2", type: "hidden" },
      { key: "siteFont", label: "Lettering", type: "hidden" },
      { key: "whatsappButton", label: "WhatsApp button", type: "hidden" },
      // Transport & Logistics audit F-007: taxis, roadside help and movers are called, not browsed.
      { key: "heroCall", label: "Add a Call now button", type: "toggle", hint: "Calls the phone in your Contact section (or on your business profile)." },
      { key: "heroWhatsApp", label: "Add a WhatsApp button", type: "toggle", hint: "Opens a chat with the WhatsApp number in your Contact section." },
    ],
  },
  {
    key: "about", label: "About us", icon: "Info", tier: "freemium",
    purpose: "Your story, in your own words, with a photo.",
    fields: [
      { ...TITLE("About Us"), key: "aboutTitle" },
      { key: "aboutDesc",  label: "Your story", type: "textarea", placeholder: "How you started, what you care about…" },
      { key: "aboutImage", label: "Photo",      type: "image" },
    ],
  },
  {
    key: "items", label: "Things you sell", icon: "ShoppingBag", tier: "freemium",
    purpose: "Cards for your products. Link a card to a product so visitors can buy it.",
    fields: [
      { ...TITLE("Our Products"), key: "itemsTitle" },
      {
        key: "items", label: "Items", type: "repeater",
        itemFields: [
          { key: "name",  label: "Name",        type: "text", placeholder: "Product name" },
          { key: "desc",  label: "Short description", type: "text", placeholder: "Brief description" },
          { key: "price", label: "Price",       type: "text", placeholder: "250 ETB" },
          // Reference-sites review (Dec 2026): every reference shop shows a photo of each product.
          { key: "photo", label: "Photo (optional)", type: "image" },
          // Reference-sites review (Dec 2026): sizes and colours the buyer picks.
          { key: "optionsLabel", label: "Choice name (optional)", type: "text", placeholder: "Size", group: "choices" },
          { key: "options", label: "Choices, separated by commas", type: "text", placeholder: "S, M, L, XL", group: "choices" },
          // Owner decision 11 Dec 2026: a price for each size (4 L and 20 L paint, 250 g and 1 kg honey).
          { key: "optionPrices", label: "Price for each choice (optional)", type: "choicePrices", group: "choices" },
          { key: "options2Label", label: "Second choice name (optional)", type: "text", placeholder: "Colour", group: "choices" },
          { key: "options2", label: "Second choices, separated by commas", type: "text", placeholder: "Black, Navy, White", group: "choices" },
          // Construction & Trade audit F-010: tiles and flooring sold by the box.
          { key: "boxCoverage", label: "m² per box (tiles and flooring, optional)", type: "text", placeholder: "1.44" },
          { key: "product_id", label: "Sell as product (optional)", type: "product" },
          // Agriculture & Farming audit F-002 to F-005, F-009: selling by weight, season and repeat.
          { key: "unit", label: "Sold by", type: "select", options: ["", ...UNITS], group: "sell" },
          { key: "minOrder", label: "Minimum order (optional)", type: "text", placeholder: "50", group: "sell" },
          { key: "availability", label: "Availability", type: "select", options: ["now", "preorder", "soldout"], group: "sell" },
          { key: "availableFrom", label: "Available from (pre-orders)", type: "date", group: "sell" },
          { key: "repeatable", label: "Can be ordered every day or week", type: "toggle", group: "sell" },
          { key: "askFirst", label: "Ask before buying (no Buy button)", type: "toggle", group: "sell" },
          { key: "registrationNo", label: "Registration no. (pesticides, seed, vet medicines)", type: "text", placeholder: "Registration number", group: "sell" },
          // Agriculture & Farming audit F-006: export lots take a sample or an offer, not Buy.
          { key: "exportLot", label: "This is an export lot (sample or offer instead of Buy)", type: "toggle", group: "lot" },
          { key: "origin", label: "Origin", type: "text", placeholder: "Gedeb, Yirgacheffe", group: "lot" },
          { key: "process", label: "Process", type: "text", placeholder: "Washed / Natural / Honey", group: "lot" },
          { key: "grade", label: "Grade", type: "text", placeholder: "Grade 1", group: "lot" },
          { key: "altitude", label: "Altitude", type: "text", placeholder: "1,950–2,200 m", group: "lot" },
          { key: "harvest", label: "Harvest", type: "text", placeholder: "2025/26", group: "lot" },
          { key: "bags", label: "Bags available", type: "text", placeholder: "120 (60 kg)", group: "lot" },
          { key: "score", label: "Cup score (optional)", type: "text", placeholder: "87.5", group: "lot" },
        ],
      },
    ],
  },
  {
    key: "gallery", label: "Photos", icon: "Images", tier: "freemium",
    purpose: "A grid of your best photos.",
    fields: [
      { ...TITLE("Gallery"), key: "galleryTitle" },
      {
        key: "galleryImages", label: "Photos", type: "repeater",
        hint: "Only post photos of clients with their permission, and take them down if they ask.",
        itemFields: [
          { key: "url",     label: "Photo",   type: "image" },
          { key: "caption", label: "Caption (optional)", type: "text", placeholder: "Our shop on a busy morning" },
        ],
      },
    ],
  },
  {
    key: "services", label: "Services", icon: "Briefcase", tier: "freemium",
    purpose: "What you do for customers, with prices. Visitors can order or ask for a price.",
    fields: [
      { ...TITLE("Our Services"), key: "servTitle" },
      {
        key: "services", label: "Services", type: "repeater",
        itemFields: [
          { key: "name", label: "Service name", type: "text",     placeholder: "Haircut" },
          { key: "desc", label: "What's included", type: "textarea", placeholder: "Wash, cut and style" },
          { key: "price", label: "Price (optional)", type: "text", placeholder: "From 500 ETB" },
          { key: "photo", label: "Photo (optional)", type: "image" },
          { key: "product_id", label: "Sell as product (optional)", type: "product" },
        ],
      },
    ],
  },
  {
    key: "contact", label: "Contact", icon: "Mail", tier: "freemium",
    purpose: "How to reach you. Visitors tap to call, message or email.",
    fields: [
      { key: "location", label: "Address or landmark", type: "text", placeholder: "Bole, near Medhanialem church" },
      { key: "phone",    label: "Phone",          type: "text", placeholder: "+251 91 234 5678" },
      { key: "email",    label: "Email",          type: "text", placeholder: "hello@example.com" },
      { key: "hours",    label: "Opening hours",  type: "text", placeholder: "Mon–Sat 8:00–18:00" },
      { key: "whatsapp", label: "WhatsApp number", type: "text", placeholder: "+251 91 234 5678" },
      // Construction & Trade audit F-006: where a trade travels to.
      { key: "areas",    label: "Areas we serve (optional)", type: "text", placeholder: "Bole, CMC, Ayat and Summit" },
    ],
  },
  {
    key: "social", label: "Social links", icon: "Share2", tier: "freemium",
    purpose: "Buttons to your social pages. Paste the link from the app's Share button.",
    fields: [
      { key: "facebook",  label: "Facebook page link",  type: "text", placeholder: "https://facebook.com/yourpage" },
      { key: "instagram", label: "Instagram link",      type: "text", placeholder: "https://instagram.com/yourname" },
      { key: "telegram",  label: "Telegram link",       type: "text", placeholder: "https://t.me/yourchannel" },
      { key: "youtube",   label: "YouTube link",        type: "text", placeholder: "https://youtube.com/@yourchannel" },
      { key: "tiktok",    label: "TikTok link",         type: "text", placeholder: "https://tiktok.com/@yourname" },
      { key: "twitter",   label: "X (Twitter) link",    type: "text", placeholder: "https://x.com/yourname" },
      { key: "linkedin",  label: "LinkedIn link",       type: "text", placeholder: "https://linkedin.com/in/yourname" },
    ],
  },
  {
    key: "pricing", label: "Price list", icon: "Tag", tier: "freemium",
    purpose: "Packages side by side with what each includes.",
    fields: [
      { ...TITLE("Pricing"), key: "pricingTitle" },
      {
        key: "plans", label: "Packages", type: "repeater",
        itemFields: [
          { key: "name",     label: "Package name", type: "text", placeholder: "Basic" },
          { key: "price",    label: "Price",        type: "text", placeholder: "500 ETB" },
          { key: "period",   label: "Per (optional)", type: "text", placeholder: "/month" },
          { key: "features", label: "What's included (separate with commas)", type: "text", placeholder: "Delivery, Gift wrap" },
          { key: "product_id", label: "Sell as product (optional)", type: "product" },
        ],
      },
    ],
  },
  {
    key: "team", label: "Our team", icon: "Users", tier: "freemium",
    purpose: "The people behind your business, with photos.",
    fields: [
      { ...TITLE("Our Team"), key: "teamTitle" },
      {
        key: "members", label: "People", type: "repeater",
        itemFields: [
          { key: "name",  label: "Name",  type: "text", placeholder: "Abebe K." },
          { key: "role",  label: "Job",   type: "text", placeholder: "Head chef" },
          { key: "image", label: "Photo", type: "image" },
          { key: "bio",   label: "A few words (optional)", type: "textarea", placeholder: "10 years of experience" },
        ],
      },
    ],
  },
  {
    key: "faq", label: "Questions & answers", icon: "HelpCircle", tier: "freemium",
    purpose: "Answers to what customers often ask. Visitors tap a question to open it.",
    fields: [
      { ...TITLE("Frequently Asked Questions"), key: "faqTitle" },
      {
        key: "faqs", label: "Questions", type: "repeater",
        itemFields: [
          { key: "question", label: "Question", type: "text",     placeholder: "Do you deliver?" },
          { key: "answer",   label: "Answer",   type: "textarea", placeholder: "Yes, across Addis Ababa." },
        ],
      },
    ],
  },
  {
    key: "features", label: "Why choose us", icon: "Zap", tier: "freemium",
    purpose: "Three or four reasons people pick you.",
    fields: [
      { ...TITLE("Why Choose Us"), key: "featTitle" },
      {
        key: "features", label: "Reasons", type: "repeater",
        itemFields: [
          { key: "name", label: "Reason",       type: "text", placeholder: "Fast delivery" },
          { key: "desc", label: "A few words",  type: "text", placeholder: "Same day in Addis" },
        ],
      },
    ],
  },
  {
    key: "stats", label: "Our numbers", icon: "BarChart2", tier: "freemium",
    purpose: "Big numbers that build trust, like customers served.",
    fields: [
      { ...TITLE("By the Numbers"), key: "statsTitle" },
      {
        key: "stats", label: "Numbers", type: "repeater",
        itemFields: [
          { key: "number", label: "Number",       type: "text", placeholder: "5,000+" },
          { key: "label",  label: "What it counts", type: "text", placeholder: "Happy customers" },
        ],
      },
    ],
  },
  {
    key: "portfolio", label: "Our work", icon: "FolderOpen", tier: "premium",
    purpose: "Photos of jobs you finished.",
    tierLabel: "Premium feature",
    tierFeatures: ["Showcase projects", "Client logos", "Project details"],
    fields: [
      { ...TITLE("Our Work"), key: "portTitle" },
      {
        key: "portfolio", label: "Projects", type: "repeater",
        // Construction & Trade audit F-003: project facts, with privacy for clients' homes.
        hint: "Show the area, not the exact address, and ask the client before you name them or show their home.",
        itemFields: [
          { key: "title",  label: "Project name", type: "text",     placeholder: "Kitchen renovation" },
          { key: "desc",   label: "What you did", type: "textarea", placeholder: "New cabinets and tiles" },
          { key: "image",  label: "Photo",        type: "image" },
          { key: "client", label: "For (optional)", type: "text",   placeholder: "Client name" },
          { key: "kind",     label: "Type of project (optional)", type: "text", placeholder: "Residential G+2" },
          { key: "location", label: "Area (optional)",            type: "text", placeholder: "Ayat (area only)" },
          { key: "size",     label: "Size (optional)",            type: "text", placeholder: "320 m²" },
          { key: "year",     label: "Year (optional)",            type: "text", placeholder: "2025" },
          { key: "value",    label: "Contract value (optional)",  type: "text", placeholder: "Only with the client's permission" },
          { key: "status",   label: "Status (optional)",          type: "text", placeholder: "Finished / In progress" },
        ],
      },
    ],
  },
  {
    key: "before_after", label: "Before & after", icon: "ArrowLeftRight", tier: "premium",
    purpose: "Show the change you made. Side-by-side photos that speak for themselves.",
    tierLabel: "Premium feature",
    tierFeatures: ["Side-by-side transformation photos", "Great for salons, clinics, construction"],
    fields: [
      { key: "baTitle", label: "Section heading", type: "text", placeholder: "Before & After" },
      {
        key: "baPairs", label: "Pairs", type: "repeater",
        hint: "Only post photos of clients with their permission, and take them down if they ask.",
        itemFields: [
          { key: "label",  label: "Label (optional)", type: "text",  placeholder: "Kitchen renovation" },
          { key: "before", label: "Before photo",     type: "image" },
          { key: "after",  label: "After photo",      type: "image" },
        ],
      },
    ],
  },
  {
    key: "job_openings", label: "We're hiring", icon: "UserPlus", tier: "premium",
    purpose: "Open positions at your business. Visitors see the role and tap to apply.",
    tierLabel: "Premium feature",
    tierFeatures: ["Post open positions", "Applicants contact you directly"],
    fields: [
      { key: "jobsTitle", label: "Section heading", type: "text", placeholder: "We're Hiring" },
      {
        key: "jobs", label: "Positions", type: "repeater",
        itemFields: [
          { key: "title",      label: "Job title",                    type: "text",     placeholder: "Barista" },
          { key: "type",       label: "Type",                         type: "text",     placeholder: "Full-time / Part-time" },
          { key: "desc",       label: "What the job involves",        type: "textarea", placeholder: "What the job involves" },
          { key: "salary",     label: "Salary (optional)",            type: "text",     placeholder: "Salary range or negotiable" },
          { key: "product_id", label: "Collect application fee (optional)", type: "product" },
        ],
      },
    ],
  },
  {
    key: "newsletter", label: "Email sign-up", icon: "Send", tier: "premium",
    purpose: "Visitors leave their email; you see the list on your website page.",
    tierLabel: "Premium feature",
    tierFeatures: ["Email capture", "Subscriber management", "Custom forms"],
    fields: [
      { key: "newsTitle", label: "Heading",     type: "text", placeholder: "Get our news" },
      { key: "newsDesc",  label: "A few words", type: "text", placeholder: "New products and offers, once a month" },
      { key: "newsBtn",   label: "Button words", type: "text", placeholder: "Sign up" },
    ],
  },
  {
    key: "video", label: "Video", icon: "PlayCircle", tier: "premium",
    purpose: "Play a YouTube video on your page.",
    tierLabel: "Premium feature",
    tierFeatures: ["Video embedding", "Custom thumbnails", "Playback analytics"],
    fields: [
      { ...TITLE("Watch Our Story"), key: "vidTitle" },
      { key: "vidUrl",   label: "YouTube link", type: "text", placeholder: "https://youtu.be/…", hint: "On YouTube tap Share, then Copy link, and paste it here." },
      { key: "vidDesc",  label: "Caption (optional)", type: "text", placeholder: "How we make our coffee" },
    ],
  },
  {
    // Reference-sites review (Dec 2026): shops, pharmacies, fuel stations and clinics list every branch.
    key: "branches", label: "Our branches", icon: "MapPinned", tier: "premium",
    purpose: "Each branch with its address, hours and phone. Visitors tap Call or Directions for the one near them.",
    tierLabel: "Premium feature",
    fields: [
      { ...TITLE("Our branches"), key: "branchesTitle" },
      {
        key: "branches", label: "Branches", type: "repeater",
        itemFields: [
          { key: "name",     label: "Branch name",            type: "text", placeholder: "Bole branch" },
          { key: "address",  label: "Address or landmark",    type: "text", placeholder: "Bole Road, near Edna Mall"},
          { key: "hours",    label: "Opening hours",          type: "text", placeholder: "Mon–Sat 8:00–20:00" },
          { key: "phone",    label: "Phone (optional)",       type: "text", placeholder: "+251 91 234 5678" },
          { key: "services", label: "What this branch offers (optional)", type: "text", placeholder: "Car wash, shop, diesel" },
        ],
      },
    ],
  },
  {
    key: "map", label: "Map", icon: "MapPin", tier: "premium",
    purpose: "A map of where you are, with a Directions button.",
    tierLabel: "Premium feature",
    tierFeatures: ["Map from your address", "Directions link"],
    fields: [
      { ...TITLE("Find Us"), key: "mapTitle" },
      { key: "address",  label: "Address or landmark", type: "text", placeholder: "Bole Road, Addis Ababa", hint: "Write it the way you'd tell a taxi driver." },
      { key: "mapUrl",   label: "Map link", type: "hidden" },
    ],
  },
  {
    key: "cta", label: "Big button", icon: "Megaphone", tier: "premium",
    purpose: "A bold strip that asks visitors to get in touch.",
    tierLabel: "Premium feature",
    tierFeatures: ["Conversion tracking", "A/B testing", "Custom styling"],
    fields: [
      { key: "ctaTitle", label: "Heading",      type: "text", placeholder: "Ready to order?" },
      { key: "ctaDesc",  label: "A few words",  type: "text", placeholder: "Message us today" },
      { key: "ctaBtn",   label: "Button words", type: "text", placeholder: "Contact Us", hint: "The button takes visitors to your contact details." },
      { key: "ctaBg",    label: "Colour", type: "hidden" },
    ],
  },
  {
    key: "process", label: "Steps", icon: "GitBranch", tier: "premium",
    purpose: "How working with you goes, step by step.",
    tierLabel: "Premium feature",
    tierFeatures: ["Step-by-step flow", "Custom icons", "Progress tracking"],
    fields: [
      { ...TITLE("How It Works"), key: "processTitle" },
      {
        key: "processSteps", label: "Steps", type: "repeater",
        itemFields: [
          { key: "title", label: "Step",         type: "text",     placeholder: "Choose your cake" },
          { key: "desc",  label: "What happens", type: "textarea", placeholder: "Pick a size and flavour" },
        ],
      },
    ],
  },
  {
    key: "booking", label: "Book or request", icon: "CalendarCheck", tier: "premium",
    purpose: "A button visitors tap to request a booking; you get it as a request.",
    tierLabel: "Premium feature",
    tierFeatures: ["Booking requests", "Payment collection", "Reminders"],
    fields: [
      { ...TITLE("Book an Appointment"), key: "bookingTitle" },
      { key: "bookingDesc",  label: "A few words",  type: "textarea", placeholder: "Tell us the day and time you'd like" },
      { key: "bookingBtn",   label: "Button words", type: "text",     placeholder: "Request a booking" },
    ],
  },
  {
    // Food & Beverage audit F-006: a request with the event date and guests, priced by the owner.
    key: "catering", label: "Catering request", icon: "ChefHat", tier: "premium",
    purpose: "A form for events: the date, the number of guests and what they want. You get a request and send the price.",
    tierLabel: "Premium feature",
    fields: [
      { ...TITLE("Ask for a quote"), key: "cateringTitle" },
      { key: "cateringDesc", label: "A few words", type: "textarea", placeholder: "Weddings, meetings and holidays. Tell us the date and number of guests." },
    ],
  },
  {
    // Beauty & Personal Care audit F-005: the business's gift cards and visit
    // packages (set up on Edit Business), bought through the direct-order checkout.
    key: "gift_cards", label: "Gift cards & packages", icon: "Gift", tier: "premium",
    purpose: "Sell gift cards and packages of visits. Buyers pay you directly; you redeem the code at the visit.",
    tierLabel: "Premium feature",
    tierFeatures: ["Gift cards", "Packages of visits", "Codes redeemed at your business"],
    fields: [
      { ...TITLE("Gift cards"), key: "giftTitle" },
      { key: "giftDesc", label: "A few words", type: "textarea", placeholder: "A gift they will enjoy. Valid for a year." },
    ],
  },
  {
    key: "rooms", label: "Rooms & booking", icon: "BedDouble", tier: "pro",
    purpose: "Your rooms with prices; guests pick dates and you get a booking request. Booked nights close by themselves.",
    tierLabel: "Pro feature",
    tierFeatures: ["Availability calendar", "No double-booking", "Close nights yourself"],
    fields: [
      { ...TITLE("Our rooms"), key: "roomsTitle", hint: "Add rooms, prices and closed nights on the Rooms page (Business → Rooms)." },
      { key: "roomsDesc", label: "A few words", type: "textarea", placeholder: "Breakfast included." },
      // Hospitality audit F-006: shown to guests before they send a booking request.
      { key: "checkInTime", label: "Check-in from", type: "text", placeholder: "14:00" },
      { key: "checkOutTime", label: "Check-out by", type: "text", placeholder: "11:00" },
      { key: "stayPolicy", label: "Cancellation and payment rules", type: "textarea", placeholder: "Free cancellation up to 3 days before arrival. Pay at check-in." },
    ],
  },
  {
    // Hospitality & Tourism audit F-002: tours with departure dates and seats.
    key: "tours", label: "Tours & departures", icon: "Map", tier: "pro",
    purpose: "Your tours with days, a price per person and departure dates; travellers book seats and you confirm.",
    tierLabel: "Pro feature",
    tierFeatures: ["Departure dates with seats", "Price per person", "No overbooking"],
    fields: [
      { ...TITLE("Our tours"), key: "toursTitle", hint: "Add tours and departure dates on the Tours page (Business → Tours)." },
      { key: "toursDesc", label: "A few words", type: "textarea", placeholder: "Small groups with a licensed guide." },
      { key: "tourPolicy", label: "Cancellation and payment rules", type: "textarea", placeholder: "Pay 30% to confirm; the rest on the first day." },
    ],
  },
  {
    // Hospitality & Tourism audit F-005: vehicles rented by the day (the rooms calendar).
    key: "rentals", label: "Rentals by day", icon: "Car", tier: "pro",
    purpose: "Your cars with a price per day; visitors choose pick-up and return dates and you get a request. Booked days close by themselves.",
    tierLabel: "Pro feature",
    tierFeatures: ["Pick-up and return dates", "Price per day", "No double-booking"],
    fields: [
      { ...TITLE("Our cars"), key: "rentalsTitle", hint: "Add vehicles, prices and closed days on the Rooms page (Business → Rooms, Vehicles)." },
      { key: "rentalsDesc", label: "A few words", type: "textarea", placeholder: "All cars come with a driver. Fuel is extra." },
      { key: "rentalPolicy", label: "Rental rules", type: "textarea", placeholder: "Pick-up from 8 am. Free cancellation up to 2 days before." },
    ],
  },
  {
    // Hospitality & Tourism audit F-004: a venue or event request with the date, guests and kind of event.
    key: "event_request", label: "Check a date", icon: "CalendarHeart", tier: "premium",
    purpose: "Visitors ask about a date: the kind of event, the date and the number of guests. You get a request and send the price.",
    tierLabel: "Premium feature",
    fields: [
      { ...TITLE("Check a date"), key: "eventTitle" },
      { key: "eventDesc", label: "A few words", type: "textarea", placeholder: "Tell us the date, the kind of event and how many guests." },
    ],
  },
  {
    // Transport & Logistics audit F-005: cars for sale, with an enquiry or a viewing request (never a shop order).
    key: "vehicles_for_sale", label: "Vehicles for sale", icon: "Car", tier: "premium",
    purpose: "Cars you sell, with the year, mileage, fuel, gearbox and duty. Visitors ask about a car or book a viewing; nothing is paid on the website.",
    tierLabel: "Premium feature",
    fields: [
      { ...TITLE("Cars for sale"), key: "vehiclesTitle" },
      { key: "vehiclesDesc", label: "A few words (optional)", type: "textarea", placeholder: "All cars inspected. Test drives on request." },
      {
        key: "vehicles", label: "Vehicles", type: "repeater",
        itemFields: [
          { key: "name",    label: "Make and model",          type: "text",     placeholder: "Toyota Vitz" },
          { key: "photo",   label: "Photo",                   type: "image" },
          { key: "price",   label: "Price (optional)",        type: "text",     placeholder: "1,850,000 ETB or Call for price" },
          { key: "year",    label: "Year",                    type: "text",     placeholder: "2016" },
          { key: "mileage", label: "Mileage",                 type: "text",     placeholder: "84,000 km" },
          { key: "fuel",    label: "Fuel",                    type: "text",     placeholder: "Petrol / Diesel / Electric / Hybrid" },
          { key: "gearbox", label: "Gearbox",                 type: "text",     placeholder: "Automatic / Manual" },
          { key: "duty",    label: "Duty and customs",        type: "text",     placeholder: "Duty paid, plate registered" },
          { key: "desc",    label: "More about it (optional)", type: "textarea", placeholder: "One owner, full service history" },
        ],
      },
    ],
  },
  {
    // Agriculture & Farming audit F-008: animals for sale, with a question or a viewing (never a shop order).
    key: "animals", label: "Animals for sale", icon: "PawPrint", tier: "premium",
    purpose: "Cattle, sheep, goats or other animals you sell, with the breed, age, sex, weight and vaccinations. Visitors ask about an animal or book a viewing; nothing is paid on the website.",
    tierLabel: "Premium feature",
    fields: [
      { ...TITLE("Animals for sale"), key: "animalsTitle" },
      { key: "animalsDesc", label: "A few words (optional)", type: "textarea", placeholder: "All animals vaccinated. Viewing at the farm on weekdays." },
      {
        key: "animals", label: "Animals", type: "repeater",
        itemFields: [
          { key: "name",       label: "Name",                     type: "text",     placeholder: "Borana ram, 2 years" },
          { key: "photo",      label: "Photo",                    type: "image" },
          { key: "breed",      label: "Breed",                    type: "text",     placeholder: "Borana" },
          { key: "age",        label: "Age",                      type: "text",     placeholder: "2 years" },
          { key: "sex",        label: "Sex",                      type: "text",     placeholder: "Male / Female" },
          { key: "weight",     label: "Weight (about)",           type: "text",     placeholder: "40 kg" },
          { key: "vaccinated", label: "Vaccinations",             type: "text",     placeholder: "Vaccinated against anthrax and PPR (say which, and when)" },
          { key: "price",      label: "Price (optional)",         type: "text",     placeholder: "18,000 ETB or Call for price" },
          { key: "desc",       label: "More about it (optional)", type: "textarea", placeholder: "Good for breeding" },
        ],
      },
    ],
  },
  {
    // Construction & Trade audit F-005: flats, houses and plots, with an enquiry or a site visit (never a shop order).
    key: "properties", label: "Properties", icon: "Building2", tier: "premium",
    purpose: "Flats, houses or plots you sell, with the size, bedrooms, ready date, payment plan and title status. Visitors ask a question or book a site visit; nothing is paid on the website.",
    tierLabel: "Premium feature",
    fields: [
      { ...TITLE("Homes for sale"), key: "unitsTitle" },
      { key: "unitsDesc", label: "A few words (optional)", type: "textarea", placeholder: "Apartments in Ayat, ready in 2027. Show flat open on Saturdays." },
      {
        key: "units", label: "Units", type: "repeater",
        itemFields: [
          { key: "name",         label: "Name",                     type: "text",     placeholder: "Block B, 3-bedroom" },
          { key: "photo",        label: "Photo",                    type: "image" },
          { key: "unit_type",    label: "Type",                     type: "text",     placeholder: "Apartment / Villa / Shop / Plot" },
          { key: "size",         label: "Size",                     type: "text",     placeholder: "142 m²" },
          { key: "bedrooms",     label: "Bedrooms",                 type: "text",     placeholder: "3" },
          { key: "floor",        label: "Floor (optional)",         type: "text",     placeholder: "4th floor" },
          { key: "price",        label: "Price (optional)",         type: "text",     placeholder: "From 9,800,000 ETB or Call for price" },
          { key: "ready",        label: "Ready date",               type: "text",     placeholder: "Ready now / June 2027 (expected)" },
          { key: "payment_plan", label: "Payment plan (optional)",  type: "text",     placeholder: "30% on contract, the rest by stage" },
          { key: "title_status", label: "Title status",             type: "text",     placeholder: "Title deed ready / Title after handover (say exactly where it is)" },
          { key: "desc",         label: "More about it (optional)", type: "textarea", placeholder: "Two balconies, lift, parking for one car" },
        ],
      },
    ],
  },
  {
    // Transport & Logistics audit F-003: visitors type the tracking number the business gave them.
    key: "parcel_tracking", label: "Track a delivery", icon: "PackageSearch", tier: "pro",
    purpose: "A box where customers type their tracking number and see whether their delivery is booked, picked up, on the way or delivered.",
    tierLabel: "Pro feature",
    fields: [
      { ...TITLE("Track your delivery"), key: "trackTitle", hint: "Create tracking numbers and update each delivery on the Deliveries page (Business → Deliveries)." },
      { key: "trackDesc", label: "A few words (optional)", type: "textarea", placeholder: "Enter the 10-letter number on your receipt." },
    ],
  },
  {
    // Professional Services audit F-002: a guest quote request with a budget range and a deadline.
    key: "quote_request", label: "Request a quote", icon: "FileText", tier: "freemium",
    purpose: "Visitors tell you what they need, their budget and when they need it. You get a request in Orders and send the price.",
    fields: [
      { ...TITLE("Request a quote"), key: "quoteTitle" },
      { key: "quoteDesc", label: "A few words", type: "textarea", placeholder: "Tell us about your project and we will reply with a price within two working days." },
      { key: "quoteServices", label: "Services to choose from (optional)", type: "text", placeholder: "Bookkeeping, Tax filing, Company audit", hint: "Separate with commas. Leave empty to let visitors type what they need." },
    ],
  },
  {
    // Education audit F-002/F-003: classes with a start date, a class size and a waiting list.
    key: "classes", label: "Classes & courses", icon: "GraduationCap", tier: "pro",
    purpose: "Your classes with a start date, days and times, a price and a class size; learners enrol and you confirm. Full classes get a waiting list.",
    tierLabel: "Pro feature",
    tierFeatures: ["Places left on every class", "No overbooking", "Waiting list"],
    fields: [
      { ...TITLE("Classes & courses"), key: "classesTitle", hint: "Add classes, start dates and class sizes on the Classes page (Business → Classes)." },
      { key: "classesDesc", label: "A few words", type: "textarea", placeholder: "Small classes. Books included." },
    ],
  },
  {
    // Education audit F-004: a parent applies for a place for a child.
    key: "school_application", label: "Apply for a place", icon: "ClipboardList", tier: "premium",
    purpose: "Parents apply for a place for their child: the program, when they would start, the child's first name and date of birth. You reply from Orders.",
    tierLabel: "Premium feature",
    fields: [
      { ...TITLE("Apply for a place"), key: "applyTitle" },
      { key: "applyDesc", label: "A few words", type: "textarea", placeholder: "Applications for the new school year are open. We reply within a week." },
      { key: "programs", label: "Programs to choose from (optional)", type: "text", placeholder: "Nursery, KG 1, KG 2, KG 3", hint: "Separate with commas. Leave empty to let parents type it." },
      { key: "terms", label: "Start dates to choose from (optional)", type: "text", placeholder: "September 2027, January 2028", hint: "Separate with commas." },
    ],
  },
  {
    key: "caseStudies", label: "Success stories", icon: "TrendingUp", tier: "premium",
    purpose: "Short stories of how you helped a customer, with the result.",
    tierLabel: "Premium feature",
    tierFeatures: ["Detailed metrics", "Client quotes", "Visual storytelling"],
    fields: [
      { ...TITLE("Success Stories"), key: "caseTitle" },
      {
        key: "caseStudies", label: "Stories", type: "repeater",
        itemFields: [
          { key: "title",   label: "Story title", type: "text",     placeholder: "A wedding for 300 guests" },
          { key: "summary", label: "What you did", type: "textarea", placeholder: "Catering and decoration" },
          { key: "result",  label: "The result",  type: "text",     placeholder: "Booked again for 2027" },
        ],
      },
    ],
  },
  {
    key: "partners", label: "Partners & clients", icon: "Handshake", tier: "premium",
    purpose: "Logos of businesses you work with.",
    tierLabel: "Premium feature",
    tierFeatures: ["Logo grid", "Partner categories", "Testimonials"],
    fields: [
      { ...TITLE("Our Partners"), key: "partnersTitle" },
      {
        key: "partners", label: "Partners", type: "repeater",
        itemFields: [
          { key: "name", label: "Name", type: "text", placeholder: "Company name" },
          { key: "logo", label: "Logo", type: "image" },
          { key: "note", label: "A few words (optional)", type: "text", placeholder: "Supplier since 2020" },
        ],
      },
    ],
  },
  {
    key: "awards", label: "Awards & certificates", icon: "Award", tier: "premium",
    purpose: "Prizes, licences and certificates that show you're trusted.",
    tierLabel: "Premium feature",
    tierFeatures: ["Award showcase", "Year filtering", "Category tags"],
    fields: [
      { ...TITLE("Awards & Recognition"), key: "awardsTitle" },
      {
        key: "awards", label: "Awards", type: "repeater",
        itemFields: [
          { key: "title",  label: "Award or certificate", type: "text",     placeholder: "Best Café 2025" },
          { key: "detail", label: "A few words",          type: "textarea", placeholder: "Given by…" },
        ],
      },
    ],
  },
  {
    key: "industries", label: "Who we serve", icon: "Building2", tier: "premium",
    purpose: "The kinds of customers you work with.",
    tierLabel: "Premium feature",
    tierFeatures: ["Industry filtering", "Case study links", "Expertise tags"],
    fields: [
      { ...TITLE("Industries We Serve"), key: "industriesTitle" },
      {
        key: "industries", label: "Customers", type: "repeater",
        itemFields: [
          { key: "name", label: "Kind of customer", type: "text",     placeholder: "Restaurants" },
          { key: "desc", label: "How you help",     type: "textarea", placeholder: "Daily fresh deliveries" },
        ],
      },
    ],
  },
  {
    key: "delivery", label: "Delivery options", icon: "Truck", tier: "freemium",
    purpose: "Your delivery zones, fees and estimated times. Visitors know before they order.",
    fields: [
      { key: "deliveryTitle", label: "Section heading", type: "text", placeholder: "Delivery Options" },
      {
        key: "deliveryZones", label: "Delivery zones", type: "repeater",
        itemFields: [
          { key: "zone", label: "Zone or area", type: "text", placeholder: "Bole" },
          { key: "fee",  label: "Delivery fee", type: "text", placeholder: "0 ETB or 50 ETB" },
          { key: "time", label: "Estimated time", type: "text", placeholder: "30\u201360 min" },
        ],
      },
      { key: "deliveryNote", label: "Extra note (optional)", type: "textarea", placeholder: "We deliver Mon\u2013Sat 8am\u20138pm" },
    ],
  },
  {
    key: "certifications", label: "Licences & certificates", icon: "BadgeCheck", tier: "freemium",
    purpose: "Your trade licence, medical registration, or any certificate that shows you are qualified.",
    fields: [
      { key: "certsTitle", label: "Section heading", type: "text", placeholder: "Our Credentials" },
      {
        key: "certs", label: "Certificates", type: "repeater",
        itemFields: [
          { key: "name",   label: "Certificate or licence name", type: "text", placeholder: "Certificate or licence name" },
          { key: "issuer", label: "Issued by",                   type: "text", placeholder: "Issued by" },
          // Construction & Trade audit F-004: contractor category and grade, and when the licence lapses.
          { key: "grade",  label: "Category and grade (optional)", type: "text", placeholder: "General Contractor, grade 3" },
          // Professional Services audit F-009: clients can check a licence with the regulator.
          { key: "number", label: "Licence no. (optional)",      type: "text", placeholder: "Licence or registration number" },
          { key: "validUntil", label: "Valid until (optional)",  type: "text", placeholder: "2027-07-07 (year-month-day)" },
          { key: "year",   label: "Year",                        type: "text", placeholder: "Year" },
        ],
      },
    ],
  },
  {
    key: "brands", label: "Brands we carry", icon: "Tag", tier: "freemium",
    purpose: "The brands your shop stocks. Helps visitors find what they are looking for.",
    fields: [
      { key: "brandsTitle", label: "Section heading", type: "text", placeholder: "Brands We Carry" },
      {
        key: "brands", label: "Brands", type: "repeater",
        itemFields: [
          { key: "name", label: "Brand name",              type: "text",  placeholder: "Brand name" },
          { key: "logo", label: "Logo",                    type: "image" },
          { key: "note", label: "A note (optional)",       type: "text",  placeholder: "Authorised dealer" },
        ],
      },
    ],
  },
  {
    key: "event_schedule", label: "Events & schedule", icon: "CalendarDays", tier: "freemium",
    purpose: "Upcoming classes, events or sessions with date, time and price.",
    fields: [
      { key: "eventsTitle", label: "Section heading", type: "text", placeholder: "Upcoming Events" },
      {
        key: "events", label: "Events", type: "repeater",
        itemFields: [
          { key: "title",      label: "Event or class name",      type: "text",    placeholder: "Event or class name" },
          { key: "date",       label: "Date & time",              type: "text",    placeholder: "Sat 10 Jan, 9am" },
          { key: "price",      label: "Price",                    type: "text",    placeholder: "500 ETB or Free" },
          { key: "seats",      label: "Seats left (optional)",    type: "text",    placeholder: "Seats left" },
          { key: "product_id", label: "Sell a ticket (optional)", type: "product" },
        ],
      },
    ],
  },
  {
    key: "menu", label: "Menu", icon: "UtensilsCrossed", tier: "freemium",
    purpose: "Your dishes and drinks by group, with photos and prices. Visitors can order.",
    fields: [
      { key: "menuTitle", label: "Section heading", type: "text", placeholder: "Our Menu" },
      {
        key: "dishes", label: "Dishes", type: "repeater",
        itemFields: [
          { key: "category", label: "Group (optional)", type: "text", placeholder: "Breakfast" },
          { key: "name",  label: "Dish or drink", type: "text", placeholder: "Special Firfir" },
          { key: "desc",  label: "A few words (optional)", type: "text", placeholder: "With fresh injera" },
          { key: "price", label: "Price", type: "text", placeholder: "180 ETB" },
          { key: "photo", label: "Photo (optional)", type: "image" },
          // Food & Beverage audit F-007: fasting, spicy and allergen labels the owner ticks.
          { key: "tags", label: "Labels (optional)", type: "tags", options: DISH_TAGS },
          { key: "product_id", label: "Sell as product (optional)", type: "product" },
        ],
      },
    ],
  },
  {
    key: "offer", label: "Today's offer", icon: "Megaphone", tier: "premium",
    purpose: "A short special offer with an end date. It disappears by itself when it ends.",
    tierLabel: "Premium feature",
    fields: [
      { key: "offerTitle", label: "The offer", type: "text", placeholder: "20% off all cakes this weekend" },
      { key: "offerDesc",  label: "A few words (optional)", type: "textarea", placeholder: "Order before Sunday 6 pm" },
      { key: "offerPhoto", label: "Photo (optional)", type: "image" },
      { key: "offerEnds",  label: "Last day", type: "date", hint: "After this day visitors no longer see the offer." },
      { key: "offerBtn",   label: "Button words", type: "text", placeholder: "Order now", hint: "The button takes visitors to what you sell." },
    ],
  },
  {
    key: "hours", label: "Opening hours", icon: "Clock", tier: "freemium",
    purpose: "Your days and times. Visitors see if you are open right now.",
    fields: [
      { key: "hoursTitle",   label: "Section heading", type: "text", placeholder: "Opening Hours" },
      { key: "openingHours", label: "Days and times", type: "hours" },
    ],
  },
  // ── New sections (owner, 23 Dec 2026: "Keep all 12"; DECISIONS 2026-12-24) ──
  {
    key: "free_text", label: "Text & photo", icon: "FileText", tier: "freemium",
    purpose: "Anything that fits no other section: a heading, your words, a photo and a button.",
    fields: [
      { ...TITLE("How we make our coffee"), key: "freeTitle" },
      { key: "freeText",  label: "Your words", type: "textarea", placeholder: "We roast every Monday and Thursday…" },
      { key: "freePhoto", label: "Photo (optional)", type: "image" },
      { key: "freeBtn",   label: "Button words (optional)", type: "text", placeholder: "See our menu" },
      { key: "freeLink",  label: "Button link (optional)", type: "text", placeholder: "https://…", hint: "Without a link, the button takes visitors to what you sell." },
    ],
  },
  {
    key: "good_to_know", label: "Good to know", icon: "Info", tier: "freemium",
    purpose: "Short facts before a visit: parking, Wi-Fi, wheelchair access, languages.",
    fields: [
      { ...TITLE("Good to know"), key: "goodTitle" },
      {
        key: "goodFacts", label: "Facts", type: "repeater",
        itemFields: [
          { key: "name",   label: "Fact", type: "text", placeholder: "Free parking" },
          { key: "detail", label: "A few words (optional)", type: "text", placeholder: "Behind the building, 10 cars" },
          { key: "kind",   label: "Picture", type: "select", options: ["", ...GOOD_TO_KNOW_KINDS] },
        ],
      },
    ],
  },
  {
    key: "latest_news", label: "Latest news", icon: "Megaphone", tier: "freemium",
    purpose: "Your 3 newest feed posts, updated by themselves. Everyone can read them here, also people without an account.",
    fields: [
      { ...TITLE("Latest news"), key: "latestTitle", hint: "Shows posts only while Settings lets everyone see your posts. Polls are left out." },
    ],
  },
  {
    key: "info_table", label: "Table or size guide", icon: "Table", tier: "premium",
    purpose: "A simple table: clothes sizes, technical details or a price for each quantity.",
    tierLabel: "Premium feature",
    fields: [
      { ...TITLE("Size guide"), key: "tableTitle" },
      { key: "tableNote", label: "A few words (optional)", type: "textarea", placeholder: "Measure around the widest part." },
      { key: "tableCol1", label: "Column 1 heading", type: "text", placeholder: "Size" },
      { key: "tableCol2", label: "Column 2 heading", type: "text", placeholder: "Chest" },
      { key: "tableCol3", label: "Column 3 heading (optional)", type: "text", placeholder: "Waist" },
      { key: "tableCol4", label: "Column 4 heading (optional)", type: "text", placeholder: "Length" },
      { key: "tableCol5", label: "Column 5 heading (optional)", type: "text" },
      {
        key: "tableRows", label: "Rows", type: "repeater",
        itemFields: [
          { key: "c1", label: "Column 1", type: "text", placeholder: "M" },
          { key: "c2", label: "Column 2", type: "text", placeholder: "96 cm" },
          { key: "c3", label: "Column 3", type: "text", placeholder: "80 cm" },
          { key: "c4", label: "Column 4", type: "text", placeholder: "70 cm" },
          { key: "c5", label: "Column 5", type: "text" },
        ],
      },
    ],
  },
  {
    key: "downloads", label: "Downloads", icon: "Download", tier: "premium",
    purpose: "Files visitors open or save: a PDF menu, a brochure, a catalogue or a form.",
    tierLabel: "Premium feature",
    fields: [
      { ...TITLE("Downloads"), key: "filesTitle" },
      {
        key: "files", label: "Files", type: "repeater",
        hint: "Anyone can open these files. Never add private papers.",
        itemFields: [
          { key: "name", label: "Name", type: "text", placeholder: "Our menu" },
          { key: "note", label: "A few words (optional)", type: "text", placeholder: "Prices from January" },
          { key: "file", label: "File (PDF or photo)", type: "file" },
        ],
      },
    ],
  },
  {
    key: "countdown", label: "Countdown", icon: "Timer", tier: "premium",
    purpose: "Shows how many days are left until a sale, an opening or an event.",
    tierLabel: "Premium feature",
    fields: [
      { key: "countTitle", label: "What is coming", type: "text", placeholder: "Our new shop opens in Bole" },
      { key: "countDesc",  label: "A few words (optional)", type: "textarea", placeholder: "Coffee is free on the first day." },
      { key: "countDate",  label: "The day", type: "date", hint: "Use a real date. After this day the section hides by itself." },
      { key: "countDone",  label: "Words to show after the day (optional)", type: "text", placeholder: "We are open!" },
    ],
  },
  {
    key: "compare", label: "Compare", icon: "Columns3", tier: "premium",
    purpose: "Two or three packages or models side by side, so visitors can choose.",
    tierLabel: "Premium feature",
    fields: [
      { ...TITLE("Compare our packages"), key: "compareTitle" },
      { key: "compareName1",  label: "First choice", type: "text", placeholder: "Basic" },
      { key: "compareName2",  label: "Second choice", type: "text", placeholder: "Classic" },
      { key: "compareName3",  label: "Third choice (optional)", type: "text", placeholder: "Full" },
      { key: "comparePrice1", label: "First price (optional)", type: "text", placeholder: "15,000 ETB" },
      { key: "comparePrice2", label: "Second price (optional)", type: "text", placeholder: "25,000 ETB" },
      { key: "comparePrice3", label: "Third price (optional)", type: "text", placeholder: "40,000 ETB" },
      {
        key: "compareRows", label: "Differences", type: "repeater",
        hint: "Write Yes or No for a tick or a cross.",
        itemFields: [
          { key: "name", label: "What you compare", type: "text", placeholder: "Photo album" },
          { key: "a", label: "First choice", type: "text", placeholder: "No" },
          { key: "b", label: "Second choice", type: "text", placeholder: "Yes" },
          { key: "c", label: "Third choice", type: "text", placeholder: "Yes, 60 pages" },
        ],
      },
    ],
  },
  {
    key: "journey", label: "Our journey", icon: "Milestone", tier: "premium",
    purpose: "The history of your business, year by year.",
    tierLabel: "Premium feature",
    fields: [
      { ...TITLE("Our journey"), key: "journeyTitle" },
      {
        key: "journey", label: "Moments", type: "repeater",
        itemFields: [
          { key: "year",  label: "Year", type: "text", placeholder: "2015" },
          { key: "title", label: "What happened", type: "text", placeholder: "First shop in Bole" },
          { key: "desc",  label: "A few words (optional)", type: "textarea", placeholder: "Two people and one oven." },
          { key: "photo", label: "Photo (optional)", type: "image" },
        ],
      },
    ],
  },
  {
    key: "payment_plan", label: "Payment plan", icon: "Calculator", tier: "premium",
    purpose: "Visitors work out the deposit and the monthly amount for a car, a house or a course.",
    tierLabel: "Premium feature",
    fields: [
      { ...TITLE("Pay in parts"), key: "ppTitle" },
      { key: "ppDesc",    label: "A few words (optional)", type: "textarea", placeholder: "Ask us about the papers you need." },
      { key: "ppPrice",   label: "Price to start with", type: "text", placeholder: "1,200,000 ETB", hint: "Write the full number. Visitors can change it." },
      { key: "ppDeposit", label: "Smallest deposit, in %", type: "text", placeholder: "30" },
      { key: "ppMonths",  label: "Longest time, in months", type: "text", placeholder: "24" },
      { key: "ppExtra",   label: "Extra for paying monthly, in % (optional)", type: "text", placeholder: "0", hint: "Added once to the amount left after the deposit. Visitors see it." },
    ],
  },
  {
    key: "waiting_list", label: "Waiting list", icon: "BellRing", tier: "pro",
    purpose: "Visitors ask to be told when something is back or a place is free. You tell them all with one button.",
    tierLabel: "Pro feature",
    fields: [
      { ...TITLE("Tell me when it is back"), key: "waitTitle" },
      { key: "waitDesc", label: "A few words (optional)", type: "textarea", placeholder: "We expect new stock in January." },
      { key: "waitBtn",  label: "Button words (optional)", type: "text", placeholder: "Tell me" },
      {
        key: "waitItems", label: "What people can wait for (optional)", type: "repeater",
        hint: "If you change a name here, people who chose the old name stay on the list under that name.",
        itemFields: [
          { key: "name", label: "Name", type: "text", placeholder: "Leather bag, brown" },
          { key: "note", label: "A few words (optional)", type: "text", placeholder: "Back in about two weeks" },
        ],
      },
    ],
  },
  {
    key: "loyalty_card", label: "Loyalty card", icon: "Stamp", tier: "pro",
    purpose: "Customers collect a stamp for each paid order and get a reward, such as buy 9, get 1 free.",
    tierLabel: "Pro feature",
    fields: [
      { ...TITLE("Our loyalty card"), key: "loyTitle" },
      { key: "loyDesc",   label: "A few words (optional)", type: "textarea", placeholder: "Thank you for coming back." },
      { key: "loyCount",  label: "Orders needed", type: "text", placeholder: "9", hint: "From 2 to 20. Each order you confirm as paid is one stamp." },
      { key: "loyReward", label: "Reward", type: "text", placeholder: "1 free coffee", hint: "You give the reward yourself. If you change this or the number, customers keep the old rule until their next card." },
      { key: "loyMin",    label: "Smallest order that counts (optional)", type: "text", placeholder: "100 ETB" },
    ],
  },
  {
    key: "memberships", label: "Memberships", icon: "IdCard", tier: "pro",
    purpose: "Customers join a plan by the month and pay you directly. They see the end date and get a reminder before it.",
    tierLabel: "Pro feature",
    fields: [
      { ...TITLE("Become a member"), key: "memTitle" },
      { key: "memDesc", label: "A few words (optional)", type: "textarea", placeholder: "Train as often as you like." },
      {
        key: "memPlans", label: "Plans", type: "repeater",
        hint: "Customers can join a plan that has a name and a price in birr. A membership starts when you confirm the payment in Orders, and never renews by itself.",
        itemFields: [
          { key: "name",     label: "Plan name", type: "text", placeholder: "Gym, all days" },
          { key: "fee",      label: "Price in birr, for the whole time", type: "text", placeholder: "1,500 ETB" },
          { key: "months",   label: "How many months (1 to 12)", type: "text", placeholder: "1" },
          { key: "includes", label: "What is included (optional)", type: "textarea", placeholder: "All machines, one class a week" },
        ],
      },
    ],
  },
  // ── Living sections: fill themselves from the business's real data ─────────
  {
    key: "payment_info", label: "How to pay me", icon: "Wallet", tier: "freemium",
    purpose: "Your telebirr, CBE or bank accounts from your Business settings, with Copy buttons. Always up to date.",
    fields: [
      { key: "payTitle", label: "Section heading", type: "text", placeholder: "How to pay" },
      { key: "payNote",  label: "A note for buyers (optional)", type: "text", placeholder: "Send the receipt on WhatsApp after paying" },
    ],
  },
  {
    key: "inventory_catalog",
    label: "Product catalogue",
    icon: "Package",
    tier: "premium",
    purpose: "All your products from My Products, with search and categories. Updates by itself.",
    tierLabel: "Premium feature",
    tierFeatures: ["Your live products", "Search and categories", "Stock left"],
    fields: [
      { ...TITLE("Our Products"), key: "catalogTitle" },
      { key: "showStock", label: "Show how many are left", type: "toggle" },
    ],
  },
  {
    key: "live_location_tracking",
    label: "Live location",
    icon: "Navigation",
    tier: "pro",
    purpose: "Shows where you are right now on a map when you share it, like a delivery or a food truck.",
    tierLabel: "Pro feature",
    tierFeatures: ["Your position on a map", "Visible to any visitor", "Updates live"],
    fields: [
      { ...TITLE("Find us live"), key: "locationTitle" },
    ],
  },
  {
    key: "save_showroom",
    label: "Save button",
    icon: "Bookmark",
    tier: "premium",
    purpose: "A button visitors tap to save your website and find it again in their Saved items.",
    tierLabel: "Premium feature",
    tierFeatures: [
      "Let visitors bookmark your showroom",
      "Appears on their Bookmarks page",
      "Drives repeat visits",
    ],
    fields: [
      { ...TITLE("Save this showroom"), key: "saveTitle" },
      { key: "saveDesc",  label: "A few words", type: "text", placeholder: "Save us and find us again easily" },
    ],
  },
  {
    key: "feed_ticker",
    label: "Feed announcement bar",
    icon: "Megaphone",
    tier: "premium",
    purpose: "A scrolling announcement bar shown at the bottom of your business card in the feed. Use it for promotions, news, contact info, or any message you want people to see.",
    tierLabel: "Premium feature",
    fields: [
      {
        key: "tickerText",
        label: "Your message",
        type: "textarea",
        placeholder: "20% OFF all orders this weekend only! Order now before it ends.",
        hint: "Scrolls continuously on your business card in the feed.",
      },
      {
        key: "tickerType",
        label: "Message type",
        type: "text",
        placeholder: "promo",
        hint: "Sets the colour and badge: promo (orange), news (red), contact (blue), location (cyan), custom (purple). Leave blank to auto-detect.",
      },
    ],
  },
];

/**
 * Section types owners can no longer add (decision "Reviews are platform-owned
 * and mandatory"). "testimonials" let owners type their own customer quotes,
 * shown with 5 stars each; every published site now gets real, verified
 * customer reviews from the platform instead (components/showroom/SiteReviews).
 * Stored sections of these types are dropped when loaded, saved or rendered.
 */
export const RETIRED_SECTION_TYPES: ReadonlySet<string> = new Set(["testimonials"]);

// Default sections per category
export const CATEGORY_DEFAULT_SECTIONS: Record<string, string[]> = {
  "Business & Commerce":    ["hero", "items", "brands", "gallery", "contact", "social"],
  "Health & Medical":       ["hero", "services", "certifications", "team", "contact"],
  "Food & Beverage":        ["hero", "menu", "gallery", "delivery", "offer", "contact", "social"],
  // Construction & Trade audit F-013: quotes, visits, properties and machines for hire.
  "Construction & Trade":   ["hero", "services", "quote_request", "booking", "certifications", "portfolio", "properties", "before_after", "faq", "contact"],
  // Transport & Logistics audit F-010: ride booking, quotes, tracking, cars for sale and rentals, licences. Each type's starter picks its own.
  "Transport & Logistics":  ["hero", "services", "booking", "quote_request", "vehicles_for_sale", "certifications", "faq", "contact"],
  // Education audit F-002 to F-004, F-009: classes with places, an application for a place, teachers and licences.
  "Education":              ["hero", "services", "school_application", "event_schedule", "team", "booking", "certifications", "faq", "contact"],
  // Professional Services audit F-002, F-006: a quote request, licences and the planners' "Check a date".
  "Professional Services":  ["hero", "services", "quote_request", "certifications", "pricing", "portfolio", "team", "event_request", "faq", "contact"],
  // Agriculture & Farming audit F-014: products by the unit, quotes, farm visits, animals and certificates.
  "Agriculture & Farming":  ["hero", "items", "services", "quote_request", "booking", "animals", "certifications", "gallery", "faq", "contact"],
  "Hospitality & Tourism":  ["hero", "services", "event_request", "gallery", "faq", "contact"],
  "Beauty & Personal Care": ["hero", "services", "gallery", "before_after", "pricing", "contact", "social"],
};

/**
 * "Start from scratch": a small page that publishes on Free as it is (basic
 * sections only). Owners add the rest from the section list. The
 * longer lists above are for templates and need Premium, never Pro.
 */
export const SCRATCH_SECTIONS: Record<string, string[]> = {
  "Business & Commerce":    ["hero", "items", "gallery", "contact", "social"],
  "Health & Medical":       ["hero", "services", "certifications", "team", "contact"],
  "Food & Beverage":        ["hero", "menu", "gallery", "contact", "social"],
  "Construction & Trade":   ["hero", "services", "quote_request", "gallery", "contact"],
  "Transport & Logistics":  ["hero", "services", "quote_request", "gallery", "contact"],
  "Education":              ["hero", "services", "event_schedule", "team", "contact"],
  "Professional Services":  ["hero", "services", "quote_request", "team", "contact"],
  "Agriculture & Farming":  ["hero", "items", "quote_request", "gallery", "contact"],
  "Hospitality & Tourism":  ["hero", "services", "quote_request", "gallery", "contact"],
  "Beauty & Personal Care": ["hero", "services", "pricing", "gallery", "contact"],
};

// Color presets [gradient start, end]
export const COLOR_PRESETS: [string, string][] = [
  ["#2563EB", "#7C3AED"],
  ["#1a1a2e", "#16213e"],
  ["#e74c3c", "#c0392b"],
  ["#2ecc71", "#27ae60"],
  ["#3498db", "#2980b9"],
  ["#9b59b6", "#8e44ad"],
  ["#1abc9c", "#16a085"],
  ["#e67e22", "#d35400"],
  ["#2c3e50", "#34495e"],
  ["#f39c12", "#e67e22"],
];

/** The section type for a key of Studio's, also for a copy ("gallery~2", lib/sectionCopies.ts). */
export const getSectionType: (key: string) => SectionType | undefined = withCopies((type) => SECTION_TYPES.find(s => s.key === type));

// All 300 templates: 10 categories × 30 sub-templates
export const BUILDER_CATEGORY_META = [
  { cat: "Business & Commerce",   icon: "Store",      color: "#e74c3c" },
  { cat: "Health & Medical",      icon: "Heart",      color: "#27ae60" },
  { cat: "Food & Beverage",       icon: "UtensilsCrossed", color: "#f39c12" },
  { cat: "Construction & Trade",  icon: "HardHat",    color: "#8e44ad" },
  { cat: "Transport & Logistics", icon: "Truck",      color: "#2980b9" },
  { cat: "Education",             icon: "GraduationCap", color: "#1abc9c" },
  { cat: "Professional Services", icon: "Briefcase",  color: "#d4a017" },
  { cat: "Agriculture & Farming", icon: "Sprout",     color: "#2e7d32" },
  { cat: "Hospitality & Tourism", icon: "Hotel",      color: "#e91e63" },
  { cat: "Beauty & Personal Care",icon: "Sparkles",   color: "#ff6f91" },
];

export const BUILDER_TEMPLATES: Record<string, string[]> = {
  "Business & Commerce":    ["Fashion & Clothing Store","Electronics & Appliances","Pharmacy & Drugstore","Supermarket & Grocery","Real Estate Agency","Auto Parts & Garage","Wholesale Supplier","Import/Export","Furniture & Decor","Bookshop & Stationery","Hardware Store","Toys & Children","Sports Equipment","Jewelry Shop","Office Supplies","Pet Shop","Printing & Branding","Music Instruments","Gas Station","Cleaning Supplies","Textile & Fabric","Baby & Maternity","Thrift Store","Chemical Supplies","Cosmetics Store","Gift Shop","Camera Rental","Luggage Store","Religious Products","Car Care Products"],
  "Health & Medical":       ["Medical Clinic","Dental Clinic","Gym & Fitness","Spa & Wellness","Mental Health","Nutrition Coaching","Veterinary Clinic","Eye Care & Optical","Physiotherapy","Diagnostic Lab","Herbal Medicine","Home Healthcare","Blood Bank","Maternity Clinic","Oncology Center","Dermatology","Pediatric Clinic","Speech Therapy","Occupational Therapy","Chiropractic","Lab Supplies","Ambulance Service","Medical Waste","Safety Training","Fertility Clinic","Sleep Clinic","Podiatry","Addiction Treatment","Medical Tourism","Public Health"],
  "Food & Beverage":        ["Catering Business","Bakery & Pastry","Coffee Shop","Juice Bar","Food Delivery","Ethiopian Restaurant","Pizza & Italian","Chinese & Asian","Lounge & Café","Ice Cream Shop","Meal Prep Service","Butcher Shop","Fish Market","Honey & Organic","Beverage Distributor","Snacks Brand","Tej & Traditional","Canteen Service","Cooking Classes","Spice Shop","Smoothie Bar","Coffee Export","Craft Brewery","Vegan Restaurant","Food Truck","Oil Distributor","Bottled Water","Ice Supply","Street Food Aggregator","Restaurant Supply"],
  "Construction & Trade":   ["Construction Company","Architect & Interior","Solar Energy","Cleaning Services","Security Services","Plumbing & Electrical","Real Estate Developer","Glass & Aluminum","Tile & Flooring","Paint Shop","Water & Sanitation","Metal Fabrication","Roofing Contractor","Generator Supply","Landscaping","Elevator Services","Pool Construction","Event Equipment","Prefab Buildings","Scaffolding","Demolition","Flooring Install","Insulation","Concrete Cutting","Surveying","Heavy Equipment","Fire Safety","Waterproofing","Waste Management","Building Inspection"],
  "Transport & Logistics":  ["Courier Service","Car Rental","Travel Agency","Moving Service","Taxi Service","Bajaj Service","Vehicle Import","Auto Body Repair","Tire Shop","Car Wash","License Assistance","Roadside Help","Vehicle Tracking","Boat Transport","Air Cargo","Bicycle Shop","Truck Stop","Fuel Transport","Livestock Transport","Refrigerated Transport","Motorcycle Parts","Car Battery","Vehicle Leasing","Auto Glass","Container Sales","Port Handling","Courier Franchise","School Bus","Tour Charter","Airport Shuttle"],
  "Education":              ["Driving School","Language School","Kindergarten","Exam Prep","Vocational Training","Music School","Art School","Sports Academy","Test Prep Center","Online Learning","Adult Literacy","Special Needs","Religious School","Study Abroad","Scholarship Info","Entrepreneurship","Public Speaking","Summer Camp","School Supply","Educational Toys","Teacher Training","Parenting Workshop","STEM Robotics","Agri Training","Nursing School","Aviation Training","Hospitality Training","Computer Training","Photography Class","Culinary School"],
  "Professional Services":  ["Law Firm","Accounting & Tax","Marketing Agency","Printing & Design","HR & Recruitment","IT Support","Architecture Firm","Engineering","Business Registration","IP Lawyer","Patent Agent","Immigration","Notary Public","Financial Advisor","Insurance","Real Estate Appraisal","Quantity Surveyor","Environmental","Translation","Virtual Assistant","Call Center","Mailing Service","Event Management","Wedding Planner","Funeral Services","Security Consulting","Graphic Design","Web Development","Data Entry","Voice Over"],
  "Agriculture & Farming":  ["Farm Producer","Agri Supplies","Veterinary Services","Coffee Farm","Flower Export","Spice Farm","Fruit Orchard","Vegetable Farm","Poultry Farm","Fish Farm","Goat & Sheep","Cattle Ranch","Beekeeping","Teff Farming","Oilseed Farming","Cereal Farming","Horticulture","Agro-Processing","Organic Certification","Farm Machinery","Irrigation","Soil Testing","Seed Multiplication","Agrochemical","Farm Software","Cooperative","Feed Mill","Vet Pharmacy","Dairy Processing","Extension Services"],
  "Hospitality & Tourism":  ["Hotel & Guesthouse","Wedding Venue","Tour Operator","Resort & Spa","Eco-Lodge","Bed & Breakfast","Hostel","Campground","Hotel Restaurant","Tourist Info","Tourist Car Rental","Cultural Guide","Bird Watching","Historical Tour","Coffee Tour","Safari Lodge","Balloon Tour","Horse Riding","Bike Tour","Photo Tour","Souvenir Shop","Travel Insurance","Visa Service","Airport Greet","Lake Cruise","Rafting","Helicopter Tour","Desert Camp","Mountain Climb","Pilgrimage Tour"],
  "Beauty & Personal Care": ["Hair Salon","Nail Studio","Bridal Services","Men's Grooming","Skin Care","Waxing Salon","Massage Therapy","Aromatherapy","Henna Art","Permanent Makeup","Lash Extensions","Barber Supply","Beauty School","Fitness Wear","Herbal Beauty","Hair Extensions","Wig Shop","Cosmetic Dentistry","Weight Loss","Tattoo Studio","Men's Salon","Personal Stylist","Image Consultant","Perfume Shop","Natural Soap","Beauty Box","Makeup Agency","Beauty Equipment","Reflexology","Body Sculpting"],
};
