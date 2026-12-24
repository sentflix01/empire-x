# Nodbusiness — Localization & Internationalization Strategy

> How Nodbusiness supports multiple languages, currencies, and regional contexts.
> i18n (internationalization) is built into the platform from day one — not retrofitted later.
> Last updated: 2026-12-22 (how much Amharic people see: 21% approved; order to approve in `language/README.md`, NB-074); 2026-12-21

---

## Acronyms Used in This Document

| Acronym | Full Form |
|---------|-----------|
| i18n | Internationalization — designing software to support multiple languages/regions |
| l10n | Localization — adapting content for a specific locale |
| RTL | Right-to-Left — text direction for Arabic, Hebrew, Persian |
| LTR | Left-to-Right — standard text direction for English, Amharic |
| ISO | International Organization for Standardization |
| UTC | Coordinated Universal Time |
| API | Application Programming Interface |
| UI | User Interface |
| UX | User Experience |

---

## 1. Supported Languages (Current + Planned)

| Language | Code | Status | Priority | Notes |
|---------|------|--------|---------|-------|
| English | `en` | ✅ Live | P0 — Primary | Global default |
| Amharic | `am` | 🔄 In progress | P1 — High | Ethiopia reference market |
| Swahili | `sw` | 📅 Planned | P2 | Kenya + Tanzania expansion |
| Arabic | `ar` | 📅 Planned | P2 | Gulf + North Africa |
| French | `fr` | 📅 Planned | P3 | Francophone Africa |
| Hindi | `hi` | 📅 Planned | P3 | India expansion |
| Portuguese | `pt` | 📅 Planned | P3 | Brazil, Mozambique, Angola |
| Hausa | `ha` | 📅 Planned | P3 | Nigeria, Niger, Cameroon |

---

## 2. Currency Support

Nodbusiness displays prices in the user's preferred currency where possible.

| Currency | Code | Status | Region |
|---------|------|--------|--------|
| US Dollar | USD | ✅ Live | Global default |
| Ethiopian Birr | ETB | ✅ Live | Reference market |
| Kenyan Shilling | KES | 📅 Planned | Kenya |
| Nigerian Naira | NGN | 📅 Planned | Nigeria |
| Ghanaian Cedi | GHS | 📅 Planned | Ghana |
| British Pound | GBP | 📅 Planned | UK diaspora |
| Euro | EUR | 📅 Planned | EU diaspora |
| UAE Dirham | AED | 📅 Planned | Gulf market |
| Indian Rupee | INR | 📅 Planned | India expansion |

**Implementation:**
- Exchange rates fetched from a public API daily and cached in Redis
- **Prices are stored and settled in ETB only** (the ledger currency — see
  `architecture/CURRENCY_AND_COMMISSION.md`); multi-currency display is a planned layer that
  never changes stored amounts
- Display currency converted on the frontend per user preference once that layer ships
- Sellers set prices in ETB today

---

## 3. Translation Workflow

### File Structure
All translation strings live in `frontend-next/locales/`:
```text
locales/
  en.json   ← English (complete; the fallback)
  am.json   ← Amharic (partial)
  fr.json   ← French
  sw.json   ← Swahili
```
Each file is one flat-namespace JSON object with nested keys (for example `nav.home`).

### Adding a New Translation

1. Add the English string to `locales/en.json`
2. Add translation key to all active locale files
3. Use the `t()` function from `i18next` in the component:
   ```typescript
   const { t } = useTranslation();   // react-i18next, no namespace argument
   <p>{t('product.add_to_cart')}</p>
   ```
4. If Amharic or other locale string is not yet translated, it falls back to English automatically

### Each page loads only its own English
`locales/en.json` is the one file to edit. `npm run language:split` (also run by `language:export`) writes from it
`locales/en/core.json`, which every page gets, and one file per larger group with a small module in `lib/english/`
(both generated; do not edit). A file that uses keys of a group imports that module:
```typescript
import '@/lib/english/orders';   // this file uses t('orders.…')
```
`node scripts/language/englishImports.mjs --fix` adds missing imports. `test/i18n/englishSplit.test.ts` fails when the
files are out of date or an import is missing. If one still slips through, the browser fetches the whole English file
once and redraws, so people never stay on raw keys. After a merge conflict in the generated files, run the split again.

