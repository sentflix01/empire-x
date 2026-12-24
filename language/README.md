# Translations

Last updated: 23 December 2026

One spreadsheet per language. Each one holds every piece of text in the
Nodbusiness app, in English and in that language.

| File | Language | State |
| --- | --- | --- |
| `amharic.xlsx` | Amharic (አማርኛ) | 1,075 lines approved and live (page tours and the landing video player included); 3,548 drafts to check (showroom builder, published website, community guidelines, appeals, tracking, classes, tours, deliveries, privacy settings, Telegram and analytics included); 3 English changed; 417 empty |
| `afaan-oromo.xlsx` | Afaan Oromo (Afaan Oromoo) | English only; ready to translate |
| `tigrinya.xlsx` | Tigrinya (ትግርኛ) | English only; ready to translate |

The counts above are from 24 December 2026 (5,043 lines). Rows marked "legal text, needs legal review" in the
"Where it appears" column are the publish checklist: a legal translator should check them. The first sheet of each file,
"How to translate", always shows the current counts.

## What to approve first

Everything not approved shows in English. On 22 December 2026, 21% of the Amharic is approved. Most of the rest has a draft
that only needs a check. This order helps the most people first (`npm run language:progress` prints it):

| Order | Journey | Approved | Drafts to check |
| --- | --- | --- | --- |
| 1 | Sign up and sign in | 31% | 131 |
| 2 | Menus and shared words | 44% | 58 |
| 3 | Shop and cart | 33% | 134 |
| 4 | Orders and paying | 12% | 178 |
| 5 | Messages and notifications | 9% | 253 |
| 6 | Safety, privacy and appeals (legal review) | 0% | 255 |
| 7 | Everything else (Studio, page tours, websites) | 22% | 2,544 |

The first five are 754 drafts.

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
   the row was approved. Update the translation and approve it again.
6. Follow the **Notes** column:
   - Keep every `{{placeholder}}` exactly as written. The app puts a name,
     a number or a price there.
   - Keep `<b>` … `</b>` and `<a>` … `</a>` around the words that should be
     bold or form a link. You may move them within the sentence.
   - Rows ending in "count is exactly 1" and "every other count" are the
     singular and plural forms of the same text.
7. Use the **Glossary** sheet so key terms (Showroom, Post, Order…) are
   always translated the same way, and brand names stay as written.

The English, the IDs and "Where it appears" are locked so they cannot be
changed by accident. Filters still work: filter "Where it appears" to work
one area at a time. Keep translations about as short as the English, since
buttons and menus have little room.

Send the file back as it is (`.xlsx`).

## For developers

English lives in `frontend-next/locales/en.json`, the single source. These
workbooks are generated from it, and the approved rows are loaded back into
`frontend-next/locales/<code>.json`. Run from `frontend-next/`:

| Command | What it does |
| --- | --- |
| `npm run language:export` | Refreshes every workbook after English text changes: adds new rows, removes deleted ones, marks approved rows whose English changed, keeps all translation work. |
| `npm run language:import` | Loads the **Approved** rows into `locales/<code>.json`. It refuses rows whose placeholders or tags differ from the English, and fails if there are any. |
| `npm run language:import -- amharic` | The same, for one language. |
| `npm run language:sections` | Copies the website builder's section catalogue (`lib/builderSections.ts`: section names, field labels, placeholders, hints) into `en.json` under `builder.sections`. Run it after changing catalogue text, then `language:export` (`test/i18n/sectionText.test.ts` fails until then). |
| `npm run language:progress` | Shows how much of each journey is approved (add `-- om` or `-- ti` for the other languages). |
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
