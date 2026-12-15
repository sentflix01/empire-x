# What was built and how it was checked (28 Nov 2026)

Owner answers (28 Nov 2026):
- service-only reviews
- no health details in booking
- build everything recommended

The decision record is in `project-brain/DECISIONS.md` ("Health & Medical: service-only reviews, appointment booking
without health details").

## Findings and fixes

| Finding | Fix | Flag | Before → after (local run) |
|---|---|---|---|
| F-001: one identical sample for all 30 types | Health starter content per type (`frontend-next/lib/healthStarterContent.ts`) through a category registry (`lib/starterContent.ts`) | `health_starter_content` | 1 distinct sample → 30 (test). Dental Starter showed "Starter Offer… Premium Package" → "Dental check-up, Scaling and polishing, Filling" |
| F-002: outcome and invented claims; the claims test skipped Health | No claims in Health samples. `HEALTH_CLAIMS` patterns (cure, heal, best, first choice, expert, better outcomes, guaranteed…) applied to all 60 Health samples | same | "better outcomes", "500+ customers" → none (test) |
| F-003: booking was a sign-in-only message | Bookable services, booking hours, closed times, free slots, guest booking with a lock and recount, owner setup on Edit Business, Attended / No-show / Cancel (`migrate105`, `lib/slotAvailability.ts`, `routes/businessAppointments.ts`, `components/appointments/*`) | `appointment_booking` | Guest had to sign in and send a message (5 of 5 sites) → guest picks a day and a free time and books (5 of 5) |
| F-004: generic search data | MedicalClinic, Dentist, Optician, DiagnosticLab, HealthClub, DaySpa, VeterinaryCare, EmergencyService… for all 30 types | none | `LocalBusiness` on all 5 → MedicalClinic (clinic, physio), HealthClub (gym), DiagnosticLab (lab), VeterinaryCare (vet) |
| F-005: reviews could publish outcome testimonials | Service-only reviews: a prompt in the form, outcome wording refused (422 `HEALTH_OUTCOME_REVIEW`), older ones hidden, stars kept (`backend/lib/healthReviews.ts`) | `health_service_reviews` | "The doctor cured my back pain": published → refused (DB test) |
| F-006: no reminders | Reminder about 24 hours before, once, by email and in-app/Telegram; `appointment-reminders` internal job and workflow | `appointment_reminders` | none → one per booking (DB test) |

## After-run (`HEALTH_AFTER=1 scripts/health-audit-run.mjs`, `evidence/after/`)

Five sites built from builder sections on the local stack (clinic, physio, gym, lab, vet), plus three Studio
templates. Screenshots and `results.json` are in `evidence/after/`; the before-run is in `evidence/run/`.

| Check | Before | After |
|---|---|---|
| Dental, Gym and Ambulance Starter templates show "Starter Offer / Best Value / Premium Package" | yes | no |
| Starter templates show the invented "500+ customers served" | yes | no |
| Owner adds a bookable service / saves booking hours | no such feature | 201 / 200 on all 5 |
| Search data type | `LocalBusiness` on all 5 | MedicalClinic ×2, HealthClub, DiagnosticLab, VeterinaryCare |
| Guest must sign in to book | yes (5 of 5) | no (0 of 5) |
| Free times listed | none | yes on all 5 |
| Booking form warns "don't include medical details" | no form | yes on all 5 |
| Guest booking placed, with private link and reminder note (`clinic-booked-1440.png`) | no | yes on all 5 |
| Page errors / sideways scroll at 375 px | 0 / none | 0 / none |

The script's "date and time picker offered" check reads `false` on all 5. It is measured as soon as the sheet opens,
on today's date. Today had no free times left (the test hours end before the run time, or the day is closed), so
the free-time list was not shown yet; the day buttons (`slot-day`) were. The script then moves to the next day, finds
free times and books, which the rows above record. The screenshots `*-book-1440.png` show the day picker. The check
is kept as recorded rather than edited after the fact. The script now counts the day buttons as the date
picker; a re-run on 28 Nov reads `true` on all 5.

## Checks run

| Gate | Result |
|---|---|
| Frontend lint (including colour tokens), `tsc` | pass |
| Frontend Vitest | 138 files, 1,239 tests pass |
| Frontend production build and `check:css` | pass |
| Backend `tsc` and unit tests | 124 suites, 1,005 tests pass |
| Backend `test:db` (local Postgres) | 58 suites, 468 tests pass, including two guests racing for one slot (one 201, one 409) |
| `migrate105` applied, then `--rerun` | idempotent |

## Follow-up fixes (28 Nov, before the next category)

- The Next.js "1 Issue" badge on every site page was a hydration mismatch: the bottom bar's "Sign In" link
  read `window.location` while rendering, so the server sent `/login?return=` and the browser
  `/login?return=/showroom/…`. It now uses `usePathname()` (`views/ShowroomView.tsx`). Re-checked: no issue.
- The visitor booking sheet is translatable (`appointments.*` in `locales/en.json`), like the room booking sheet.
  Amharic drafts for it and for the service-only review wording are in
  `frontend-next/locales/review/am-2026-11-28.csv`, awaiting a native speaker.
- Booking on the business page (not only the website) was checked: it opens the same day and time picker.
- Dependency alerts (moderate, test and lint tools only) patched.

## Still open for the owner

- A legal review of Directive 1134/2026 and the platform's role as the publisher.
- **Health privacy:** a booking at a health business can reveal health information, and orders have no retention
  period yet. Decide one with a data-protection review (noted in `docs/compliance/ETHIOPIA_DATA_PROTECTION.md`).
- Later batches: class seat counts and timetables linked to booking, insurance lists, online lab results (health
  data). Staff calendars (choose a doctor) were built in the Beauty & Personal Care batch (flag `appointment_staff`) and
  work for clinics too.
- The booking section is a Premium section, as before (the plan list says "Booking & appointments" is Premium). Free
  and Normal clinics can list services but need Premium to show the booking button. Decide whether to change that.
