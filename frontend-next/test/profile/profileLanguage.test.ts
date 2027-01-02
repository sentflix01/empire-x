/** Posts and About on a profile, certificates and awards, earned rewards, and the readiness checklist have Amharic for every text. */
import { describe, expect, it } from 'vitest';
import en from '@/locales/en.json';
import am from '@/locales/am.json';

const flat = (tree: object, prefix = ''): [string, string][] => Object.entries(tree).flatMap(([key, value]) =>
  typeof value === 'object' ? flat(value as object, `${prefix}${key}.`) : [[prefix + key, String(value)] as [string, string]]);
const english = new Map(flat(en));
const amharic = new Map(flat(am));
const ON_SCREEN = /^(credentials\.|rewards\.|adminRemove\.|readiness\.|profile\.(seeFullPage|aboutMe|aboutOwner|onlyYouSee|onlyMembersSee|identityChecked|aboutEmpty|aboutEmptyOwner|tab\.posts|tab\.about|about|headline|location|skills|experience|education|allBusinesses)$|editProfile\.(add|removeItem)$|tours\.steps\.profile(Personal|Business)Tab\.)/;

describe('Amharic on the profile', () => {
  it.each([...english].filter(([key]) => ON_SCREEN.test(key)))('%s', (key, text) => {
    expect(amharic.get(key) ?? '').toMatch(/[\u1200-\u137F]/);
    const names = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort();
    expect(names(amharic.get(key)!)).toEqual(names(text));
  });
});
