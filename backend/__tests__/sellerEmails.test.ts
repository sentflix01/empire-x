/** The seller's order emails in English and Amharic (lib/sellerEmails.ts, lib/orderDetails.ts). */
import * as emails from '../lib/sellerEmails';
import type { Email, EmailLanguage } from '../lib/emailText';
import { amharicBudget, amharicWord, orderDetails } from '../lib/orderDetails';
import { HOME_SIZES, VEHICLE_KINDS, type Details } from '../lib/transport';
import { GUARD_SHIFTS, GUARD_SITES, PLACE_KINDS, PLAN_STATUSES, PROJECT_BUDGETS, ROOF_KINDS, SOLAR_LOADS, type JobDetails } from '../lib/construction';
import { ANIMALS, EXPORT_UNITS, UNITS } from '../lib/agriculture';

// Copies of the lists in routes/directOrders.ts, which exports only its router.
const EVENT_TYPES = ['Wedding', 'Engagement', 'Birthday', 'Meeting or conference', 'Holiday party', 'Other'];
const BUDGET_RANGES = ['Under 10,000 ETB', '10,000 – 50,000 ETB', '50,000 – 200,000 ETB', 'Over 200,000 ETB', 'Not sure yet'];

const at = new Date('2027-01-12T11:30:00Z'); // Tue 12 Jan 2027, 14:30 in Addis Ababa
const NAME = 'ሰላም';
const URL_ = 'https://x.test/orders';

const TRIPS: Details[] = [
  { pickup: NAME, dropoff: NAME, passengers: 2, bags: 1, flight: '302' },
  { vehicle_type: 'Truck', plate: '12345' },
  { from_place: NAME, to_place: NAME, weight_kg: 4, size: NAME },
  { from_place: NAME, to_place: NAME, home_size: '2 rooms', floor_from: 3, floor_to: 0, lift_from: false, lift_to: null },
  { with_driver: false, licence_confirmed: true }, { with_driver: true }, { enquiry: 'viewing' },
];
const JOBS: JobDetails[] = [
  { area: NAME, landmark: NAME, urgent: true, place_kind: 'Home', rooms: 3, job: NAME },
  { site_area: NAME, size_m2: 1200, floors: 2, plans: 'Drawings ready', site_visit_date: '2027-01-20' },
  { site_area: NAME, loads: ['TV', 'Fridge'], monthly_bill: 1500, backup_hours: 4, roof: 'Tin roof' },
  { site_area: NAME, site_kind: 'Event', guards: 3, shifts: 'Night' },
  { with_operator: true, deliver_to_site: true, site_location: NAME }, { enquiry: 'visit', unit: NAME },
];
const FARMS: JobDetails[] = [
  { amount: 2, unit: 'litre', repeat_every: 'day', repeat_weeks: 2, deliveries: 14, order_method: 'delivery', order_day: '2027-01-12' },
  { amount: 1, unit: 'quintal', preorder_from: '2027-02-01', repeat_every: 'week', repeat_weeks: 1, deliveries: 1, order_method: 'pickup', order_day: '2027-02-02' },
  { animal: 'Cattle', animals_count: 2, problem: NAME, area: NAME, landmark: NAME, urgent: true },
  { crop: NAME, hectares: 2.5, area: NAME },
  { lot: NAME, amount: 3, unit: 'bag (60 kg)', destination_country: NAME, port: NAME, lot_request: 'sample' },
];

