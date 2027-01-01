/** The customer's order emails in English and Amharic (lib/orderEmails.ts). */
import * as emails from '../lib/orderEmails';
import { buyerLanguage, type Email, type EmailLanguage } from '../lib/emailText';
import { confirmSentence } from '../lib/bookingHolds';

const URL_ = 'https://x.test/order/t';
const at = new Date('2027-01-12T11:30:00Z'); // 14:30 in Addis Ababa
const TITLES: Record<string, [string, string]> = {
  quote: ['Quote: ቤት', 'የዋጋ ጥያቄ፦ ቤት'],
  enquiry: ['Viewing: ቤት', 'ለማየት ቀጠሮ፦ ቤት'],
  application: ['Application: ቤት', 'ማመልከቻ፦ ቤት'],
  admission: ['Application: ቤት', 'ማመልከቻ፦ ቤት'],
  membership: ['Membership: ቤት (3 months)', 'አባልነት፦ ቤት (3 ወር)'],
  room: ['ቤት · 3 nights', 'ቤት · 3 ሌሊት'],
  rental: ['ቤት with driver · 1 day', 'ቤት ከሹፌር ጋር · 1 ቀን'],
  tour: ['ቤት · 12 Jan 2027 · 2 people', 'ቤት · 12 ጃንዋሪ 2027 · 2 ሰው'],
  catering: ['Catering · 12 Sept 2027 · 40 guests', 'የምግብ ዝግጅት · 12 ሴፕቴምበር 2027 · 40 እንግዳ'],
  event: ['Meeting or conference · 1 May 2027 · 1 guest', 'ስብሰባ ወይም ጉባኤ · 1 ሜይ 2027 · 1 እንግዳ'],
  appointment: ['ቤት · Tue 12 Jan, 14:30 (week 1 of 4)', 'ቤት · ማክሰኞ 12 ጃንዋሪ 14:30 (ከ4 ሳምንታት 1ኛው)'],
  enrolment: ['ቤት · starts Tue, 12 Jan 2027', 'ቤት · ማክሰኞ 12 ጃንዋሪ 2027 ይጀምራል'],
  product: ['ቤት + 2 more', 'ቤት + 2 ተጨማሪ'],
};
const order = (type: string, extra: Record<string, unknown> = {}) =>
  ({ product_type: type, product_title: TITLES[type][0], total_price: '1500.00', currency: 'ETB', status: 'requested', ...extra });

/** Every email, with every optional sentence on; `who` stands for anything a person typed. */
function all(lang: EmailLanguage, who = 'ሰላም'): Email[] {
  const base = { buyer: who, url: URL_ };
  const named = (type: string, extra: Record<string, unknown> = {}) => order(type, { learner_name: who, staff_name: who, ...extra });
  const stay = { ...base, name: who, from: '2027-01-12', to: '2027-01-15', hours: 48, currency: 'ETB', deposit: 500, deliverToSite: true, bringLicence: true };
  const booked = { ...base, business: who, depositBy: at, currency: 'ETB', order: named('appointment') };
  return [
    emails.requestSentEmail(lang, { ...base, item: who }),
    ...(['room', 'vehicle', 'machine'] as const).map((kind) => emails.stayRequestedEmail(lang, { ...stay, kind })),
    emails.tourRequestedEmail(lang, { ...base, name: who, people: 2, day: '12 Jan 2027', hours: 48 }),
    emails.orderPlacedEmail(lang, { ...base, order: order('product'), total: 900, currency: 'ETB', days: 7 }),
    emails.menuOrderedEmail(lang, { ...base, order: order('product', { product_type: 'menu' }), summary: who, deliverTo: who, readyAt: at, total: 900, currency: 'ETB' }),
    emails.menuOrderedEmail(lang, { ...base, order: order('product', { product_type: 'menu' }), summary: who, deliverTo: null, readyAt: null, total: 900, currency: 'ETB' }),
    ...(['catering', 'event'] as const).map((kind) => emails.priceAskedEmail(lang, { ...base, kind, about: '12 Jan 2027' })),
    emails.priceAskedEmail(lang, { ...base, kind: 'quote', about: who }),
    emails.jobAppliedEmail(lang, { ...base, job: who }),
    emails.schoolAppliedEmail(lang, { ...base, program: who, child: who }),
    ...[true, false].map((on) => emails.enquirySentEmail(lang, { ...base, order: order('enquiry'), agreeTime: on, property: on })),
    emails.lotRequestedEmail(lang, { ...base, order: order('quote') }),
    emails.membershipOrderedEmail(lang, { ...base, order: order('membership') }),
    emails.appointmentBookedEmail(lang, { ...booked, deposit: 300, pays: null, series: [{ order: order('appointment'), url: URL_ }] }),
    ...(['visit', 'driver'] as const).map((pays) => emails.appointmentBookedEmail(lang, { ...booked, deposit: null, pays, series: [] })),
    ...[emails.waitingListEmail, emails.signedUpEmail, emails.enrolmentSentEmail].map((write) => write(lang, { ...base, order: named('enrolment'), what: who })),
    ...['confirmed', 'requested'].map((status) => emails.placeFreeEmail(lang, { order: order('enrolment', { status }) })),
    ...[at, null].map((memberUntil) => emails.paymentConfirmedEmail(lang, { order: order('membership'), memberUntil })),
    emails.paymentMissingEmail(lang, { order: order('product') }),
    ...[true, false].map((payAtVisit) => emails.bookingPricedEmail(lang, { order: order('appointment'), payAtVisit })),
    emails.requestPricedEmail(lang, { order: order('room'), days: 7 }),
    ...['admission', 'enquiry', 'application', 'tour'].map((type) => emails.requestDeclinedEmail(lang, { order: named(type) })),
    emails.requestDeclinedEmail(lang, { order: order('admission') }),
    emails.bookingReleasedEmail(lang, { order: order('appointment') }),
    emails.waitingListClosedEmail(lang, { order: order('enrolment') }),
    emails.enrolmentClosedEmail(lang, { order: order('enrolment') }),
    emails.requestLapsedEmail(lang, { order: order('rental'), hours: 48 }),
    emails.orderExpiredEmail(lang, { order: order('catering'), days: 7, saidPaid: true }),
    emails.sellerClosedEmail(lang),
    ...['+251911000000', null].map((phone) => emails.appointmentReminderEmail(lang, { order: named('appointment'), buyer: who, business: who, startsAt: at, phone })),
  ];
}

