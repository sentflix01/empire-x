#!/usr/bin/env node
/**
 * How much of each main journey is approved in a language (audit NB-074).
 * Only approved rows reach the app; the rest shows in English.
 *
 *   npm run language:progress                 # Amharic
 *   npm run language:progress -- om
 */
import path from 'node:path';
import { LANGUAGE_DIR, LANGUAGES, LOCALES, STATUS, flatten, readJson } from './shared.mjs';
import { readWorkbook } from './workbook.mjs';

/** Journeys in the order to approve them, with the first part of their text ids. */
export const JOURNEYS = [
  ['Sign up and sign in', ['auth', 'mfa', 'onboarding', 'languagePicker', 'age', 'stepUp']],
  ['Menus and shared words', ['common', 'nav', 'shell', 'confirmDialog']],
  ['Shop and cart', ['marketplace', 'product', 'cart', 'checkout', 'search', 'reviews']],
  ['Orders and paying', ['orders', 'orderStatus', 'orderSuccess', 'paymentAccounts', 'payReturn', 'chapa', 'requestPricing']],
  ['Messages and notifications', ['messages', 'notifications', 'telegram']],
  ['Safety, privacy and appeals', ['report', 'appeals', 'guidelines', 'privacyPage', 'verification']],
];
const OTHER = 'Everything else';

/** [{ journey, total, approved, drafts }], then one row for the rest and one for all. */
export function progress(english, rows) {
  const of = (id) => JOURNEYS.find(([, keys]) => keys.includes(id.split('.')[0]))?.[0] ?? OTHER;
  const table = new Map([...JOURNEYS.map(([name]) => name), OTHER, 'All'].map((journey) => [journey, { journey, total: 0, approved: 0, drafts: 0 }]));
  for (const [id] of english) {
    const row = rows.get(id);
    for (const line of [table.get(of(id)), table.get('All')]) {
      line.total += 1;
      if (row?.translation && row.status === STATUS.APPROVED) line.approved += 1;
      else if (row?.translation) line.drafts += 1;
    }
  }
  return [...table.values()];
}
export const percent = ({ approved, total }) => (total ? Math.floor((approved / total) * 100) : 0);

async function main() {
  const wanted = process.argv[2] ?? 'am';
  const lang = LANGUAGES.find((l) => [l.code, l.name.toLowerCase(), l.file.replace('.xlsx', '')].includes(wanted.toLowerCase()));
  if (!lang) { console.error(`Unknown language. Choose from: ${LANGUAGES.map((l) => l.code).join(', ')}`); process.exit(1); }
  const english = flatten(readJson(path.join(LOCALES, 'en.json')));
  const rows = await readWorkbook(path.join(LANGUAGE_DIR, lang.file));
  console.log(`| ${lang.name} | Approved | Drafts to check | Lines |\n|---|---|---|---|`);
  for (const p of progress(english, rows)) console.log(`| ${p.journey} | ${percent(p)}% (${p.approved}) | ${p.drafts} | ${p.total} |`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err); process.exit(1); });
