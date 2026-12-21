/**
 * lib/feedSections.ts trims a site's sections to what a feed card draws
 * (audit NB-511). Its type lists mirror the frontend's Spotlight rules, so
 * this test reads frontend-next/lib/spotlight.ts and fails when they drift.
 */
import fs from 'fs';
import path from 'path';
import { feedCardSections, CARD_SECTION_TYPES, SPOTLIGHT_PRIORITY } from '../lib/feedSections';

const types = (json: string) => (JSON.parse(json) as Array<{ type: string }>).map((s) => s.type);
const SITE = JSON.stringify([
  { type: 'hero' }, { type: 'faq' }, { type: 'menu' }, { type: 'contact' }, { type: 'feed_ticker' }, { type: 'team' }, null, 'bad',
]);

describe('feedCardSections', () => {
  it('keeps card types and automatic Spotlight types', () => {
    expect(types(feedCardSections(SITE, { mode: null, chosen: null }))).toEqual(['hero', 'menu', 'contact', 'feed_ticker']);
  });
  it('adds the types the owner chose', () => {
    expect(types(feedCardSections(SITE, { mode: 'carousel', chosen: ['team'] }))).toEqual(['hero', 'menu', 'contact', 'feed_ticker', 'team']);
    expect(types(feedCardSections(SITE, { mode: 'single', chosen: '["faq"]' }))).toEqual(['hero', 'faq', 'menu', 'contact', 'feed_ticker']);
  });
  it('keeps no Spotlight sections when the Spotlight is off, or for a business profile row', () => {
    expect(types(feedCardSections(SITE, { mode: 'off', chosen: ['team'] }))).toEqual(['hero', 'contact', 'feed_ticker']);
    expect(types(feedCardSections(SITE, null))).toEqual(['hero', 'contact', 'feed_ticker']);
  });
  it('returns an empty list for missing or bad JSON', () => {
    expect(feedCardSections(null, null)).toBe('[]');
    expect(feedCardSections('{', null)).toBe('[]');
    expect(feedCardSections('{}', null)).toBe('[]');
  });
});

describe('feedSections lists match the frontend', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../frontend-next/lib/spotlight.ts'), 'utf8');
  const listOf = (name: string) => {
    const m = src.match(new RegExp(`export const ${name}: readonly string\\[\\] = \\[([\\s\\S]*?)\\];`));
    if (!m) throw new Error(`${name} not found in frontend-next/lib/spotlight.ts`);
    return [...m[1].replace(/\/\/.*$/gm, '').matchAll(/'([^']+)'/g)].map((x) => x[1]);
  };
  it('has the same automatic Spotlight types', () => {
    expect([...SPOTLIGHT_PRIORITY]).toEqual(listOf('SPOTLIGHT_PRIORITY'));
  });
  it('keeps every type the card draws outside the Spotlight', () => {
    for (const t of listOf('ON_CARD_TYPES')) expect(CARD_SECTION_TYPES).toContain(t);
    const feed = fs.readFileSync(path.join(__dirname, '../../frontend-next/components/feed/BusinessShowroomFeed.tsx'), 'utf8');
    for (const t of [...feed.matchAll(/s\.type === '([a-z_]+)'/g)].map((x) => x[1])) expect(CARD_SECTION_TYPES).toContain(t);
  });
});
