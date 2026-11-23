#!/usr/bin/env node
/**
 * Applies a reviewed translation sheet to a locale file.
 *
 *   node scripts/apply-locale-review.mjs locales/review/am-2026-11-22.csv am
 *
 * Sheet columns: key, english, amharic_draft, status, amharic_final.
 * A row is applied when `status` is "approved" (uses amharic_final if filled,
 * otherwise the draft) or "edited" (uses amharic_final). Other rows are left
 * alone, so the English fallback stays until a native speaker has checked the
 * text. `--all-drafts` applies every draft, for a quick preview build only.
 *
 * Refuses a row whose {{placeholders}} differ from the English, and skips
 * keys that no longer exist in en.json.
 */
import fs from 'node:fs';
import path from 'node:path';

const [, , sheetPath, locale = 'am', ...flags] = process.argv;
if (!sheetPath) {
  console.error('Usage: node scripts/apply-locale-review.mjs <sheet.csv> [locale] [--all-drafts]');
  process.exit(1);
}
const allDrafts = flags.includes('--all-drafts');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

/** Minimal RFC 4180 CSV parser (quoted fields, "" escapes, newlines in quotes). */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((v) => v !== ''));
}

const placeholders = (s) => [...String(s).matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort().join(',');

function getPath(obj, key) {
  return key.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), obj);
}
function setPath(obj, key, value) {
  const parts = key.split('.');
  let o = obj;
  for (const p of parts.slice(0, -1)) {
    if (!o[p] || typeof o[p] !== 'object') o[p] = {};
    o = o[p];
  }
  o[parts.at(-1)] = value;
}

const [header, ...rows] = parseCsv(fs.readFileSync(path.resolve(sheetPath), 'utf8'));
const col = Object.fromEntries(header.map((h, i) => [h.trim(), i]));
for (const needed of ['key', 'english', 'amharic_draft', 'status', 'amharic_final']) {
  if (!(needed in col)) { console.error(`Missing column: ${needed}`); process.exit(1); }
}

const enPath = path.join(root, 'locales', 'en.json');
const targetPath = path.join(root, 'locales', `${locale}.json`);
const en = JSON.parse(fs.readFileSync(enPath, 'utf8'));
const target = JSON.parse(fs.readFileSync(targetPath, 'utf8'));

let applied = 0; const skipped = []; const refused = [];
for (const r of rows) {
  const key = r[col.key]?.trim();
  const status = (r[col.status] ?? '').trim().toLowerCase();
  const final = (r[col.amharic_final] ?? '').trim();
  const draft = (r[col.amharic_draft] ?? '').trim();
  let value = null;
  if (status === 'edited' && final) value = final;
  else if (status === 'approved') value = final || draft;
  else if (allDrafts && draft) value = draft;
  if (!key || value === null) { skipped.push(key); continue; }
  const english = getPath(en, key);
  if (typeof english !== 'string') { refused.push(`${key} (not in en.json)`); continue; }
  if (placeholders(english) !== placeholders(value)) { refused.push(`${key} (placeholders differ)`); continue; }
  setPath(target, key, value);
  applied += 1;
}

fs.writeFileSync(targetPath, `${JSON.stringify(target, null, 2)}\n`);
console.log(`Applied ${applied} row(s) to locales/${locale}.json; ${skipped.length} not yet reviewed.`);
if (refused.length) { console.error(`Refused ${refused.length}:\n  ${refused.join('\n  ')}`); process.exitCode = 1; }
