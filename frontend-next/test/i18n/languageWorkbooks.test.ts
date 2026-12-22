// @vitest-environment node
/**
 * The translation workbooks in language/ (see language/README.md):
 * every English line has a row, the app's locale files hold exactly the
 * approved rows, and a translation that breaks a {{placeholder}} or a
 * <b>/<a> tag is refused instead of reaching the screen.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LANGUAGES, LOCALES, STATUS, flatten, problem, readJson } from '../../scripts/language/shared.mjs';
import { approvedLocale, checkLanguage } from '../../scripts/language/import.mjs';
import { JOURNEYS, percent, progress } from '../../scripts/language/progress.mjs';
import { readWorkbook, writeWorkbook } from '../../scripts/language/workbook.mjs';

const english: [string, string][] = flatten(readJson(path.join(LOCALES, 'en.json')));

describe('translation workbooks', () => {
  it('has one workbook per language, each in step with en.json and its locale file', async () => {
    for (const lang of LANGUAGES) {
      expect(await checkLanguage(lang, english), `${lang.file}: run npm run language:export, then language:import`).toEqual([]);
    }
  }, 60_000);

  it('counts approved text per journey, with every journey still in en.json (NB-074)', () => {
    const top = new Set(english.map(([id]) => id.split('.')[0]));
    expect(JOURNEYS.flatMap(([, keys]) => keys).filter((k) => !top.has(k as string))).toEqual([]);
    const rows = new Map([
      ['cart.a', { translation: 'x', status: STATUS.APPROVED }], ['cart.b', { translation: 'y', status: STATUS.DRAFT }], ['cart.c', { translation: '', status: STATUS.APPROVED }],
    ]);
    const table = progress([['cart.a', 'A'], ['cart.b', 'B'], ['cart.c', 'C'], ['zzz.d', 'D']], rows);
    expect(table.find((p) => p.journey === 'Shop and cart')).toMatchObject({ total: 3, approved: 1, drafts: 1 });
    expect(percent(table.at(-1)!)).toBe(25);
  });

  it('refuses a translation that changes a placeholder or a tag', () => {
    expect(problem('Pay {{seller}} {{amount}}', 'ለ{{seller}} {{amount}} ይክፈሉ')).toBeNull();
    expect(problem('Pay {{seller}}', 'ለ{{seler}} ይክፈሉ')).toMatch(/missing \{\{seller\}\}/);
    expect(problem('Tap <b>I’ve paid</b>', 'ከፍያለሁን ይንኩ')).toMatch(/missing <b> <\/b>|missing <\/b> <b>/);
    expect(problem('Plain text', 'ቀላል ጽሑፍ')).toBeNull();
  });

  it('loads only approved rows, and refuses broken ones', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lang-'));
    const lang = { code: 'xx', file: 'test.xlsx', name: 'Test', native: 'Test' };
    const rows = [
      { id: 'common.save', area: 'Shared', english: 'Save', translation: 'አስቀምጥ', status: STATUS.APPROVED, notes: '', englishWhenDone: 'Save' },
      { id: 'common.cancel', area: 'Shared', english: 'Cancel', translation: 'ሰርዝ', status: STATUS.DRAFT, notes: '', englishWhenDone: '' },
      { id: 'checkout.soldBy', area: 'Checkout', english: 'Sold by {{seller}}', translation: 'ሻጭ፦ {{selr}}', status: STATUS.APPROVED, notes: '', englishWhenDone: '' },
    ];
    await writeWorkbook(path.join(dir, lang.file), lang, rows, new Map());
    const read = await readWorkbook(path.join(dir, lang.file));
    expect(read.get('common.save')).toMatchObject({ translation: 'አስቀምጥ', status: STATUS.APPROVED });

    try {
      const { locale, count, refused } = await approvedLocale(lang, english, dir);
      expect(count).toBe(1);
      expect(locale).toEqual({ common: { save: 'አስቀምጥ' } });
      expect(refused).toEqual([expect.stringMatching(/^checkout\.soldBy: missing \{\{seller\}\}; unexpected \{\{selr\}\}/)]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);

  it('keeps the live Amharic: every value in am.json is an approved workbook row', async () => {
    const am = flatten(readJson(path.join(LOCALES, 'am.json')));
    const rows = await readWorkbook(path.join(LOCALES, '..', '..', 'language', 'amharic.xlsx'));
    for (const [id, value] of am) {
      expect(rows.get(id), id).toMatchObject({ translation: value, status: STATUS.APPROVED });
    }
  }, 60_000);
});
