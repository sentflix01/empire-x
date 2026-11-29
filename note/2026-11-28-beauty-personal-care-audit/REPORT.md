# Beauty & Personal Care audit — can a no-code salon, barber, nail studio, spa or beauty shop build a real site and get booked?

**Date:** 28 Nov 2026
**Scope:** the 30 Beauty & Personal Care types (5 subcategories)
**Environment:** local stack, Chromium at 1440 and 375 px
**Same method as:** [../2026-11-27-business-commerce-audit/](../2026-11-27-business-commerce-audit/), [../2026-11-28-health-medical-audit/](../2026-11-28-health-medical-audit/)
**Also in this folder:** [findings/](findings/) (F-001 to F-011), [research/market-and-rules.md](research/market-and-rules.md), [IMPLEMENTATION.md](IMPLEMENTATION.md)

**Two kinds of builder** (standing rule, `project-brain/DECISIONS.md`):
- **A. No-code owner:** a salon, barber, spa or shop owner using a template or builder sections. Implemented
  in this batch.
- **B. Skilled developer or enterprise:** its own landing page or mini app in the business feed. Planned only,
  in `docs/product/DEVELOPER_PLATFORM_PLAN.md`.

Each item below is labelled **A** or **B**.

## 1. Summary

Salons sell **a time with a person**, so the client picks the stylist, not only the hour. The Health batch
added real booking, but it has one shared calendar: no client can choose a stylist (F-003). Ethiopian salons
are paid at the salon, while our booking shows every priced visit as "waiting for your payment" in full, and
there is no deposit for long or costly visits (F-004).

Other findings:
- **Templates are generic.** All 30 types start from one generic sample: "Starter Offer… Premium Package",
  "Delivery", "After-Sales Support", and "Enterprise" plans (F-001). It also states facts on the owner's
  behalf, and the claims test skips Beauty (F-002).
- **Gaps in how salons sell:**
  - no gift cards or packages of visits (F-005)
  - service cards say "Buy Now" instead of booking (F-007)
  - search engines see a generic `LocalBusiness` (F-006)
- **Privacy and rules:**
  - the gallery and before-after editors don't remind the owner to get the client's permission for photos
    (F-008)
  - Weight Loss, Body Sculpting and Cosmetic Dentistry can publish result testimonials (F-009)
- **Before setup:** if booking isn't set up, a guest hits a sign-in wall (F-010).

The good news: all five sites published, fit a 375 px phone and showed no page errors (F-011).

## 2. Owner decisions (28 Nov 2026)

1. **Choose a stylist**, or "anyone available". Each stylist has their own services and days.
2. **Optional deposit** per service, paid directly to the business. Without one, the client pays at the salon.
3. **Strict rules for medical-adjacent types:**
   - no result claims in any Beauty sample
   - service-only reviews for Weight Loss, Body Sculpting and Cosmetic Dentistry
4. **Batch:** starter content, search data, stylist booking, deposits, gift cards and packages, and a
   portfolio with a photo-consent note.

## 3. How real beauty sites work (the bar)

Sources are in [research/market-and-rules.md](research/market-and-rules.md); the reference sites are rows
271–300 in `note/template-reference-sites/README.md`.

| Subcategory | Real-site order | What visitors do |
|---|---|---|
| Hair & Barber (TONI&GUY, Drybar, Floyd's 99) | Hero "Book" → menu with time and price → book by stylist → team → gallery → hours → products | Pick a service, a stylist, a time |
| Skin, Nails & Makeup (Olive & June, The Lash Lounge, European Wax Center) | Menu → book by artist → gallery → packages / memberships → gift cards. Bridal: enquiry with a deposit | Book; buy a package or gift card |
| Body & Wellness (Massage Envy, Hand & Stone) | Menu by length → book → packages of sessions → gift cards. Weight Loss and Body Sculpting: consultation first | Book a massage; buy a gift |
| Beauty Products (Sephora, Lush, Jo Malone) | Shop → products → gift sets → delivery | Buy (Business & Commerce checkout) |
| Style & Training (stylists, beauty schools) | Consultation packages → book a session; school: courses and intake dates | Book; enquire |

**Ethiopia:** booking happens by Telegram, WhatsApp or phone, and is paid at the salon. Published price
lists are rare (research §1).

## 4. Gap matrix (before)

| Pattern | Our closest piece | Rating | Who | Evidence |
|---|---|---|---|---|
| Menu with time and price | `services`, `pricing` | ✅ | A | `builderSections.ts` |
| Book a time as a guest | `booking` + appointments (Health batch) | ✅ once set up; sign-in wall before | A | F-010 |
| **Choose a stylist / anyone** | none | ✗ | A | F-003 |
| **Deposit / pay at the salon** | full price "awaiting payment" | ✗ | A | F-004 |
| Gift cards, packages | none | ✗ | A | F-005 |
| Service card books that service | "Buy Now" product order | ✗ | A | F-007 |
| Team with roles | `team` | ✅ (not linked to booking) | A | `builderSections.ts:160` |
| Portfolio / before-after | `gallery`, `before_after` | ◐ (no consent note) | A | F-008 |
| Reminders | 24 h reminder (Health batch) | ✅ | A | — |
| Products for sale | Business & Commerce checkout | ✅ | A | — |
| Search data as a beauty type | `LocalBusiness` | ✗ | A | F-006 |
| Reviews about service for medical-adjacent types | Health only | ✗ | A | F-009 |
| Memberships (monthly) | `pricing` text only | ◐ (later) | A | — |
| A salon chain's own booking app or brand shop in the feed | none | plan only | **B** | `DEVELOPER_PLATFORM_PLAN.md` |

## 5. Scorecard

| Subcategory | Before (build / get booked or paid) | After (see IMPLEMENTATION.md) |
|---|---|---|
| Hair & Barber | 2 / 2 | 4 / 4 (stylist, deposit, gift cards) |
| Skin, Nails & Makeup | 2 / 2 | 4 / 4 |
| Body & Wellness | 2 / 2 | 4 / 4 (packages of sessions) |
| Beauty Products | 2 / 3 (shop checkout works) | 4 / 3 (gift cards; products as before) |
| Style & Training | 2 / 2 | 4 / 3 (consultation booking; course seats not counted yet) |

## 6. Recommendations

| Change | Fixes | Who | Flag |
|---|---|---|---|
| Beauty starter content per type, claim-free, with a portfolio and a consent note | F-001, F-002, F-008 | A | `beauty_starter_content` |
| schema.org beauty types | F-006 | A | none |
| Choose a stylist, or anyone available | F-003 | A | `appointment_staff` |
| Optional deposit; pay at the salon by default | F-004 | A | `appointment_deposits` |
| Gift cards and packages | F-005 | A | `gift_cards` |
| Service cards book that service | F-007 | A | `appointment_booking` |
| Book button falls back to contact for guests | F-010 | A | `appointment_booking` |
| Service-only reviews for Weight Loss, Body Sculpting, Cosmetic Dentistry | F-009 | A | `health_service_reviews` |
| Scoped booking, staff and gift API, webhooks, embedded mini apps | — | **B** (plan only) | — |

**Later (owner decisions):**
- monthly memberships
- client photo consent kept in the platform
- online gift card redemption
- staff photos in booking
- a legal check of cosmetics advertising rules (no cosmetics claim list was found, research §3)
