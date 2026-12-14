# Education audit: can a no-code kindergarten, tutor, driving school or music teacher build a real site and enrol learners?

**Date:** 9 Dec 2026
**Scope:** the 30 Education types (5 subcategories)
**Environment:** local stack, Chromium at 1440 and 375 px
**Method:** the same as the Business & Commerce, Health, Beauty, Food, Hospitality and Professional audits in `note/`
**Also in this folder:**
- [findings/](findings/) (F-001 to F-010)
- [research/market-and-rules.md](research/market-and-rules.md)
- [scripts/edu-audit-run.mjs](scripts/edu-audit-run.mjs) and its results in `evidence/run/`

**Two kinds of builder** (standing rule, `project-brain/DECISIONS.md`):
- **A. No-code owner:** a kindergarten, tutor, language, driving, vocational or music school, or a supply shop, using
  a template or builder sections. Built in this batch.
- **B. Skilled developer or enterprise:** its own learning platform (LMS), school management system or parent portal.
  Planned only, in `docs/product/DEVELOPER_PLATFORM_PLAN.md`.

## 1. Summary

Education sells **places on dated courses and lessons**: a term at a kindergarten, a six-week IELTS course, a driving
licence course, a trial piano lesson.

**What works:**
- A driving lesson (800 ETB, 10 times a day), a trial piano lesson and a free placement test are booked and confirmed.
- Licence numbers show, and course packages say "Choose package".
- All six sites fit a 375 px phone with no page errors (F-010).

**What does not:**
- **Enrolling in a dated course or class** ("Book" on a schedule row) opens a shop form, "Request to order" (F-002):
  - the course date is dropped, and the form asks for a delivery address
  - there is no student or parent field
  - the request is stored at 0.00 although the course lists 9,000 ETB
  - a free open day also needs pricing by the owner
- **Seats are typed text** (F-003): a full class still says "Book", there is no waiting list, and the seats never go
  down.
- **Kindergartens and schools cannot take an application for a child's place** (F-004). Lesson bookings cannot say
  the lesson is for a child (F-005).

**Templates:** all four types checked start from one generic shop sample ("Starter Offer / Best Value / Premium Package",
"Buy Now"). Premium adds an invented "500+" claim. No sample has course dates, fees per term or teachers (F-001).

**Search data:** every site is `LocalBusiness` (F-007).

**Rules:**
- Nothing covers children's data or photos, where a parent must consent under 16 (F-006).
- Nothing covers accreditation.
- "Get your licence in one week, no test" and "Certificate recognised everywhere" pass without a warning (F-008).

## 2. How real education sites work (the bar)

