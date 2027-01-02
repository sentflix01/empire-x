/** Every notification in English and Amharic (lib/notices.ts, lib/orderNotices.ts). */
import * as general from '../lib/notices';
import * as orders from '../lib/orderNotices';
import { messagePreview } from '../lib/messaging';
import type { Notice } from '../lib/notices';

jest.mock('../db/pool', () => ({ __esModule: true, default: { query: jest.fn() } }));

const at = new Date('2027-01-12T11:30:00Z'); // Tue 12 Jan 2027, 14:30 in Addis Ababa
const day = 'Tue 12 Jan';

/** Every text, with every optional part on and off. `who` stands for anything a person typed. */
function all(who: string): Notice[] {
  const g = general; const o = orders;
  const order = (product_type: string, product_title: string, more = {}) => ({ product_type, product_title, buyer_name: who, total_price: '1500', currency: 'ETB', quantity: 2, payment_expires_at: at.toISOString(), unit_price: 1, ...more });
  const product = order('product', `${who} + 2 more`);
  const visit = order('appointment', `${who} · Tue 12 Jan, 14:30`, { learner_name: who, staff_name: who });
  const nobody = { ...product, buyer_name: null };
  const preview = { en: who, am: who };
  const farm = { amount: 2, unit: 'litre' };
  const people = [who, null];
  return [
    ...people.flatMap((p) => [g.likedNotice(p), g.reactedNotice(p, '👍'), g.commentedNotice(p, who, false), g.commentedNotice(p, who, true), g.repliedNotice(p, who), g.followRequestNotice(p), g.followAcceptedNotice(p),
      g.messageNotice(p, null, preview), g.messageNotice(p, { business: who }, preview), g.messageNotice(p, { group: p }, preview), g.messageRequestNotice(p, preview), g.partnerInviteNotice(p), g.loyaltyFullNotice(who, p)]),
    g.lowStockNotice(who, 3), g.priceDropNotice(who, 900, 'ETB', 1000), g.sitePublishedNotice(who), g.businessClosedNotice(who), g.deletionApprovedNotice(who, '2027-01-12', 3, who), g.deletionRejectedNotice(who, who),
    g.planPaidNotice(who, at), g.planPaymentFailedNotice(), ...[0, 3, 7, 9, 10].flatMap((d) => people.map((p) => g.planEndedNotice(p, d, at))),
    ...people.flatMap((p) => [g.planEndsSoonNotice(p, true, at, true), g.planEndsSoonNotice(p, false, at, false), g.movedToFreeNotice(p, true), g.movedToFreeNotice(p, false)]),
    g.membershipEndedNotice(who, who, at), g.membershipEndedNotice(who, who, null), g.membershipEndsNotice(who, who, at), g.availableNowNotice(who, who), g.availableNowNotice(who, null), g.someoneWaitingNotice(who),
    g.emailAddedNotice(who), g.withdrawalNotice(who, 900), g.reportClosedNotice(true), g.reportClosedNotice(false), g.siteRestoredNotice(true, who), g.siteRestoredNotice(false, who),
    g.rewardNotice(who, 'customers', who), g.rewardNotice(null, 'rating', null), g.credentialRemovedNotice(who, who),
    ...['post', 'listing', 'comment', 'message', 'review', 'website', 'account'].flatMap((label) => [...['remove_content', 'warn', 'ban'].map((a) => g.decisionNotice(a, label, who, { en: '', am: g.APPEAL_HINT_AM })), ...['dismiss', 'remove_content', 'warn', 'ban'].map((a) => g.reportOutcomeNotice(label, a))]),
    ...['remove_content', 'warn', 'ban'].map((a) => g.appealReceivedNotice(a)), ...(Object.keys(g.APPEAL_CHANGES) as Array<keyof typeof g.APPEAL_CHANGES>).map((c) => g.appealDecidedNotice(c, who)),
    o.newRequestNotice({ item: who, requested: who, quantity: 2, buyer: who, listed: who, terms: { details: null, unit: null, deliveries: null } }), o.newRequestNotice({ item: who, requested: who, quantity: 2, buyer: who, listed: null, terms: { details: farm, unit: 'litre', deliveries: 14 } }),
    ...(['room', 'vehicle', 'machine'] as const).map((kind) => o.newStayNotice({ name: who, buyer: who, kind, count: 2, from: '2027-01-12', to: '2027-01-14', amount: '1,500 ETB', filled: kind === 'room' ? {} : kind === 'vehicle' ? { transport: { with_driver: true } } : { job: { with_operator: true } }, hours: 48 })),
    o.newTourNotice({ name: who, buyer: who, people: 2, day, amount: '1,500 ETB', hours: 48 }), o.newOrderNotice(product, who, who), o.newCartOrderNotice(product), o.newCartOrderNotice(nobody),
    o.newMenuOrderNotice(product, who, who, null, at), o.newMenuOrderNotice(product, who, who, who, null),
    ...['Wedding', 'Engagement', 'Birthday', 'Meeting or conference', 'Holiday party', 'Other'].map((what) => o.newDateRequestNotice({ kind: 'event', what, day, guests: 50, buyer: who })), o.newDateRequestNotice({ kind: 'catering', what: 'Catering', day, guests: 50, buyer: who }),
    o.newQuoteNotice({ service: who, buyer: who, filled: { job: { roof: 'Tin roof', site_area: who } }, budget: 'Under 10,000 ETB', neededBy: '12 Jan 2027' }), o.newQuoteNotice({ service: who, buyer: who, filled: {}, budget: null, neededBy: null }),
    o.newJobApplicationNotice(who, who), o.newSchoolApplicationNotice(who, who, who, who), ...(['view', 'visit', 'see'] as const).map((see) => o.newEnquiryNotice(order('enquiry', `Viewing: ${who}`), who, who, day, see)), o.newEnquiryNotice(order('enquiry', `Question: ${who}`), who, who, null, 'see'),
    o.newLotRequestNotice(order('quote', `Sample: ${who}`), 'sample', farm, who), o.newLotRequestNotice(order('quote', `Offer: ${who}`), 'offer', farm, who),
    ...(['waiting', 'signed-up', 'asks'] as const).flatMap((state) => [o.newEnrolmentNotice(visit, who, who, state), o.newEnrolmentNotice(product, who, who, state)]),
    o.giftOrderedNotice(who, who, true), o.giftOrderedNotice(who, who, false), o.membershipOrderedNotice(who, who), o.newAppointmentNotice(visit, who, 4, { transport: { with_driver: true } }), o.newAppointmentNotice(product, who, 1, {}),
    ...[product, nobody].flatMap((x) => [o.bookingConfirmedByGuestNotice(x), o.bookingCancelledNotice(x), o.enrolmentCancelledNotice(x), o.enrolmentCancelledNotice({ ...x, waitlisted: true }), o.paymentReportedNotice(x, who), o.paymentReportedNotice(x, null), o.paymentReportedPush(x), o.reportedOrderClosedPush(x), o.paymentReminderNotice(x)]),
    o.paymentConfirmedNotice(product, at), o.paymentConfirmedNotice(product, null), o.paymentMissingNotice(product), o.bookingPricedNotice(visit, true), o.bookingPricedNotice(visit, false), o.requestPricedNotice(product),
    o.placeFreeNotice({ ...product, status: 'confirmed' }), o.placeFreeNotice(product), ...['admission', 'enquiry', 'application', 'product'].map((t) => o.requestDeclinedNotice(order(t, who))),
    ...[o.depositNotPaidNotice, o.bookingReleasedNotice, o.bookingClosedNotice, o.menuOrderClosedNotice, o.menuOrderUnconfirmedNotice, o.waitingListClosedNotice, o.enrolmentLapsedNotice, o.enrolmentUnconfirmedNotice, o.requestLapsedNotice, o.codLapsedNotice, o.codUnconfirmedNotice, o.orderExpiredBuyerNotice, o.orderCompletedNotice, o.saleCompletedNotice, o.chapaPaidBuyerNotice, o.chapaPaidSellerNotice, o.chapaPaidSellerPush].map((write) => write(product)),
    o.enrolmentLapsedNotice({ ...product, class_id: 1 }), ...['enquiry', 'application', 'admission'].map((t) => o.unansweredNotice(order(t, who), 14)), ...['room', 'rental', 'tour'].map((t) => o.stayLapsedNotice(order(t, who), 48)), o.stayLapsedNotice(order('rental', who, { job_details: {} }), 48),
    o.orderExpiredSellerNotice({ ...product, unit_price: null }, false), o.orderExpiredSellerNotice(product, true), o.orderExpiredSellerNotice(product, false),
    ...['Packed', 'Picked Up', 'In Transit', 'Out for Delivery', 'Delivered'].map((status) => o.deliveryNotice(order('product', who), status, null)), o.deliveryNotice(product, 'Packed', who),
    o.returnRequestedNotice(who), o.returnDecidedNotice(who, '900 ETB'), o.returnDecidedNotice(who, null), o.accountClosedOrderNotice({ product_title: who }), o.accountClosedOrderNotice({ product_title: null }), o.appointmentReminderNotice(visit, who, at), o.appointmentReminderNotice(product, null, at),
  ];
}

