/**
 * Which lib/english/<group> imports each source file needs (audit NB-333).
 *
 *   node scripts/language/englishImports.mjs --fix   add the missing ones
 *
 * test/i18n/englishSplit.test.ts fails while any is missing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { splitGroups } from './split.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIRS = ['app', 'components', 'views', 'lib', 'hooks', 'store'];
/** Files that name keys but always pass the English text with them. */
const CARRIES_ENGLISH = new Set(['lib/sectionText.ts']);

function sources(dir) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((d) => {
    const rel = `${dir}/${d.name}`;
    if (d.isDirectory()) return d.name === '__tests__' ? [] : sources(rel);
    return /\.tsx?$/.test(d.name) && !/\.(test|d)\./.test(d.name) && !rel.startsWith('lib/english/') ? [rel] : [];
  });
}

const at = (en, parts) => parts.reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), en);

/** The split groups whose words a file needs loaded. */
export function neededGroups(rel, src, en, groups) {
  if (CARRIES_ENGLISH.has(rel)) return [];
  const rest = src
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '') // comments may name keys
    .replace(/\btx\(\s*(['"`])[^'"`]+\1\s*,/g, ''); // tx('key', 'English') brings its own words
  const need = new Set();
  for (const [, , group, tail, open] of rest.matchAll(/(['"`])([a-zA-Z]\w*)((?:\.[\w-]+)*)\.?(\$\{|['"`])/g)) {
    if (!groups.has(group)) continue;
    const parts = [group, ...tail.split('.').filter(Boolean)];
    const value = at(en, parts);
    const known = open === '${' // a key built in place: `orders.status.${status}`
      || typeof value === 'string'
      || at(en, [...parts.slice(0, -1), `${parts.at(-1)}_one`]) !== undefined
      || at(en, [...parts.slice(0, -1), `${parts.at(-1)}_other`]) !== undefined;
    if (parts.length > 1 ? known : open === '${' && new RegExp(`\`${group}\\.\\$\\{`).test(rest)) need.add(group);
  }
  return [...need].sort();
}

/** file → groups it uses without importing them. */
export function missingImports() {
  const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'locales/en.json'), 'utf8'));
  const groups = new Set(splitGroups(en));
  const out = {};
  for (const rel of DIRS.flatMap(sources)) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const missing = neededGroups(rel, src, en, groups).filter((g) => !src.includes(`'@/lib/english/${g}'`));
    if (missing.length) out[rel] = missing;
  }
  return out;
}

function addImports(rel, groups) {
  const file = path.join(ROOT, rel);
  const src = fs.readFileSync(file, 'utf8');
  const lines = groups.map((g) => `import '@/lib/english/${g}';\n`).join('');
  const after = /^import [^;\n]*from ['"](?:react-i18next|@\/lib\/tx)['"];?[^\n]*\n/m.exec(src);
  const pos = after ? after.index + after[0].length : /^import /m.exec(src)?.index ?? 0;
  fs.writeFileSync(file, src.slice(0, pos) + lines + src.slice(pos));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const missing = missingImports();
  const fix = process.argv.includes('--fix');
  for (const [rel, groups] of Object.entries(missing)) {
    if (fix) addImports(rel, groups);
    console.log(`${rel}: ${groups.join(', ')}`);
  }
  console.log(`${Object.keys(missing).length} file(s)${fix ? ' updated' : ' missing an English import (run with --fix)'}`);
}
