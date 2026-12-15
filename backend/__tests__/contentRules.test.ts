// The server's content rules match the Studio's (publish acknowledgements, review 2026-11-29).
import * as server from '../lib/contentRules';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const studio = require('../../frontend-next/lib/contentRules');

describe('content rules parity', () => {
  it('has the same topics, versions and wording rules as the Studio', () => {
    expect(server.TOPICS).toEqual(studio.TOPICS);
    expect(server.RISKY_WORDING.map((r) => [r.pattern.source, r.pattern.flags, r.topic])).toEqual(studio.RISKY_WORDING.map((r: { pattern: RegExp; topic: string }) => [r.pattern.source, r.pattern.flags, r.topic]));
  });

  it.each([
    [{ main_category: 'Health & Medical', type: 'Dental Clinic' }, [{ type: 'booking' }, { type: 'team' }]],
    [{ main_category: 'Food & Beverage', type: 'Tej & Traditional' }, [{ type: 'menu', dishes: [{ name: 'Tej', tags: ['Alcohol 18+'] }] }]],
    [{ main_category: 'Beauty & Personal Care', type: 'Skin Care' }, [{ type: 'before_after' }, { type: 'services', services: [{ name: 'Whitening facial' }] }]],
    [{ main_category: 'Business & Commerce', type: 'Real Estate Agency' }, [{ type: 'items' }, { type: 'offer', offerTitle: 'Best prices in Addis' }]],
  ])('finds the same topics for %o', (business, sections) => {
    expect(server.topicsFor(business, sections)).toEqual(studio.topicsFor(business, sections));
  });
});

describe('topics and risky wording', () => {
  it('always asks for responsibility and finds what the site touches', () => {
    expect(server.topicsFor({ main_category: 'Health & Medical', type: 'Dental Clinic' }, [{ type: 'booking' }, { type: 'gallery' }]))
      .toEqual(['responsibility', 'health', 'client_photos', 'bookings']);
    expect(server.topicsFor({ main_category: 'Construction & Trade', type: 'Construction Company' }, [{ type: 'hero', title: 'Hello' }])).toEqual(['responsibility', 'construction']);
  });

  it('turns typed claims into topics', () => {
    const t = server.topicsFor({}, [{ type: 'hero', subtitle: 'We cure back pain. Happy hour every day! Shisha lounge.' }]);
    expect(t).toEqual(expect.arrayContaining(['claims', 'alcohol', 'tobacco']));
  });

  it('warns on risky wording, not on everyday words', () => {
    expect(server.riskyPhrases('The best kitfo in Addis').map((h) => h.topic)).toEqual(['claims']);
    expect(server.riskyPhrases('Skin whitening cream')[0]).toMatchObject({ topic: 'cosmetics', phrase: 'Skin whitening' });
    expect(server.riskyPhrases('Best regards, the team')).toEqual([]);
    expect(server.riskyPhrases('Fresh injera every morning')).toEqual([]);
  });
});