### No new hard-coded English
`frontend-next/test/i18n/hardcodedEnglish.test.ts` counts the English words written straight into components and
views, and compares them with `hardcodedEnglish.baseline.json` (150 files, 1,407 pieces of text on 2026-12-21).
A file may only go down. After moving text out of a file, lower its number with
`UPDATE_HARDCODED_ENGLISH=1 npx vitest run test/i18n/hardcodedEnglish.test.ts`. The remaining files, and the seller
guide, are TD-035.

### Translation Process
```text
Developer adds the English string to locales/en.json
    ↓
npm run language:export   (same pull request; updates language/<language>.xlsx)
    ↓
Translator fills in the workbook row and marks it Approved
    ↓
npm run language:import   (loads Approved rows into locales/<code>.json;
                           rejects rows whose {{placeholders}} or tags differ)
    ↓
PR reviewed; CI test languageWorkbooks.test.ts keeps workbooks and locales in step
```
Guide: `language/README.md`; decision: `project-brain/DECISIONS.md` (2026-12-04).

---

## 4. Date, Time, and Number Formatting

```typescript
// Use Intl.DateTimeFormat for locale-aware date formatting
const date = new Intl.DateTimeFormat(userLocale, {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
}).format(new Date(order.created_at));

// Use Intl.NumberFormat for currency
const price = new Intl.NumberFormat(userLocale, {
  style: 'currency',
  currency: userCurrency,
}).format(product.price);   // stored ETB amount; no conversion (see §2)
```

**Key rules:**
- All dates stored in UTC in the database
- All dates displayed in the user's local timezone
- Prices are stored and settled in ETB (see the currency section above); there is no USD base price or `price_usd` column

---

## 5. RTL Support

For Arabic (and future Hebrew/Persian support):

```typescript
// In app/layout.tsx, set dir attribute based on locale
<html lang={locale} dir={isRTL(locale) ? 'rtl' : 'ltr'}>

// In Tailwind, use logical properties
// Instead of: ml-4, mr-4, pl-4, pr-4
// Use: ms-4, me-4, ps-4, pe-4 (margin/padding start/end)
```

RTL languages require:
- Mirrored layout (sidebar on right, icons flipped)
- Correct text alignment
- RTL-aware icon selection
- Testing with actual RTL content (not just `dir="rtl"`)

---

## 6. Ethiopian Context (Reference Market Detail)

Amharic support specifics:
- **Character set:** Ethiopic script (Ge'ez), unique Unicode block U+1200–U+137F
- ~~**Font:** Noto Serif Ethiopic or similar (ensure it's loaded for Amharic users)~~
- **Font (21 Dec 2026, audit NB-339, Proposed):** Noto Sans Ethiopic, loaded with `next/font/google` in
  `frontend-next/app/layout.tsx` (ethiopic subset, `display: swap`, not preloaded) and listed after Inter in the body
  font stack (`app/globals.css`). Its `unicode-range` means a browser downloads it only for a page that shows Ethiopic
  text, in any language setting (for example an Amharic business name on an English page). Elements with Tailwind's
  `font-sans` use the system stack instead. Guarded by `test/i18n/ethiopicFont.test.ts`.
- **Text direction:** Left-to-right (same as English)
- **Number system:** Users are familiar with Western Arabic numerals (0–9)
- **Date format:** Ethiopian calendar (EC) uses different epoch; display both EC and Gregorian where possible
- **Phone format:** +251 country code; 9-digit numbers after country code

---

## 7. Testing Localization

```bash
# Test Amharic locale locally
NEXT_PUBLIC_DEFAULT_LOCALE=am npm run dev

# Check for missing translation keys
# Check that locale files match the approved rows in language/*.xlsx
npm run language:check
```

**Manual testing checklist:**
- [ ] All UI text visible in Amharic without overflow or clipping
- [ ] Date and time display correctly in user's timezone
- [ ] Currency converts and displays with correct symbol
- [ ] Long Amharic strings don't break layout on mobile (375px)
- [ ] Error messages are translated (most often missed)

---

*Owner: Engineering + Product*
*Translation management: Add Crowdin or Lokalise for community translation contributions (Phase 2)*
