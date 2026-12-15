/**
 * Writes the Studio section catalogue's English (lib/builderSections.ts) into
 * locales/en.json under builder.sections, so the workbooks can translate it.
 *
 *   npm run language:sections
 *
 * Then run `npm run language:export` to add the new rows to the workbooks.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { module } = await runnerImport(path.join(FRONTEND, 'lib/sectionText.ts'));
const copy = module.allSectionCopy();

const file = path.join(FRONTEND, 'locales/en.json');
const raw = fs.readFileSync(file, 'utf8');
const en = JSON.parse(raw);
const sections = {};
for (const [key, text] of Object.entries(copy)) {
  const parts = key.split('.').slice(2); // drop "builder.sections"
  let o = sections;
  for (const p of parts.slice(0, -1)) o = o[p] ??= {};
  o[parts.at(-1)] = text;
}
en.builder = { ...(en.builder ?? {}), sections };
fs.writeFileSync(file, JSON.stringify(en, null, 2) + (raw.endsWith('\n') ? '\n' : ''));
console.log(`locales/en.json: ${Object.keys(copy).length} section catalogue strings`);
