# Translation review sheets

`am-2026-11-22.csv` holds draft Amharic for the 233 strings that were still
English in `am.json` (landing page, sign-in, onboarding, reviews, rooms,
distance filter). The drafts were machine-written and **must be checked by a
native speaker** before they ship.

`am-2026-11-25.csv` holds draft Amharic for the 89 strings of the business
type picker on Create/Edit Business and Showroom Studio's template groups
(`businessType.*`: wording, the 49 subcategory names and the 6 website
layouts). Business type names (e.g. "Dental Clinic") stay English for now.
Same review steps; apply it with the same command and this file's name.

How to review (any spreadsheet app; keep the file as UTF-8 CSV):

1. Read `english` and `amharic_draft`.
2. Set `status` to `approved` if the draft is right, or write the correct
   text in `amharic_final` and set `status` to `edited`. Leave other rows
   empty: they stay in English.
3. Keep every `{{placeholder}}` exactly as in the English.
4. From `frontend-next/`:
   `node scripts/apply-locale-review.mjs locales/review/am-2026-11-22.csv am`

The script refuses rows whose placeholders differ from the English and keys
that no longer exist. `--all-drafts` applies every draft, for a preview build
only.

`am-2026-11-28.csv` holds draft Amharic for the cart's shop checkout (Business &
Commerce audit, 2026-11-27): four new strings and two changed ones (`status`
`changed`: the current Amharic still describes buying one item at a time). Until a
native speaker approves them, the new strings show in English.
It also holds the Health & Medical service-only review wording (audit 2026-11-28:
`reviews.healthServiceHint`, `reviews.healthServicePlaceholder`,
`reviews.commentHiddenHealth`) and `cart.itemCount_one`, plus the visitor booking sheet (`appointments.*`).

`am-2026-11-29.csv` holds draft Amharic for the Beauty & Personal Care batch (audit 2026-11-28): choosing a stylist,
deposits and paying at the visit (`appointments.*`), and gift cards and packages (`gifts.*`). Same review steps.