const AMHARIC = /[\u1200-\u137f]/;
it('leaves no English in the Amharic, and no Amharic in the English', () => {
  for (const n of all('ሰላም')) {
    const am = `${n.am.title} ${n.am.body}`;
    // Names and money stay as they are; "Billing history" is what the page is still called.
    expect(am.replace(/\b(ETB|Nodbusiness|Chapa|Billing history)\b|\/appeal/g, '')).not.toMatch(/[A-Za-z]/);
    expect(am).not.toMatch(/undefined|null|NaN/);
  }
  for (const n of all('Selam')) {
    expect(`${n.title} ${n.body}`).not.toMatch(AMHARIC);
    expect(`${n.title} ${n.body}`).not.toMatch(/undefined|null|NaN/);
  }
});

it('says something in both languages, and the same amounts', () => {
  for (const n of all('Selam')) {
    expect(Boolean(n.am.title)).toBe(Boolean(n.title));
    expect(Boolean(n.am.body)).toBe(Boolean(n.body));
    for (const text of [n.title, n.body]) for (const amount of text.match(/[\d,]+(?= ETB)/g) ?? []) expect(`${n.am.title} ${n.am.body}`).toContain(amount);
  }
});

it('uses every text there is', () => {
  const listed = all.toString();
  for (const name of [...Object.keys(general), ...Object.keys(orders)].filter((k) => /(Notice|Push)$/.test(k) && !['saveNotice'].includes(k))) expect(listed).toContain(`.${name}`);
});

