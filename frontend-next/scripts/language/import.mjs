#!/usr/bin/env node
/**
 * Loads the approved rows of the translation workbooks into the app.
 *
 *   npm run language:import              # every workbook in language/
 *   npm run language:import -- amharic   # one language (file name or code)
 *   npm run language:check               # CI: workbooks match en.json and the locale files
 *
 * Only rows whose Status is "Approved" are used; everything else falls back
 * to English in the app. A row is refused (and the command fails) when its
 * {{placeholders}} or <b>/<a> tags differ from the English. The result is
 * written to locales/<code>.json from scratch, so the workbook is the single
 * source of truth for that language. Amharic also writes the server's copy of
 * the business type names (serverNames.mjs), which the main Search uses.
 */
import fs from 'node:fs';
import path from 'node:path';
import { LANGUAGE_DIR, LANGUAGES, LOCALES, STATUS, flatten, problem, readJson, setPath } from './shared.mjs';
import { SERVER_NAMES_FILE, serverNames } from './serverNames.mjs';
import { readWorkbook } from './workbook.mjs';

/** The locale object built from a workbook's approved rows, plus refused rows. */
export async function approvedLocale(lang, english, dir = LANGUAGE_DIR) {
  const rows = await readWorkbook(path.join(dir, lang.file));
  const out = {};
  const refused = [];
  let count = 0;
  for (const [id, en] of english) {
    const r = rows.get(id);
    if (!r || r.status !== STATUS.APPROVED || !r.translation) continue;
    const why = problem(en, r.translation);
    if (why) { refused.push(`${id}: ${why}`); continue; }
    setPath(out, id, r.translation);
    count += 1;
  }
  return { locale: out, count, refused, rows };
}

/** Differences between a workbook and en.json / its locale file (for CI). */
export async function checkLanguage(lang, english) {
  const problems = [];
  const { locale, refused, rows } = await approvedLocale(lang, english);
  const enMap = new Map(english);
  for (const [id, en] of english) {
    const r = rows.get(id);
    if (!r) problems.push(`missing row ${id} (run npm run language:export)`);
    else if (r.english !== en) problems.push(`English out of date for ${id} (run npm run language:export)`);
  }
  for (const id of rows.keys()) if (!enMap.has(id)) problems.push(`row ${id} no longer exists in en.json (run npm run language:export)`);
  problems.push(...refused.map((r) => `refused ${r}`));
  const file = path.join(LOCALES, `${lang.code}.json`);
  const current = fs.existsSync(file) ? JSON.stringify(flatten(readJson(file))) : JSON.stringify([]);
  if (JSON.stringify(flatten(locale)) !== current && Object.keys(locale).length) {
    problems.push(`locales/${lang.code}.json differs from the approved rows (run npm run language:import)`);
  }
  if (lang.code === 'am' && fs.readFileSync(SERVER_NAMES_FILE, 'utf8') !== serverNames(readJson(path.join(LOCALES, 'en.json')), locale)) {
    problems.push('backend/lib/businessNamesAmharic.ts differs from the approved rows (run npm run language:import)');
  }
  return problems;
}

async function main() {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const wanted = args.filter((a) => !a.startsWith('--'));
  const langs = wanted.length
    ? LANGUAGES.filter((l) => wanted.some((w) => [l.code, l.file, l.file.replace('.xlsx', ''), l.name.toLowerCase()].includes(w.toLowerCase())))
    : LANGUAGES;
  if (!langs.length) { console.error(`Unknown language. Choose from: ${LANGUAGES.map((l) => l.file.replace('.xlsx', '')).join(', ')}`); process.exit(1); }
  const english = flatten(readJson(path.join(LOCALES, 'en.json')));
  let failed = false;

  for (const lang of langs) {
    if (check) {
      const problems = await checkLanguage(lang, english);
      if (problems.length) { failed = true; console.error(`${lang.file}:\n  ${problems.slice(0, 30).join('\n  ')}${problems.length > 30 ? `\n  …and ${problems.length - 30} more` : ''}`); }
      else console.log(`${lang.file}: in sync`);
      continue;
    }
    const { locale, count, refused } = await approvedLocale(lang, english);
    if (refused.length) {
      failed = true;
      console.error(`${lang.file}: refused ${refused.length} row(s); fix them in the workbook:\n  ${refused.join('\n  ')}`);
    }
    const file = path.join(LOCALES, `${lang.code}.json`);
    if (!count && !fs.existsSync(file)) { console.log(`${lang.file}: no approved rows yet; nothing to load`); continue; }
    fs.writeFileSync(file, `${JSON.stringify(locale, null, 2)}\n`);
    if (lang.code === 'am') fs.writeFileSync(SERVER_NAMES_FILE, serverNames(readJson(path.join(LOCALES, 'en.json')), locale));
    console.log(`${lang.file}: ${count} approved row(s) written to locales/${lang.code}.json`);
  }
  if (failed) process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
