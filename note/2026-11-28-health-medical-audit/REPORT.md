# Health & Medical audit — can a no-code clinic, gym, lab or vet build a real site and get booked?

**Date:** 28 Nov 2026
**Scope:** the 30 Health & Medical types (5 subcategories)
**Environment:** local stack, Chromium at 1440 and 375 px
**Same method as:** [../2026-11-27-business-commerce-audit/](../2026-11-27-business-commerce-audit/)
**Also in this folder:** [findings/](findings/) (F-001 to F-007), [research/market-and-rules.md](research/market-and-rules.md), [IMPLEMENTATION.md](IMPLEMENTATION.md)

## 1. Summary

Health businesses sell by **appointment**, and our platform can't take one. The booking button opens
"Sign in to send a service request" and sends a chat message, with no date, no time and nothing held
(F-003). That is the main gap. The Premium plan even lists "Booking & appointments" as a feature
(`backend/lib/subscriptionPlans.ts:170`).

Other findings:
- **Templates are identical.** All 30 types start from one sample (F-001). It shows shop items
  ("Starter Offer… Premium Package") and claims such as "better outcomes", "500+ customers served" and
  "24h response". The claims test doesn't check Health samples (F-002).
- **A legal risk from reviews.** Reviews are mandatory on every site, so a patient's "the doctor cured me"
  is published on a clinic's page (F-005). The Ministry of Health Directive No. 1134/2026 reportedly bans
  outcome testimonials in health advertising, websites included.
- **Smaller gaps:** search engines see a generic `LocalBusiness` (F-004), and no reminders exist (F-006).

The good news: all five sites built from scratch published, ran without page errors and fit a 375 px phone
(F-007).

## 2. Owner decisions (28 Nov 2026)

- **Reviews: service only.** Reviews on Health & Medical sites keep their stars, but describe the service
  only. Outcome wording is refused when posted and hidden on older reviews. This is to be revisited after a
  legal review of the directive.
- **Booking: no health details.** The booking form asks no health details, so the compliance position that
  "health data is not collected" stays true.
- **Scope:** build starter content, appointment booking, reminders and search data.

## 3. How real health sites work (the bar)

Sources are in [research/market-and-rules.md](research/market-and-rules.md); the reference sites are in
`note/template-reference-sites/README.md`.

| Subcategory | Real-site order | What visitors do |
|---|---|---|
| Clinics & Specialists (Mayo Clinic, Aspen Dental) | Hero with "Book" → services and prices → book a time → doctors → licence → hours → FAQ (what to bring, how to pay) → map | Pick a service and a free time on the phone, as a guest; reminder before the visit |
| Therapy & Mental Health (ATI, Talkspace) | Sessions → book → "your first session" → therapists → privacy FAQ | Book a session; privacy is visible |
| Fitness & Wellness (Equinox, PureGym) | Trial offer → membership plans → class timetable → personal training booking → coaches → hours | Join a plan, book a trial or a session |
| Labs & Supplies (Quest, Dr Lal PathLabs) | Tests with price and fasting note → book a test or home collection → accreditation → results FAQ | Book a slot, often a home collection |
| Care & Support (Banfield, AMR) | Vets: services → book a visit. Ambulance: **phone number first** | Call or book |

## 4. Gap matrix (before)

| Pattern | Our closest section | Rating | Evidence |
|---|---|---|---|
| Services with prices | `services` | ✅ | `builderSections.ts:103` |
| **Book a date and time as a guest** | `booking`: a sign-in message only | ✗ | F-003, `ShowroomView.tsx:36-110` |
| Doctors and staff | `team` | ✅ | `builderSections.ts:160` |
| Licence and accreditation | `certifications` | ✅ | `builderSections.ts:436` |
| Hours ("open now") | `hours` | ✅ | `builderSections.ts:512` |
| Membership plans | `pricing` | ✅ | `builderSections.ts:143` |
| Class timetable | `event_schedule` (text only, no capacity) | ◐ | `builderSections.ts:466` |
| Reminders | none | ✗ | F-006 |
| Reviews about the service only | reviews accept any text | ✗ | F-005 |
| Emergency number first (ambulance) | contact section can be moved up, but no template does it | ◐ | F-001 |
| Search data as a medical type | `LocalBusiness` | ✗ | F-004 |
| Results online (labs) | none, and it would hold health data | ✗ (out of scope; owner decision) | — |
| Insurance accepted | FAQ text | ◐ | — |

## 5. Scorecard

| Subcategory | Before (build / get booked) | After (see IMPLEMENTATION.md) |
|---|---|---|
| Clinics & Specialists | 2 / 1 | 4 / 4 |
| Therapy & Mental Health | 2 / 1 | 4 / 4 |
| Fitness & Wellness | 2 / 1 | 4 / 3 (class seats are not counted yet) |
| Labs & Supplies | 2 / 1 | 4 / 3 (home-collection address is a note; results are not online) |
| Care & Support | 2 / 1 | 4 / 3 (ambulance is call-first, which is right) |

## 6. Recommendations built in this batch

| Change | Fixes | Flag |
|---|---|---|
| Health starter content per type (category registry), with medical claim checks in the test | F-001, F-002 | `health_starter_content` |
| schema.org health types | F-004 | none (completes existing data) |
| Service-only reviews on health sites | F-005 | `health_service_reviews` |
| Appointment booking: services, hours, free slots, guest booking, owner calendar | F-003 | `appointment_booking` |
| Reminders about 24 hours before | F-006 | `appointment_reminders` |

**Later (owner decisions):**
- class seat counts for gyms
- staff-specific calendars
- online lab results (health data)
- insurance lists
- a legal review of the directive and of the platform's role as a publisher of health advertising