it('keeps the way to appeal in a long decision', () => {
  const n = general.decisionNotice('warn', 'post', 'x'.repeat(1000), { en: 'HOW TO APPEAL', am: general.APPEAL_HINT_AM });
  expect(n.body.endsWith('HOW TO APPEAL')).toBe(true);
  expect(n.am.body.endsWith(general.APPEAL_HINT_AM)).toBe(true);
  expect(Math.max(n.body.length, n.am.body.length)).toBeLessThanOrEqual(1000);
});

it('describes a photo or a shared order in the chat in both languages', () => {
  expect(messagePreview('image', '')).toBe('📷 Photo');
  expect(messagePreview('image', '', 'am')).toBe('📷 ፎቶ');
  const card = JSON.stringify({ kind: 'order', title: 'Coffee' });
  expect(messagePreview('context', card)).toBe('📦 Order: Coffee');
  expect(messagePreview('context', card, 'am')).toBe('📦 ትዕዛዝ፦ Coffee');
  expect(messagePreview('text', 'Hi  there', 'am')).toBe('Hi there');
});

it('names the day in Addis Ababa in both languages, also just after midnight there', () => {
  const end = new Date('2027-01-12T22:30:00Z'); // 01:30 on 13 January in Addis Ababa
  for (const n of [general.planPaidNotice('Pro', end), general.planEndedNotice('Cafe', 3, end), general.planEndsSoonNotice('Cafe', false, end, true)]) {
    expect(n.body).toContain('13 January 2027');
    expect(n.am.body).toContain('13 ጃንዋሪ 2027');
  }
  const { buildRenewalReminderHtml, buildLegacyGrantHtml } = require('../scripts/business-subscription-lifecycle');
  expect(buildRenewalReminderHtml('Cafe', end, false, 'https://example.test', true)).toContain('13 January 2027');
  expect(buildLegacyGrantHtml('Cafe', end, 'https://example.test')).toContain('13 January 2027');
});

it.each([['Other', 'for an event with'], ['Engagement', 'for an engagement with'], ['Wedding', 'for a wedding with']])('asks about a date in correct English (%s)', (what, words) => {
  expect(orders.newDateRequestNotice({ kind: 'event', what, day, guests: 20, buyer: 'Selam' }).body).toContain(words);
  const { newDateRequestEmail } = require('../lib/sellerEmails');
  expect(newDateRequestEmail('en', { kind: 'event', what, day, guests: 20, buyer: 'Selam', notes: null }).html).toContain(`asks about <strong>${words.slice(4, -5)}</strong>`);
});
