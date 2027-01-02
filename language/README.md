# Translations

Last updated: 2 January 2027

One spreadsheet per language. Each one holds every piece of text in the
Nodbusiness app, in English and in that language.

| File | Language | State |
| --- | --- | --- |
| `amharic.xlsx` | Amharic (አማርኛ) | 3,078 lines approved and live (the menus, the language picker, part of the page tours, the landing video player, the booking confirmation notices, the Privacy & Security page, the delete-account window, the Account settings page with two-factor sign-in and "My location", Account standing, the appeal page and the sign-in code step, sign in, create account, the first name screen and the password pages, the invite-friends page, Messages, notifications, and the business profile with its Edit form, Posts and About, certificates, earned rewards and the readiness checklist, all business type names, deleting a business, and gift cards included); 3,277 drafts to check (showroom builder, its design options and history, the plan and billing page, published website and all its sections included); 174 English changed (mostly page tours rewritten on 30 December); 373 empty |
| `afaan-oromo.xlsx` | Afaan Oromo (Afaan Oromoo) | English only; ready to translate |
| `tigrinya.xlsx` | Tigrinya (ትግርኛ) | English only; ready to translate |

The counts above are from 2 January 2027 (6,902 lines). Rows marked "legal text, needs legal review" in the
"Where it appears" column are the publish checklist: a legal translator should check them. The first sheet of each file,
"How to translate", always shows the current counts.

## For translators

Open the file in Excel or LibreOffice. Google Sheets works too, but upload
and download it as `.xlsx`.

1. Open the **Translations** sheet. Each row is one piece of text in the app.
2. Read **Where it appears** and **English**, then type or correct the text
   in the yellow language column.
3. When a row is right, set **Status** to **Approved**. Only approved rows
   appear in the app; everything else stays in English, so a half-finished
   file never breaks anything.
4. **Draft - please check** rows already hold a first draft. Correct it if
   needed, then approve it.
5. **English changed - please check** means the English was edited after
   the row was approved or drafted. Update the translation and approve it.
6. Follow the **Notes** column:
   - Keep every `{{placeholder}}` exactly as written. The app puts a name,
     a number or a price there.
   - Keep `<b>` … `</b>` and `<a>` … `</a>` around the words that should be
     bold or form a link. You may move them within the sentence.
   - Rows ending in "count is exactly 1" and "every other count" are the
     singular and plural forms of the same text.
   - Do not worry about spaces at the start or end of a text. The tools give
     the translation the same ones as the English.
7. Use the **Glossary** sheet so key terms (Showroom, Post, Order…) are
   always translated the same way, and brand names stay as written.

The English, the IDs and "Where it appears" are locked so they cannot be
changed by accident. Filters still work: filter "Where it appears" to work
one area at a time. Keep translations about as short as the English, since
buttons and menus have little room.

Send the file back as it is (`.xlsx`).

## For developers

The emails about orders are not in the workbooks: the server writes them in both languages from
`backend/lib/orderEmails.ts` and `backend/lib/giftEmails.ts` (customers) and `backend/lib/sellerEmails.ts` (sellers).
Notifications are the same: `backend/lib/notices.ts` and, about orders, `backend/lib/orderNotices.ts`.

English lives in `frontend-next/locales/en.json`, the single source. These
workbooks are generated from it, and the approved rows are loaded back into
`frontend-next/locales/<code>.json`. Run from `frontend-next/`:

| Command | What it does |
| --- | --- |
| `npm run language:export` | Refreshes every workbook after English text changes: adds new rows, removes deleted ones, marks approved rows and drafts whose English changed, keeps all translation work. |
| `npm run language:import` | Loads the **Approved** rows into `locales/<code>.json` (for Amharic also into `backend/lib/businessNamesAmharic.ts`, which the main Search uses). It refuses rows whose placeholders or tags differ from the English, and fails if there are any. |
| `npm run language:import -- amharic` | The same, for one language. |
| `npm run language:sections` | Copies the website builder's section catalogue (`lib/builderSections.ts`: section names, field labels, placeholders, hints) into `en.json` under `builder.sections`. Run it after changing catalogue text, then `language:export` (`test/i18n/sectionText.test.ts` fails until then). |
| `npm run language:check` | Checks that the workbooks match `en.json` and the locale files (also enforced by `test/i18n/languageWorkbooks.test.ts`). |

When you add or change English text, run `language:export` in the same pull
request. CI fails if a workbook is out of date.

When a returned workbook comes in:

1. Replace the file in `language/`.
2. Run `language:import` and fix any refused rows with the translator.
3. Run the tests, then open a pull request.

Afaan Oromo and Tigrinya load into `locales/om.json` and `locales/ti.json`
once they have approved rows. The app shows them only after the language is
switched on in `frontend-next/lib/i18n.ts`, which should happen once a
language is mostly translated. Until then, choosing it keeps the app in
English.
