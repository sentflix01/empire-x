import { mentionsOutcome, screenForDisplay } from '../lib/healthReviews';

// Service-only reviews for health businesses (owner decision 2026-11-28).
describe('health review outcome wording', () => {
  it.each([
    'The doctor cured my back pain',
    'I was healed after two visits',
    'The treatment worked, no more pain!',
    'They saved my life',
    'Best clinic in Addis',
    'Better than any other hospital',
    'ዶክተሩ ፈወሰኝ',
    'በሁለት ቀን ዳንኩ',
  ])('flags "%s"', (text) => { expect(mentionsOutcome(text)).toBe(true); });

  it.each([
    'Short waiting time and very kind staff',
    'The results came on time and the lab was clean',
    'The receptionist explained everything clearly',
    'ሰራተኞቹ በጣም ትሁት ናቸው',
    '',
  ])('accepts service feedback "%s"', (text) => { expect(mentionsOutcome(text)).toBe(false); });

  it('hides only the outcome comments and keeps the rating', () => {
    const shown = screenForDisplay([{ id: 'a', rating: 5, comment: 'They cured me' }, { id: 'b', rating: 4, comment: 'Clean and on time' }]);
    expect(shown[0]).toMatchObject({ rating: 5, comment: null, comment_hidden: true });
    expect(shown[1]).toEqual({ id: 'b', rating: 4, comment: 'Clean and on time' });
  });
});