| Subcategory | Real-site order | What visitors do |
|---|---|---|
| Schools & Programs | 1. Hero "Apply for a place"<br>2. Programs by age with fees per term<br>3. Teachers<br>4. Open day<br>5. FAQ<br>6. Contact | Apply for a child (parent's details); book a visit |
| Tutoring & Exams | 1. Hero<br>2. Next courses (dates, times, seats)<br>3. Free placement test<br>4. FAQ<br>5. Contact | Enrol in an intake; book a placement test; join a waiting list |
| Vocational & Professional | 1. Hero<br>2. Courses and packages<br>3. Theory class times<br>4. Book a lesson<br>5. Licence<br>6. Contact | Enrol in a course; book lessons |
| Arts, Sports & STEM | 1. Hero "Book a trial"<br>2. Monthly lessons<br>3. Teachers<br>4. Term dates<br>5. Contact | Book a trial for a child; then a weekly time |
| Workshops & Supplies | Workshops: dates and seats. Shops: products by grade | Sign up for a workshop; buy supplies |

## 3. Gap matrix (before)

| Pattern | Our closest piece | Rating | Who | Evidence |
|---|---|---|---|---|
| Lesson and trial booking | `booking` + services (free or priced) | ✅ | A | F-010 |
| Course packages | `pricing` "Choose package" | ✅ | A | F-010 |
| Licences with numbers | `certifications` | ✅ | A | F-010 |
| **Enrol in a dated course or class** | `event_schedule` "Book" (a shop request) | ✗ | A | F-002 |
| **Class size, seats left, waiting list** | free-text "seats" | ✗ | A | F-003 |
| **Apply for a child's place** | none | ✗ | A | F-004 |
| Learner's name when a parent books | none | ✗ | A | F-005 |
| Children's data and photos guidance | general client-photo reminder | ◐ | A | F-006 |
| Starter content per type | one generic shop sample | ✗ | A | F-001 |
| schema.org schools and courses | `LocalBusiness` | ✗ | A | F-007 |
| Exam, licence and accreditation promises | general "guarantee" rule only | ◐ | A | F-008 |
| Suggested sections | hero, services, schedule, features, contact | ◐ | A | F-009 |
| Weekly recurring lesson slot | one-off booking only | ✗ | A (later) | `music` run |
| Hosted video courses, quizzes, progress, certificates (LMS) | none | plan only | **B** | `DEVELOPER_PLATFORM_PLAN.md` |
| Grades, attendance, report cards, timetables, parent portal, fee invoices | none | plan only | **B** | `DEVELOPER_PLATFORM_PLAN.md` |

## 4. Scorecard (before)

Each pair of scores is "build a site / enrol a learner online", each out of 4.

| Subcategory | Before |
|---|---|
| Schools & Programs | 2 / 0 (no application; open day is a priced request) |
| Tutoring & Exams | 2 / 2 (placement test books; course enrolment is a shop request) |
| Vocational & Professional | 2 / 3 (lessons book; theory classes are a shop request) |
| Arts, Sports & STEM | 2 / 2 (trial books; no learner name, no weekly slot) |
| Workshops & Supplies | 2 / 2 (supplies sell; workshops are a shop request) |

## 5. Recommendations

| Change | Fixes | Who |
|---|---|---|
| Education starter content for all 30 types: programs and fees, intakes, teachers, open day, FAQ; no invented numbers | F-001 | A |
| **Enrol on schedule rows:** an enrolment form showing the course and date, with the learner's name and, for children, a parent or guardian. Stored in Orders as an enrolment at the listed price (the owner confirms and the learner pays as for other orders); a free event is a sign-up. | F-002 | A |
| **Class size counted on the server:** seats left go down with each enrolment; "Full · join the waiting list"; the owner offers a freed place | F-003 | A |
| **"Apply for a place" section:** child's first name, date of birth, program, start term, parent's details and consent; stored in Orders as an application | F-004 | A |
| "Who is the lesson for?" (me or my child: first name and age) on Education bookings | F-005 | A |
| "Education" publish topic and guide page: children's data and photos, accreditation, fees and refunds, exam promises; Education wording warnings | F-006, F-008 | A |
| schema.org types for all 30, and courses as `Course` | F-007 | A |
| Suggested sections updated | F-009 | A |
| Weekly recurring lessons | — | A, later (needs owner decision) |
| LMS (video lessons, quizzes, certificates), school management and parent portal | — | **B** (plan only) |

## 6. Questions for the owner

1. **Course enrolment:** an enrolment form at the listed price that the owner confirms before payment (recommended),
   immediate payment, or keep "Request to order"?
2. **Class size and waiting list:** count seats on the server with a waiting list (recommended), or keep seats as text?
3. **Children:** an "Apply for a place" form for schools (child's first name, date of birth, program, start term,
   parent's details and consent) and a "for my child" option on lesson bookings (recommended)? Should we also ask for
   any medical or allergy notes? Not recommended: it is sensitive data, so we would leave it to the school's own
   intake.
4. **Batch:** which of these go in?
   - starter content and search data
   - the Education topic and warnings
   - suggested sections
   - weekly recurring lessons (or leave them for later)

## 7. Owner decisions (9 Dec 2026)

1. **Course enrolment:** "Enrol" on a schedule row opens a form showing the course and its start date. It asks for
   the learner's name and, for children, a parent or guardian, and it keeps the listed price. It lands in Orders as an
   enrolment; the owner confirms it and the learner then pays as for other orders. A free event is a sign-up.
2. **Class size:** the owner sets a class size and the server counts enrolments. Seats left go down, and a full class
   shows "Full · join the waiting list"; the owner can offer a freed place.
3. **Children:** an "Apply for a place" form for schools asks for:
   - the child's first name, date of birth, program and start term
   - the parent's details and consent

   It lands in Orders as an application. Lesson bookings get "for me / for my child (first name, age)". There are no
   medical or allergy notes; those stay with the school's own intake.
4. **Also in this batch:**
   - starter content for all 30 types and search data
   - the Education publish topic, guide page and wording warnings
   - updated suggested sections
   - weekly recurring lessons: the same weekly time for a term

## 8. After (9 Dec 2026)

Built for builder A as decided above. Details and the after-run are in [IMPLEMENTATION.md](IMPLEMENTATION.md)
(`evidence/after/`).

| Subcategory | Before | After |
|---|---|---|
| Schools & Programs | 2 / 0 | 4 / 3 (application and open-day sign-up; places are confirmed by the school) |
| Tutoring & Exams | 2 / 2 | 4 / 4 (enrol with places left and a waiting list; placement test for a child) |
| Vocational & Professional | 2 / 3 | 4 / 4 (theory classes enrol; lessons for a learner) |
| Arts, Sports & STEM | 2 / 2 | 4 / 4 (trial for a child; the same weekly time for a term) |
| Workshops & Supplies | 2 / 2 | 4 / 3 (workshops enrol at the listed price; supply shops unchanged) |

**Still open:**
- Typed schedule rows do not count seats; only Classes do.
- Other categories keep "Book" on schedule rows.
- A lawyer's review of `/guide/education`.
- How long a child's details are kept in Orders.

Builder B (LMS, school management, parent portal, fee instalments) is planned in
`docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a.
