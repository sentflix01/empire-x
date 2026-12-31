/** My business reads fully in Amharic: no text may fall back to English there. */
import { describe, expect, it } from 'vitest';
import am from '@/locales/am.json';
import en from '@/locales/en.json';

const flat = (o: object, at = ''): Array<[string, string]> => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, `${at}${k}.`) : [[at + k, String(v)] as [string, string]]));
const tokens = (s: string) => (s.match(/\{\{\w+\}\}|<\/?\w+>/g) ?? []).sort();

describe('My business in Amharic', () => {
  const amharic = new Map(flat(am.myBusiness));
  it.each(flat(en.myBusiness))('%s', (key, english) => {
    const text = amharic.get(key) ?? '';
    expect(text).toMatch(/[\u1200-\u137f]/);
    expect(tokens(text)).toEqual(tokens(english));
  });
});
