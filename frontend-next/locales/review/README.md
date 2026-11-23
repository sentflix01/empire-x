# Translation review sheets

`am-2026-11-22.csv` holds draft Amharic for the 233 strings that were still
English in `am.json` (landing page, sign-in, onboarding, reviews, rooms,
distance filter). The drafts were machine-written and **must be checked by a
native speaker** before they ship.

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
