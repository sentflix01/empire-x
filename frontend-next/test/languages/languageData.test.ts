/**
 * Language picker data and ranking (DECISIONS 2026-11-26).
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  allLanguages, countryFromBrowser, countryFromText, countryLanguages, flagFor, languagesFromBrowser,
  loadLanguageData, suggestions, type LanguageData,
} from '@/lib/languages';

let data: LanguageData;
const load = async () => { data ||= await loadLanguageData(); return data; };

describe('generated data', () => {
  it('gives every country at least one known language and a flag file', async () => {
    const d = await load();
    expect(d.countries.length).toBeGreaterThan(240);
    for (const c of d.countries) {
      expect(c.code).toMatch(/^[A-Z]{2}$/);
      expect(c.langs.length).toBeGreaterThan(0);
      for (const code of c.langs) expect(d.languages[code.replace('~', '')]).toBeDefined();
      expect(fs.existsSync(path.join(process.cwd(), 'public/flags', `${c.code}.svg`))).toBe(true);
    }
  });

  it('uses ISO 639-1 codes, else 639-3', async () => {
    const d = await load();
    for (const code of Object.keys(d.languages)) expect(code).toMatch(/^[a-z]{2,3}$/);
  });

  it("lists Ethiopia's languages with the agreed short forms", async () => {
    const d = await load();
    const et = countryLanguages(d, 'ET').map((r) => r.lang);
    expect(et).toEqual(expect.arrayContaining(['am', 'om', 'ti', 'so', 'sid']));
    expect(d.languages.am).toMatchObject({ short: 'አማ', native: 'አማርኛ' });
    expect(d.languages.om).toMatchObject({ short: 'OM' });
    expect(d.languages.ti).toMatchObject({ short: 'ትግ', native: 'ትግርኛ' });
    expect(d.languages.ar.short).toBe('عر');
    expect(d.languages.hi.short).toBe('हि');
  });
});

describe('suggestions', () => {
  it('with a country: its main language and two more, then world languages spoken there first', async () => {
    const d = await load();
    const s = suggestions(d, { country: 'ET' });
    expect(s.yourArea.map((r) => r.lang)).toEqual(['am', 'om', 'ti']);
    expect(s.yourArea.every((r) => r.country === 'ET')).toBe(true);
    expect(s.global[0]).toEqual({ lang: 'en', country: 'ET' }); // English is widely spoken in Ethiopia
    expect(s.global.map((r) => r.lang)).not.toContain('am');
  });

  it('without a country: the top 6 world languages, the visitor\'s own first', async () => {
    const d = await load();
    expect(suggestions(d, {}).global.map((r) => r.lang)).toEqual(['en', 'zh', 'es', 'ar', 'fr', 'pt']);
    const withPref = suggestions(d, { preferred: ['fr'] }).global.map((r) => r.lang);
    expect(withPref[0]).toBe('fr');
    expect(withPref).toHaveLength(6);
    expect(suggestions(d, {}).yourArea).toEqual([]);
  });
});

describe('flags and detection', () => {
  it("flags a language with the viewer's country when spoken there, else its main country", async () => {
    const d = await load();
    expect(flagFor(d, 'sw', 'KE')).toBe('KE');
    expect(flagFor(d, 'sw', 'ET')).toBe(d.languages.sw.mainCountry);
    expect(allLanguages(d, 'ET').find((r) => r.lang === 'am')).toEqual({ lang: 'am', country: 'ET' });
  });

  it('finds the country in a profile location and in browser language tags', async () => {
    const d = await load();
    expect(countryFromText(d, 'Addis Ababa, Ethiopia')).toBe('ET');
    expect(countryFromText(d, 'ኢትዮጵያ')).toBe('ET');
    expect(countryFromText(d, 'somewhere nice')).toBeNull();
    expect(countryFromBrowser(d, ['am-ET', 'en'])).toBe('ET');
    expect(countryFromBrowser(d, ['en'])).toBeNull();
    expect(languagesFromBrowser(d, ['am-ET', 'en-US', 'en'])).toEqual(['am', 'en']);
  });
});
