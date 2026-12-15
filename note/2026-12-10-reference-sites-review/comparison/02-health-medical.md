# Health & Medical: reference websites against our template

Captured 10 Dec 2026 with `scripts/capture.mjs` (desktop 1440 px and iPhone 13, home page plus up to four inner pages).
Gap key: **A** builder (no-code owner, fixed here), **B** developer plan (`docs/product/DEVELOPER_PLATFORM_PLAN.md`
§7a), **—** matches. *(search)* means both sites refused automated visits and public web search was used instead.
"Before" is the starter we had on 10 Dec; "After" is what `frontend-next/lib/healthStarterContent.ts` now gives.

## Across the category

| Seen on most sites | Before | Gap and fix |
|---|---|---|
| **Find a location** (clinic chains, labs, gyms, vets, therapy) | one map | **A** "Our branches" section in Premium for clinics, therapy, labs, gyms, vets and ambulance stations |
| **Insurance we accept / Check your coverage / self-pay** (Aspen, ATI, Talkspace, Expressable, Athletico, Quest, MSK) | one FAQ line | **A** "Insurance and payment" list (the Brands section) in Premium for clinics, therapy and labs |
| Book online, Find a doctor | booking, team | — |
| New-patient or first-visit offers (Aspen, 100% Chiropractic, Athletico "Free assessment") | none | **A** Today's offer in Dental, Chiropractic and Occupational Therapy Premium |
| Online sessions (Talkspace, Expressable, Great Speech) | FAQ asks the owner | — (booking meeting modes exist since the Professional Services audit) |
| Patient portal, results, medical records requests, pay a bill (CHOP, Quest, Labcorp, Athletico, Upperline) | none | **B** health data stays out of no-code forms |
| Symptom checker, quizzes, calculators, insurance check (CHOP, Noom, Expressable) | none | **B** |
| Donate (MD Anderson, MSK, NHS Blood) | none | **B** (the platform holds no money) |

## Type by type