describe('order emails', () => {
  it('leaves no English in the Amharic ones, and marks them as Amharic', () => {
    for (const { subject, html } of all('am')) {
      const text = `${subject} ${html.replace(/<[^>]+>/g, ' ')}`.replace(/ETB|N[oO]d[bB]usiness/g, '');
      expect(text.match(/[A-Za-z]{2,}/g)).toBeNull();
      expect(text).not.toMatch(/undefined|null|NaN/);
      expect(html.startsWith('<div lang="am">')).toBe(true);
    }
  });

  it('writes the same emails in English, with no Amharic but the names', () => {
    for (const { subject, html } of all('en', 'Name')) expect(`${subject} ${html}`.replace(/ቤት/g, '')).not.toMatch(/[\u1200-\u137F]|undefined|null|NaN/);
  });

  it('keeps the links and the amounts in both languages', () => {
    const links = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
    const [en, am] = (['en', 'am'] as const).map((lang) => all(lang));
    en.forEach(({ html }, i) => {
      expect(links(am[i].html)).toEqual(links(html));
      for (const amount of ['1,500 ETB', '900 ETB', '500 ETB', '300 ETB', '14:30']) if (html.includes(amount)) expect(am[i].html).toContain(amount);
    });
  });

  it('escapes what people typed', () => {
    for (const lang of ['en', 'am'] as const) {
      for (const { html } of all(lang, '<img src=x>')) expect(html).not.toContain('<img');
      const order_ = { product_type: 'product', product_title: '<b>x</b>' };
      expect(emails.paymentMissingEmail(lang, { order: order_ }).html).not.toContain('<b>');
    }
  });

  it.each(Object.entries(TITLES))('puts the server\'s own words in a %s title in Amharic', (type, [, amharic]) => {
    expect(emails.amharicTitle(order(type))).toBe(amharic);
  });

  it('leaves names a business typed as they are', () => {
    for (const [product_type, product_title] of [['product', 'Offer: Shoes'], ['product', 'May Day Cake'], ['room', 'Sun Room with driver'], ['appointment', 'Sat Nav repair'], ['gift', 'Membership: Gold']]) {
      expect(emails.amharicTitle({ product_type, product_title })).toBe(product_title);
    }
    expect(emails.amharicTitle({ product_type: 'appointment', product_title: 'Mar Spa · Tue 12 Jan, 14:30' })).toBe('Mar Spa · ማክሰኞ 12 ጃንዋሪ 14:30');
  });

  it('asks a guest to confirm in their language', () => {
    expect(confirmSentence('code', 'am')).toMatch(/^<div lang="am">.*30 ደቂቃ/);
    expect(confirmSentence('code')).toContain('within 30 minutes');
    expect(confirmSentence(null, 'am')).toBe('');
  });

  it('takes the language from the header, then the body, and nothing else', () => {
    const req = (header?: string, body?: unknown) => ({ get: () => header, body });
    expect(buyerLanguage(req('am', { language: 'en' }))).toBe('am');
    expect(buyerLanguage(req(undefined, { language: 'am' }))).toBe('am');
    expect(buyerLanguage(req('fr'))).toBeNull();
    expect(buyerLanguage(req())).toBeNull();
  });
});
