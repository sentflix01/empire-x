/** The gift card buyer's emails in English and Amharic (lib/giftEmails.ts). */
import { emailLanguage, giftCodeEmail, giftExpiredEmail, giftOrderedEmail, giftPaymentMissingEmail, type GiftEmail } from '../lib/giftEmails';
import type { GiftCodeView } from '../lib/giftCodes';

const CODE = 'ABCD-EFGH-JKMN';
const view = { kind: 'gift_card', name: 'ካርድ', currency: 'ETB', initial_value: 1000, initial_visits: null, expires_at: '2027-11-29T00:00:00Z' } as unknown as GiftCodeView;
const all = (lang: 'en' | 'am', name = 'ካርድ', extra = 'ሰላም'): GiftEmail[] => [
  giftOrderedEmail(lang, { name, buyer: extra, link: 'https://x.test/order/t' }),
  giftCodeEmail(lang, { code: CODE, view: { ...view, name }, business: extra, recipient: extra }),
  giftCodeEmail(lang, { code: CODE, view: { ...view, name, kind: 'package', initial_visits: 5 }, business: null, recipient: null }),
  giftPaymentMissingEmail(lang, name),
  giftExpiredEmail(lang, { name, days: 7, saidPaid: true }),
];

describe('gift card emails', () => {
  it('leaves no English in the Amharic ones, and marks them as Amharic', () => {
    for (const { subject, html } of all('am')) {
      const text = `${subject} ${html.replace(/<[^>]+>/g, ' ')}`.replace(new RegExp(`${CODE}|ETB|NodBusiness`, 'g'), '');
      expect(text.match(/[A-Za-z]{2,}/g)).toBeNull();
      expect(html.startsWith('<div lang="am">')).toBe(true);
    }
  });

  it('carries the code, what it is worth and a day-first date in both languages', () => {
    const [, english] = all('en');
    expect(english.subject).toBe('Your gift code: ካርድ');
    expect(english.html).toContain('1,000 ETB to spend');
    expect(english.html).toContain('Valid until 29 November 2027');
    const [, amharic, visits] = all('am');
    for (const { html } of [english, amharic, visits]) expect(html).toContain(CODE);
    expect(amharic.html).toContain('1,000 ETB');
    expect(amharic.html).toMatch(/እስከ 29 \S+ 2027/);
    expect(visits.html).toContain('5 ጉብኝቶች');
  });

  it('escapes what people typed', () => {
    for (const lang of ['en', 'am'] as const) {
      for (const { html } of all(lang, '<img src=x>', '<b>x</b>')) expect(html).not.toMatch(/<img|<b>/);
    }
  });

  it('mentions contacting the seller only when the buyer said they paid', () => {
    expect(giftExpiredEmail('am', { name: 'x', days: 7, saidPaid: false }).html).not.toContain('NodBusiness');
  });

  it('keeps only the two languages the emails are written in', () => {
    expect([emailLanguage('am'), emailLanguage('en'), emailLanguage('fr'), emailLanguage(undefined), emailLanguage({})]).toEqual(['am', 'en', null, null, null]);
  });
});