| # | Type | Sites (state) | What the sites do | Before | After |
|---|---|---|---|---|---|
| 31 | Medical Clinic | Mayo Clinic, One Medical (both blocked) | *(search)* same/next-day booking, video visits, membership, find an office, insurance check | clinic pack | **A** insurance list and branches |
| 32 | Dental Clinic | Aspen Dental, mydentist (both opened) | Emergency, implants, check-up, insurance, book online, find nearest practice by postcode, FAQ | clinic pack | **A** new-patient offer, emergency FAQ, insurance, branches |
| 33 | Eye Care & Optical | Specsavers, Warby Parker (both blocked) | *(search)* book an eye test online after choosing a store, glasses by type, store finder | clinic pack with no products | **A** own pack: eye test booking, frames and lenses as items with colours, brands and insurance, branches |
| 34 | Maternity Clinic | The Portland Hospital, Cloudnine (both opened) | Find a consultant, **private maternity tour / virtual tour**, packages, find a centre | clinic pack | **A** tour video and room photos, birth-package FAQ |
| 35 | Oncology Center | MD Anderson, MSK (both opened) | Request an appointment form, new and current patients, insurance and financial help, locations, languages, clinical trials | clinic pack | **A** insurance, branches. **B** clinical trials, portal |
| 36 | Dermatology | Forefront (blocked), U.S. Dermatology Partners (opened) | Book online, find a location, find a provider, **shop online** | clinic pack | **A** skin-care products as items, branches |
| 37 | Pediatric Clinic | CHOP (opened), Boston Children's (opened, empty page) | Schedule, find a doctor, second opinion, insurance, locations | clinic pack | **A** insurance, branches |
| 38 | Fertility Clinic | CCRM, Shady Grove (both opened) | Schedule, **request a call**, find a clinic, affording care | clinic pack | **A** call-back request (no medical details), cost FAQ |
| 39 | Sleep Clinic | London Sleep Centre, Lofta (both opened) | Team, services, online store; **CPAP equipment, home sleep test** | clinic pack | **A** sleep equipment as items, home-test FAQ |
| 40 | Podiatry | Upperline, Foot & Ankle Clinic (both opened) | Find a location, insurance fees, contact form | clinic pack | **A** insurance, branches |
| 41 | Mental Health | Priory, Talkspace (both opened) | Find a location, prices, **check your insurance**, get matched, online therapy | therapy pack | **A** insurance, branches |
| 42 | Physiotherapy | ATI, Ten Health & Fitness (both opened) | Schedule care, verify insurance, find a location; Pilates timetable and prices | therapy pack | **A** insurance, branches |
| 43 | Speech Therapy | Expressable, Great Speech (both opened) | Cost estimate, insurance, online, free first call | therapy pack | **A** insurance |
| 44 | Occupational Therapy | Athletico (opened), Invo (blocked) | **Free assessment**, schedule, insurance plans, find a clinic | therapy pack | **A** first-assessment offer, insurance, branches |
| 45 | Chiropractic | The Joint, 100% Chiropractic (both opened) | Find a clinic, **plans and pricing**, new-patient special | therapy pack | **A** care plans (price list), offer, branches |
| 46 | Addiction Treatment | Hazelden (opened), AAC (blocked) | Admissions phone, start admissions, locations, insurance | therapy pack | **A** insurance, branches |
| 47 | Gym & Fitness | Equinox (opened), PureGym (opened, empty page) | Clubs, membership, classes, **book a visit**, gift cards, shop | fitness pack | **A** branches, gift cards, "Book a visit" |
| 48 | Spa & Wellness | Bathhouse, AIRE (both opened) | **Memberships, gift cards**, book now, locations | fitness pack with a class timetable | **A** own pack: passes and memberships, treatments to book, gift cards, photos, branches |
| 49 | Nutrition Coaching | Precision Nutrition, Noom (both opened) | Coaching programmes, online, get started | fitness pack with a membership and timetable | **A** own pack: programmes, how coaching works, first call. **B** calculators |
| 50 | Herbal Medicine | Mountain Rose Herbs, Traditional Medicinals (both opened) | **A shop**: teas, herbs, by benefit, cart, stores | fitness pack with a membership | **A** own pack: products with sizes, consultation booking, "ask your doctor" FAQ |
| 51 | Diagnostic Lab | Quest, Labcorp (both opened) | Find a location, make or cancel an appointment, buy your own tests, results, billing and insurance | lab pack | **A** insurance, collection points. **B** results |
| 52 | Lab Supplies | Fisher Scientific, Thomas Scientific (both blocked) | *(search)* quote request, quick order by catalogue number, business accounts | lab pack: **"Book a test"** | **A** own pack: range as items (Get Quote), price request, brands, delivery. **B** business accounts |
| 53 | Blood Bank | Red Cross (blocked), NHS Blood (opened) | Book an appointment, who can give, sign up | booking | — |
| 54 | Medical Waste | Stericycle (blocked), Daniels Health (opened) | **Request a quote**, service locations | lab pack: **"Book a test"** | **A** own pack: quote with waste types, how it works, permits |
| 55 | Home Healthcare | Home Instead (blocked), Visiting Angels (opened) | **"Where is care needed?"**, free consultation request, types of care | care pack | **A** care request (no medical details) |
| 56 | Ambulance Service | AMR, St John Ambulance (both opened) | Select a location, services by level of care, training, careers | phone first | **A** stations (branches) |
| 57 | Veterinary Clinic | Banfield, VCA (both opened) | Locations and appointments, **wellness plans**, emergency, shop | vet pack | **A** health plans (price list), emergency FAQ, branches |
| 58 | Safety Training | NSC (blocked), Astutis (opened) | Courses with prices, buy, in-company courses, exam booking | courses, booking | **A** "Training at your workplace" request |
| 59 | Medical Tourism | Bumrungrad (opened), Apollo (blocked) | Packages, languages, appointment, room prices | booking a call | **A** treatment-plan request |
| 60 | Public Health | EPHI, Africa CDC (both opened) | News, publications, emergency contacts | activities, team | — . **B** publication library |

Sources for *(search)* rows: specsavers.co.uk (book-an-eye-test, stores), fishersci.com (bulk-order quote form,
ordering with a web quote), onemedical.com (same-day).
