/**
 * The brand is written "Nodbusiness" (audit NB-336: a capital-B spelling had crept
 * into share titles, the 404 page and payment notes). Every locale file and
 * every source file must use the one spelling. The language glossary names
 * both spellings on purpose, so translators keep either untranslated.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = join(__dirname, '..', '..');
const SCAN = ['app', 'components', 'views', 'lib', 'hooks', 'locales', 'test'];

function files(dir: string): string[] {
  let out: string[] = [];
  let entries: string[];
  try { entries = readdirSync(dir); } catch { return out; }
  for (const name of entries) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out = out.concat(files(full));
    else if (/\.(tsx?|jsx?|json)$/.test(name)) out.push(full);
  }
  return out;
}

describe('brand spelling', () => {
  it('uses "Nodbusiness", never a capital B', () => {
    const wrong = 'Nod' + 'Business';
    const offenders = SCAN.flatMap((d) => files(join(root, d)))
      .filter((f) => readFileSync(f, 'utf8').includes(wrong))
      .map((f) => relative(root, f));
    expect(offenders).toEqual([]);
  });
});
