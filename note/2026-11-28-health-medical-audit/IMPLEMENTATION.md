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
| F-003: booking was a sign-in-only message | Bookable services, booking hours, closed times, free slots, guest booking with a lock and recount, owner setup on Edit Business, Attended / No-show / Cancel (`migrate94`, `lib/slotAvailability.ts`, `routes/businessAppointments.ts`, `components/appointments/*`) | `appointment_booking` | see after-run below |
| F-004: generic search data | MedicalClinic, Dentist, Optician, DiagnosticLab, HealthClub, DaySpa, VeterinaryCare, EmergencyService… for all 30 types | none | `LocalBusiness` → see after-run |
| F-005: reviews could publish outcome testimonials | Service-only reviews: a prompt in the form, outcome wording refused (422 `HEALTH_OUTCOME_REVIEW`), older ones hidden, stars kept (`backend/lib/healthReviews.ts`) | `health_service_reviews` | "The doctor cured my back pain": published → refused (DB test) |
| F-006: no reminders | Reminder about 24 hours before, once, by email and in-app/Telegram; `appointment-reminders` internal job and workflow | `appointment_reminders` | none → one per booking (DB test) |

## After-run (`HEALTH_AFTER=1 scripts/health-audit-run.mjs`, `evidence/after/`)

(Filled in from `evidence/after/results.json` below.)

## Checks run

| Gate | Result |
|---|---|
| Frontend lint (including colour tokens), `tsc` | pass |
| Frontend Vitest | 138 files, 1,239 tests pass |
| Frontend production build and `check:css` | pass |
| Backend `tsc` and unit tests | 124 suites, 1,005 tests pass |
| Backend `test:db` (local Postgres) | 58 suites, 468 tests pass, including two guests racing for one slot (one 201, one 409) |
| `migrate94` applied, then `--rerun` | idempotent |

## Still open for the owner

- A legal review of Directive 1134/2026 and the platform's role as the publisher.
- **Health privacy:** a booking at a health business can reveal health information, and orders have no retention
  period yet. Decide one with a data-protection review (noted in `docs/compliance/ETHIOPIA_DATA_PROTECTION.md`).
- Later batches: class seat counts and timetables linked to booking, staff calendars, insurance lists, online lab
  results (health data).
- The booking section is a Premium section, as before (the plan list says "Booking & appointments" is Premium). Free
  and Normal clinics can list services but need Premium to show the booking button. Decide whether to change that.