/** Every seller email, with every optional sentence on; `who` stands for anything a person typed. */
function all(lang: EmailLanguage, who = NAME): Email[] {
  const order = (product_type: string, product_title: string) => ({
    product_type, product_title, learner_name: who, buyer_name: who, total_price: '1500', currency: 'ETB', payment_reference: who, payment_expires_at: at.toISOString(),
  });
  const appointment = order('appointment', `${who} · Tue 12 Jan, 14:30`);
  const product = order('product', `${who} + 2 more`);
  const base = { buyer: who };
  const stay = { ...base, name: who, count: 2, from: '2027-01-12', to: '2027-01-14', nights: 2, guests: 2, amount: '1,500 ETB', hours: 48 };
  const sale = { ...base, order: product, summary: who, total: 900, currency: 'ETB' };
  return [
    emails.newRequestEmail(lang, { ...base, item: who, requested: who, quantity: 2, listed: who, days: 7, terms: { details: null, unit: null, deliveries: null } }),
    ...FARMS.slice(0, 2).map((details) => emails.newRequestEmail(lang, { ...base, item: who, requested: who, quantity: 2, listed: null, days: 7, terms: { details, unit: 'litre', deliveries: 14 } })),
    ...(['room', 'vehicle', 'machine'] as const).map((kind) => emails.newStayEmail(lang, { ...stay, kind, filled: { transport: TRIPS[5], job: JOBS[4] } })),
    emails.newTourEmail(lang, { ...base, name: who, people: 2, day: '12 Jan 2027', amount: '1,500 ETB', hours: 48 }),
    emails.newOrderEmail(lang, { ...sale, discount: { amount: 50, code: '10' }, delivery: { zone: who, fee: 100 } }),
    emails.newOrderEmail(lang, { ...sale, discount: null, delivery: 'pickup' }),
    emails.newOrderEmail(lang, { ...sale, discount: null, delivery: null }),
    emails.newMenuOrderEmail(lang, { ...sale, deliverTo: who, readyAt: at }),
    emails.newMenuOrderEmail(lang, { ...sale, deliverTo: null, readyAt: null }),
    emails.newDateRequestEmail(lang, { ...base, kind: 'catering', what: 'Catering', day: '12 Jan 2027', guests: 40, notes: who }),
    ...EVENT_TYPES.map((what) => emails.newDateRequestEmail(lang, { ...base, kind: 'event', what, day: '12 Jan 2027', guests: 1, notes: null })),
    ...[...TRIPS.map((transport) => ({ transport })), ...JOBS.map((job) => ({ job })), ...FARMS.map((farm) => ({ farm }))]
      .map((filled) => emails.newQuoteEmail(lang, { ...base, service: who, details: who, filled, budget: 'Under 10,000 ETB', neededBy: '12 Jan 2027' })),
    emails.newJobApplicationEmail(lang, { ...base, job: who, notes: who, days: 30 }),
    emails.newSchoolApplicationEmail(lang, { ...base, program: who, child: who, term: who, days: 30 }),
    ...(['view', 'visit', 'see'] as const).map((see) => emails.newEnquiryEmail(lang, { ...base, order: order('enquiry', `${see === 'visit' ? 'Site visit' : 'Viewing'}: ${who}`), name: who, day: 'Tue 12 Jan', see, message: who, days: 14 })),
    emails.newEnquiryEmail(lang, { ...base, order: order('enquiry', `Question: ${who}`), name: who, day: null, see: 'view', message: who, days: 14 }),
    ...['sample', 'offer'].map((kind) => emails.newLotRequestEmail(lang, { ...base, order: order('quote', `${kind === 'sample' ? 'Sample' : 'Offer'}: ${who}`), kind, details: FARMS[4], message: who })),
    emails.newEnrolmentEmail(lang, { ...base, order: order('enrolment', `${who} · starts 12 Jan 2027`), what: who, days: 3 }),
    emails.newAppointmentEmail(lang, { ...base, order: appointment, people: 3, filled: { transport: TRIPS[0] } }),
    emails.bookingConfirmedByGuestEmail(lang, { order: appointment }),
    emails.bookingConfirmedByGuestEmail(lang, { order: { ...appointment, buyer_name: null } }),
    ...[emails.paymentReportedEmail, emails.reportedOrderClosedEmail, emails.paymentReminderEmail].map((write) => write(lang, { order: product, url: URL_ })),
  ];
}

describe('seller emails', () => {
  it('leaves no English in the Amharic ones, and marks them as Amharic', () => {
    for (const { subject, html } of all('am')) {
      const text = `${subject} ${html.replace(/<[^>]+>/g, ' ')}`.replace(/ETB|N[oO]d[bB]usiness/g, '');
      expect(text.match(/[A-Za-z]{2,}/g)).toBeNull();
      expect(text).not.toMatch(/undefined|null|NaN/);
      expect(html.startsWith('<div lang="am">')).toBe(true);
    }
  });

  it('writes the same emails in English, with no Amharic but the names', () => {
    for (const { subject, html } of all('en', 'Name')) expect(`${subject} ${html}`.replace(new RegExp(NAME, 'g'), '')).not.toMatch(/[\u1200-\u137F]|undefined|null|NaN/);
  });

  it('keeps the numbers and the links in both languages', () => {
    const facts = (html: string) => [...html.matchAll(/href="[^"]*"|\d[\d,.:]*\d|\d/g)].map((m) => m[0]).filter((v) => v !== '2027').sort();
    const [en, am] = (['en', 'am'] as const).map((lang) => all(lang));
    en.forEach(({ html }, i) => expect({ i, facts: facts(am[i].html) }).toEqual({ i, facts: facts(html) }));
  });

  it('escapes what people typed', () => {
    for (const lang of ['en', 'am'] as const) for (const { html } of all(lang, '<img src=x>')) expect(html).not.toContain('<img');
  });

  it('has an Amharic word for every choice on the request forms', () => {
    for (const list of [HOME_SIZES, VEHICLE_KINDS, GUARD_SHIFTS, GUARD_SITES, PLACE_KINDS, PLAN_STATUSES, ROOF_KINDS, SOLAR_LOADS, ANIMALS, EXPORT_UNITS, UNITS]) {
      for (const word of list) expect(amharicWord(word)).not.toMatch(/[A-Za-z]/);
    }
    for (const range of [...BUDGET_RANGES, ...PROJECT_BUDGETS]) expect(amharicBudget(range).replace('ETB', '')).not.toMatch(/[A-Za-z]/);
  });

  it('writes what was filled in on one line, and nothing for an empty form', () => {
    expect(orderDetails('am', { transport: TRIPS[3] })[0]).toBe('ሰላም → ሰላም · 2 ክፍሎች · 3ኛ ፎቅ፣ ሊፍት የለውም → ምድር ቤት');
    expect(orderDetails('am', { farm: FARMS[0] })[0]).toBe('2 ሊትር፣ በየቀኑ ለ2 ሳምንት (14 ጊዜ)፣ የማድረሻ ቀን 2027-01-12');
    expect(orderDetails('am', { transport: null, job: {} })).toEqual([]);
  });
});
