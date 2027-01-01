#!/usr/bin/env node
/**
 * Creates or refreshes the translation workbooks in language/ from
 * locales/en.json (the source of truth for English).
 *
 *   npm run language:export
 *
 * - Keeps everything already typed into an existing workbook.
 * - Adds rows for new English text, drops rows whose key was removed.
 * - Marks an approved row "English changed - please check" when its English
 *   was edited after approval, and a draft whose English was edited after it was written.
 * - New rows take the text already in locales/<code>.json (Approved, what
 *   the app shows today). First run only: drafts from the old review sheets
 *   in locales/review/*.csv, if present (Draft - please check).
 * - `--drafts am=drafts.json` puts first drafts into rows nobody has
 *   translated yet, as "Draft - please check":
 *     npm run language:export -- --drafts am=../note/am-drafts.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { FRONTEND, LANGUAGE_DIR, LANGUAGES, LOCALES, STATUS, flatten, noteFor, readJson } from './shared.mjs';
import { areaOrder, keyUsage, whereItAppears } from './areas.mjs';
import { readGlossary, readWorkbook, writeWorkbook } from './workbook.mjs';

/** Old review sheets (key, english, amharic_draft, status, amharic_final): key → draft. */
function legacyDrafts() {
  const dir = path.join(LOCALES, 'review');
  const drafts = new Map();
  if (!fs.existsSync(dir)) return drafts;
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.csv')).sort()) {
    const rows = parseCsv(fs.readFileSync(path.join(dir, f), 'utf8'));
    const [header, ...body] = rows;
    const col = Object.fromEntries(header.map((h, i) => [h.trim(), i]));
    for (const r of body) {
      const value = (r[col.amharic_final] || r[col.amharic_draft] || '').trim();
      if (r[col.key] && value) drafts.set(r[col.key].trim(), value);
    }
  }
  return drafts;
}

/** Minimal RFC 4180 CSV parser (quoted fields, "" escapes, newlines in quotes). */
function parseCsv(textIn) {
  const rows = []; let row = []; let field = ''; let quoted = false;
  for (let i = 0; i < textIn.length; i += 1) {
    const c = textIn[i];
    if (quoted) {
      if (c === '"' && textIn[i + 1] === '"') { field += '"'; i += 1; } else if (c === '"') quoted = false; else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && textIn[i + 1] === '\n') i += 1; row.push(field); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((v) => v !== ''));
}

export async function exportLanguage(lang, { english, usage, drafts, dir = LANGUAGE_DIR }) {
  const file = path.join(dir, lang.file);
  const existing = await readWorkbook(file);
  const seeded = existing.size === 0;
  const localeFile = path.join(LOCALES, `${lang.code}.json`);
  // Text already in locales/<code>.json fills rows the workbook does not have yet
  // (first run, or keys moved into the translation system later).
  const live = fs.existsSync(localeFile) ? new Map(flatten(readJson(localeFile))) : new Map();
  const langDrafts = new Map([...(seeded && lang.code === 'am' ? drafts.legacy : []), ...(drafts.byLang.get(lang.code) ?? [])]);

  const rows = english.map(([id, en], index) => {
    let translation = ''; let status = STATUS.EMPTY; let englishWhenDone = '';
    const old = existing.get(id);
    if (old) {
      translation = old.translation;
      status = old.status;
      englishWhenDone = old.englishWhenDone;
      if (status === STATUS.APPROVED && englishWhenDone && englishWhenDone !== en) status = STATUS.CHANGED;
      // A draft of an older English text can be wrong too (a changed price or plan level).
      if (status === STATUS.DRAFT && old.english !== en) status = STATUS.CHANGED;
      if (!translation) status = STATUS.EMPTY;
      // A draft supplied with --drafts fills a row nobody has translated yet.
      if (!translation && langDrafts.has(id)) { translation = langDrafts.get(id); status = STATUS.DRAFT; }
    } else if (live.has(id) && (live.get(id) !== en || !/[A-Za-z]/.test(en))) {
      // A value identical to the English is a stand-in, not a translation,
      // unless there is nothing to translate (e.g. "+251...").
      translation = live.get(id); status = STATUS.APPROVED; englishWhenDone = en;
    } else if (langDrafts.has(id)) {
      translation = langDrafts.get(id); status = STATUS.DRAFT;
    }
    return { id, area: whereItAppears(id, usage), english: en, translation, status, notes: noteFor(id, en), englishWhenDone, index };
  });
  rows.sort((a, b) => areaOrder(a.id) - areaOrder(b.id) || a.index - b.index);
  for (const r of rows) delete r.index;

  // Glossary: what the language team typed (left empty for them to decide).
  const glossary = await readGlossary(file);

  fs.mkdirSync(dir, { recursive: true });
  const counts = await writeWorkbook(file, lang, rows, glossary);
  return { file, counts, seeded };
}

async function main() {
  const english = flatten(readJson(path.join(LOCALES, 'en.json')));
  const usage = keyUsage();
  // --drafts am=path/to/drafts.json (nested like locales/*.json or flat "key": "text").
  const byLang = new Map();
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] !== '--drafts') continue;
    const [code, file] = String(args[i + 1] ?? '').split('=');
    if (!code || !file) { console.error('Usage: --drafts <code>=<file.json>'); process.exit(1); }
    byLang.set(code, new Map(flatten(readJson(path.resolve(file)))));
    i += 1;
  }
  const drafts = { legacy: legacyDrafts(), byLang };
  for (const lang of LANGUAGES) {
    const { file, counts, seeded } = await exportLanguage(lang, { english, usage, drafts });
    console.log(`${path.relative(path.resolve(FRONTEND, '..'), file)}${seeded ? ' (new)' : ''}: ${counts.total} lines, ${counts.approved} approved, ${counts.draft} drafts, ${counts.changed} English changed, ${counts.empty} empty`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
