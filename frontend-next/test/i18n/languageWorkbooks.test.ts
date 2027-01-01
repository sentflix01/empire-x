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
import { LANGUAGES, LOCALES, STATUS, flatten, matchEdgeSpaces, problem, readJson } from '../../scripts/language/shared.mjs';
import { approvedLocale, checkLanguage } from '../../scripts/language/import.mjs';
import { exportLanguage } from '../../scripts/language/export.mjs';
import { readWorkbook, writeWorkbook } from '../../scripts/language/workbook.mjs';

const english: [string, string][] = flatten(readJson(path.join(LOCALES, 'en.json')));

describe('translation workbooks', () => {
  it('has one workbook per language, each in step with en.json and its locale file', async () => {
    for (const lang of LANGUAGES) {
      expect(await checkLanguage(lang, english), `${lang.file}: run npm run language:export, then language:import`).toEqual([]);
    }
  }, 60_000);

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

  it('asks for a new look at an approved row and at a draft when their English changed', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lang-'));
    const lang = { code: 'xx', file: 'test.xlsx', name: 'Test', native: 'Test' };
    const row = (id: string, status: string) => ({ id, area: 'Website', english: 'Premium feature', translation: 'የፕሪሚየም ባህሪ', status, notes: '', englishWhenDone: status === STATUS.APPROVED ? 'Premium feature' : '' });
    try {
      await writeWorkbook(path.join(dir, lang.file), lang, [row('a.approved', STATUS.APPROVED), row('a.draft', STATUS.DRAFT), row('a.same', STATUS.DRAFT)], new Map());
      const drafts = { legacy: new Map(), byLang: new Map() };
      await exportLanguage(lang, { english: [['a.approved', 'Pro feature'], ['a.draft', 'Pro feature'], ['a.same', 'Premium feature']], usage: new Map(), drafts, dir });
      const rows = await readWorkbook(path.join(dir, lang.file));
      expect(['a.approved', 'a.draft', 'a.same'].map((id) => rows.get(id)?.status)).toEqual([STATUS.CHANGED, STATUS.CHANGED, STATUS.DRAFT]);
      expect(rows.get('a.draft')?.translation).toBe('የፕሪሚየም ባህሪ');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);

  it('gives a translation the same spaces at its start and end as the English', () => {
    expect(matchEdgeSpaces(' (done)', ' (ተጠናቋል)')).toBe(' (ተጠናቋል)');
    expect(matchEdgeSpaces(' (done)', '(ተጠናቋል)')).toBe(' (ተጠናቋል)');
    expect(matchEdgeSpaces(', ', '፣')).toBe('፣ ');
    expect(matchEdgeSpaces('Save', ' አስቀምጥ ')).toBe('አስቀምጥ');
    expect(matchEdgeSpaces(' each week', '  ')).toBe('');
  });

  it('keeps those spaces when a workbook is written, read and written again', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lang-'));
    const file = path.join(dir, 'test.xlsx');
    const lang = { code: 'xx', file: 'test.xlsx', name: 'Test', native: 'Test' };
    const row = { id: 'site.track.done', area: 'Website', english: ' (done)', translation: ' (ተጠናቋል)', status: STATUS.DRAFT, notes: '', englishWhenDone: '' };
    try {
      await writeWorkbook(file, lang, [row], new Map());
      const once = (await readWorkbook(file)).get(row.id);
      expect(once.translation).toBe(' (ተጠናቋል)');
      await writeWorkbook(file, lang, [{ ...row, ...once }], new Map());
      expect((await readWorkbook(file)).get(row.id).translation).toBe(' (ተጠናቋል)');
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
