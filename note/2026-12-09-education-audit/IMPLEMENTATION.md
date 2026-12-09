# What was built and how it was checked (9 Dec 2026)

Owner answers (9 Dec 2026):
- course enrolment: "Enrol, owner confirms"
- class size: "Count seats + waiting list"
- children: "Apply form + 'for my child'", with no medical or allergy notes
- also in the batch: starter content and search data, the Education topic and warnings, suggested sections, weekly
  recurring lessons

English only (translation set aside by the owner). Decision record: `project-brain/DECISIONS.md`, "Education:
enrolments with class sizes and a waiting list, school applications, learners, weekly lessons".

**A** = no-code owner, built here. **B** = skilled developer or enterprise, planned only in
`docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.

## Findings and fixes

| Finding | Who | Fix | Flag | Before → after |
|---|---|---|---|---|
| F-001: one generic shop sample for all 30 types | A | Starter content per type (`frontend-next/lib/educationStarterContent.ts`): schools start with programs and fees per term, "Apply for a place" and open days; tutoring, vocational and arts schools with courses, next courses and a booking for a placement test, trial or lesson; licences for kindergartens, driving and nursing schools; supply shops with products. Teachers and an FAQ (with a photo rule for children's schools) in Premium. ETB only, no invented numbers | `education_starter_content` | Generic "Starter Offer / Best Value / Premium Package" on 8 of 8 samples → 0 of 8; "500+" on 4 → 0 |
| F-002: "Book" on a course row opens a shop form | A | "Enrol" on schedule rows of Education sites (`POST /api/direct-orders/enrolments`): the form shows the course and its date, asks for the learner (me or my child) and contact details, with no delivery address. Stored as an `enrolment` at the listed price; the owner confirms, then the learner pays as for other orders. A free row is a sign-up, confirmed at once | `class_enrolment` | "Request to order" with an address, stored at 0.00 on 4 of 4 sites → "Enrol" or "Sign up", stored as `enrolment` with the date and the listed price (e.g. 9,000.00, 600.00) |
| F-003: seats are typed text | A | Classes (migrate100, `/api/businesses/:id/classes`, owner page "Classes"): a start date, days and times, a class size and a price or free. The server counts seats; a full class shows "Full · join the waiting list"; the owner offers a freed place ("Offer the place", refused while the class is still full). New "Classes" section (Premium) | `class_enrolment` | No count, "Book" on a full row → places left shown, waiting list stored, offer refused with 409 `CLASS_FULL` until the class is bigger, then 200 |
| F-004: no application for a child's place | A | "Apply for a place" section (Freemium, `school_application`, `POST /api/direct-orders/school-application`): program, start, the child's first name and date of birth, the parent's details and consent. Stored as an `admission` with no price; the owner answers "No place available" or contacts the parent; unanswered it closes after 60 days. No medical or allergy notes | `school_applications` | None → stored "admission · Liya · born 2022 · September 2027 · consent true" |
| F-005: bookings cannot say the lesson is for a child | A | "For me / For my child" on bookings of teaching types: the child's first name, an optional age and the parent's consent | `learner_details` | Not asked → "for Liya" on 3 of 3 bookings |
| F-006: nothing on children's data and photos | A | Publish topic "Schools, courses and children" (`education`) for teaching types, school applications and classes; guide page `/guide/education` (draft, awaiting legal review); consent asked on every child's details; the photo rule in the Premium FAQ | `publish_acknowledgements` | General photo reminder only → topic asked on 5 of 5 teaching sites (not the supply shop) |
| F-007: generic search data | A | schema.org types for the 30 types (`lib/sharePreview.ts`): Preschool, School, DrivingSchool, CollegeOrUniversity, SportsActivityLocation, EducationalOrganization, Store, ToyStore, ProfessionalService; up to 20 upcoming classes as `Course` (no seat counts) | none | `LocalBusiness` on 6 of 6 → Preschool, EducationalOrganization (3), DrivingSchool, Store; courses listed with start dates |
| F-008: exam and licence promises pass | A | Education wording warnings: a guaranteed pass, band or licence, "licence in one week", "no test", "recognised everywhere", "government-accredited" | `publish_acknowledgements` | "Get your licence in one week, no test" and "Certificate recognised everywhere" passed → warned |
| F-009: suggested sections | A | Education defaults: hero, classes, services, apply for a place, schedule, team, booking, licences, FAQ, contact | none | Updated |
| Weekly lessons (owner extra) | A | A service may allow the same weekly time for 2 to 12 weeks (`weekly_max_weeks`; 16 before the sixth review, which found weeks past 90 days could never be booked); every week must be free or nothing is booked; one order per week, linked by `series_id`. Not with deposits or free services | `weekly_lessons` | One-off only → 4 lessons stored "week 1 of 4" to "week 4 of 4" |
| F-010: lesson booking, packages, licences, phone layout work | A | Kept; checked again | — | Still works; 0 page errors and no sideways scroll at 375 px on 6 of 6 sites |
| LMS (video lessons, quizzes, certificates), school management (grades, attendance, report cards, timetables), parent portal, fee invoices with instalments | **B** | Plan only | — | `DEVELOPER_PLATFORM_PLAN.md` §7a |

## After-run (`EDU_AFTER=1 scripts/edu-audit-run.mjs`, `evidence/after/`, 9 Dec 2026, 178 checks)

| Check | Before | After |
|---|---|---|
| Templates show generic offers | yes (8 of 8) | no (0 of 8) |
| Templates show "500+" | 4 of 8 | 0 of 8 |
| Templates have course dates or intakes | 0 of 8 | 8 of 8 |
| Templates say "per term", "/ month" or "per course" | 0 of 8 | 2 of 8 (see notes) |
| Templates have an enrol or apply action | 8 of 8 (hero only) | 8 of 8 |
| Premium templates name teachers | 0 of 4 | 3 of 4 (see notes) |
| Schedule row button | "Book" (4 of 4) | "Enrol" or "Sign up" (4 of 4) |
| Enrol form shows the date, asks for the learner and a parent, no address | no | yes (4 of 4) |
| Enrolment stored | `service`, 0.00 | `enrolment`, listed price, "for Liya" |
| Places left and waiting list (Classes) | no | "Full · 12 places left"; waiting list stored |
| Offer a place while full / after making the class bigger | — | 409 `CLASS_FULL` / 200, off the waiting list |
| A parent applies for a place | no | yes, stored as `admission` with consent |
| Bookings ask who the lesson is for | no | yes (3 of 3) |
| Weekly lessons | no | 4-week series stored |
| Education wording warnings | 2 of 4 phrases | 4 of 4 |
| Education publish topic | — | 5 teaching sites; not the supply shop |
| Search data type | `LocalBusiness` (6 of 6) | Preschool, EducationalOrganization (3), DrivingSchool, Store |
| Courses in search data | — | 2 with start dates |
| Page errors / sideways scroll at 375 px | 0 / none | 0 / none |

Notes on the evidence:
- "Includes fees per term, month or course" stays false for the Language School, Driving School and Summer Camp
  samples: their prices are whole-course prices ("3,500 ETB"), with the length in the description ("Eight weeks,
  twice a week"). The check looks for "per term", "/ month" or "per course". Kindergartens and arts schools show
  "/ term" or "/ month".
- "Teachers" stays false for Summer Camp Premium: its team is titled "Our camp leaders", which the check's word list
  does not include.
- The Kindergarten Starter has no FAQ (five Freemium sections at most), so its photo rule is in Premium only; the
  `education` topic and the guide cover photos on every plan.
- "A full class (0 seats) still offers enrolment" is still true for **typed schedule rows**: seats are counted only
  for Classes. Owners who need a count use the Classes section; the row text stays as typed.
- "Placement test: times offered in a day" depends on the hour of the run (1 before, 20 after).
- The before-mode label check for "Name" matched "Child's first name"; the after-run uses exact labels.

## Gates (9 Dec 2026)

- Frontend: lint, `tsc --noEmit`, Vitest 150 files / 2,182 tests, production build, `check:css`.
- Backend: `tsc --noEmit`, Jest 127 suites / 1,056 tests, DB tests 67 suites / 541 tests (with
  `education.db.test.js` and `educationBookings.db.test.js`), `npm run docs:api`; migrate100 ran again without change.
- Findings: `scripts/validate-findings.mjs`, 10 valid.

## Open for the owner

- A lawyer's review of the guide page `/guide/education` (draft), and of the Education and Training Authority and
  transport authority references.
- How long enrolments, waiting lists and school applications are kept in Orders, with a child's name and date of
  birth (PDPP 1321/2024).
- Whether typed schedule rows should also count seats, or point owners to Classes.
- Other categories keep "Book" on schedule rows (a shop request); the next reviews decide per category.
