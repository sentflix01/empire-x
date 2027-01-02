/**
 * The emails a seller gets about orders, bookings and requests, in English and Amharic side by side.
 * The language is the one their account uses (users.language, migrate151); English when it is not known.
 * Every value from a person is escaped here; the mailer cleans the subject. The customer's emails: lib/orderEmails.ts.
 */
import { escapeHtml as e } from './emailText';
import { EVENTS, eventEn, amDate, amWhen, amharicTitle, both, link, title, type Order } from './orderEmails';
import { amharicBudget, amharicWord, orderDetails, type Filled } from './orderDetails';
import { BOOKING_TIME_ZONE } from './roomAvailability';

const s = (n: number) => (n === 1 ? '' : 's');
const note = (text: string | null) => (text ? `<p>${e(text)}</p>` : '');

// ── A new order, booking or request ──────────────────────────────────────────

export const newRequestEmail = both<{
  item: string; requested: string; quantity: number; buyer: string; listed: string | null; days: number;
  /** Farm items (Agriculture audit F-002): how much, how often, which day. */
  terms: { details: Filled['farm']; unit: string | null; deliveries: number | null };
}>(
  (p) => {
    const what = p.terms.details ? `${p.requested} (${orderDetails('en', { farm: p.terms.details })[0] || `${p.quantity}×`})` : `${p.quantity}× ${p.requested}`;
    const per = p.terms.unit ? `Set the price per ${p.terms.unit} to confirm it${p.terms.deliveries ? `; the total counts all ${p.terms.deliveries} deliveries` : ''}.` : 'Set the price to confirm it.';
    return {
      subject: `New request: ${p.item}`,
      html: `<p>${e(p.buyer)} requested ${e(what)}${p.listed ? ` (listed as ${e(p.listed)})` : ''}. ${e(per)}</p><p>Open Orders in NodBusiness to set the price and confirm it, or decline it. Requests without an answer expire after ${p.days} days.</p>`,
    };
  },
  (p) => {
    const what = p.terms.details ? `«${p.requested}» (${orderDetails('am', { farm: p.terms.details })[0] || `${p.quantity}×`})` : `${p.quantity}× «${p.requested}»`;
    const per = p.terms.unit ? `ለማረጋገጥ የአንድ ${amharicWord(p.terms.unit)} ዋጋ ያስገቡ${p.terms.deliveries ? `፤ ጠቅላላው ሁሉንም ${p.terms.deliveries} ማድረሻዎች ያካትታል` : ''}።` : 'ለማረጋገጥ ዋጋውን ያስገቡ።';
    return {
      subject: `አዲስ ጥያቄ፦ ${p.item}`,
      html: `<p>${e(p.buyer)} ${e(what)} ጠይቀዋል${p.listed ? ` (የተዘረዘረው ዋጋ፦ ${e(p.listed)})` : ''}። ${e(per)}</p><p>ዋጋውን አስገብተው ለማረጋገጥ ወይም ላለመቀበል በNodBusiness ውስጥ «ትዕዛዞች»ን ይክፈቱ። መልስ ያላገኙ ጥያቄዎች ከ${p.days} ቀናት በኋላ ጊዜያቸው ያልፋል።</p>`,
    };
  },
);

const RENTED = { room: { en: 'room', am: 'ክፍሎቹ' }, vehicle: { en: 'vehicle', am: 'ተሽከርካሪዎቹ' }, machine: { en: 'machine', am: 'ማሽኖቹ' } } as const;
export const newStayEmail = both<{
  name: string; buyer: string; kind: keyof typeof RENTED; count: number; from: string; to: string; nights: number; guests: number; amount: string; hours: number; filled: Filled;
}>(
  (p) => {
    const extra = orderDetails('en', p.filled).join(' · ');
    const hired = p.kind !== 'room';
    return {
      subject: `New booking request: ${p.name}`,
      html: `<p>${e(p.buyer)} asks for ${p.count}× ${e(p.name)} from ${e(p.from)} to ${e(p.to)} (${p.nights} ${hired ? 'day' : 'night'}${s(p.nights)}, ${p.guests} ${hired ? 'people' : `guest${s(p.guests)}`}): ${e(p.amount)}.</p>
       ${note(extra)}<p>The ${RENTED[p.kind].en}s are held for ${p.hours} hours. Open Orders in NodBusiness to confirm the price or decline.</p>`,
    };
  },
  (p) => {
    const extra = orderDetails('am', p.filled).join(' · ');
    const hired = p.kind !== 'room';
    return {
      subject: `አዲስ የቦታ ማስያዣ ጥያቄ፦ ${p.name}`,
      html: `<p>${e(p.buyer)} ከ${e(p.from)} እስከ ${e(p.to)} ${p.count}× «${e(p.name)}» ጠይቀዋል (${p.nights} ${hired ? 'ቀን' : 'ሌሊት'}፣ ${p.guests} ${hired ? 'ሰው' : 'እንግዳ'})፦ ${e(p.amount)}።</p>
       ${note(extra)}<p>${RENTED[p.kind].am} ለ${p.hours} ሰዓታት ተይዘዋል። ዋጋውን ለማረጋገጥ ወይም ላለመቀበል በNodBusiness ውስጥ «ትዕዛዞች»ን ይክፈቱ።</p>`,
    };
  },
);

export const newTourEmail = both<{ name: string; buyer: string; people: number; day: string; amount: string; hours: number }>(
  (p) => ({
    subject: `New tour booking: ${p.name}`,
    html: `<p>${e(p.buyer)} asks for <strong>${p.people}</strong> seat${s(p.people)} on ${e(p.name)}, leaving <strong>${e(p.day)}</strong>: ${e(p.amount)}.</p>
       <p>The seats are held for ${p.hours} hours. Open Orders in NodBusiness to confirm the price or decline.</p>`,
  }),
  (p) => ({
    subject: `አዲስ የጉዞ ቦታ ማስያዣ፦ ${p.name}`,
    html: `<p>${e(p.buyer)} <strong>${e(amDate(p.day))}</strong> በሚነሳው «${e(p.name)}» ላይ <strong>${p.people}</strong> ቦታ ጠይቀዋል፦ ${e(p.amount)}።</p>
       <p>ቦታዎቹ ለ${p.hours} ሰዓታት ተይዘዋል። ዋጋውን ለማረጋገጥ ወይም ላለመቀበል በNodBusiness ውስጥ «ትዕዛዞች»ን ይክፈቱ።</p>`,
  }),
);

export const newOrderEmail = both<{
  order: Order; buyer: string; summary: string; total: number; currency: string;
  discount: { amount: number; code: string | undefined } | null; delivery: { zone: string; fee: number } | 'pickup' | null;
}>(
  (p) => {
    const extras = [p.discount && `discount ${p.discount.amount} (${p.discount.code})`, p.delivery === 'pickup' ? 'pickup' : p.delivery && `delivery to ${p.delivery.zone} ${p.delivery.fee}`].filter(Boolean).join(', ');
    return {
      subject: `New order: ${title(p.order)}`,
      html: `<p>${e(p.buyer)} ordered ${e(p.summary)}${extras ? ` (${e(extras)})` : ''}. Total ${p.total} ${e(p.currency)}.</p><p>They will pay you directly. Confirm the payment in your Orders once you receive it.</p>`,
    };
  },
  (p) => {
    const extras = [p.discount && `ቅናሽ ${p.discount.amount} (${p.discount.code})`, p.delivery === 'pickup' ? 'መጥተው ይወስዳሉ' : p.delivery && `ወደ ${p.delivery.zone} ማድረሻ ${p.delivery.fee}`].filter(Boolean).join('፣ ');
    return {
      subject: `አዲስ ትዕዛዝ፦ ${amharicTitle(p.order)}`,
      html: `<p>${e(p.buyer)} አዘዋል፦ ${e(p.summary)}${extras ? ` (${e(extras)})` : ''}። ጠቅላላ ${p.total} ${e(p.currency)}።</p><p>ክፍያውን በቀጥታ ለእርስዎ ይከፍላሉ። ገንዘቡ ሲደርስዎ በ«ትዕዛዞች» ውስጥ ክፍያውን ያረጋግጡ።</p>`,
    };
  },
);

export const newMenuOrderEmail = both<{ order: Order; buyer: string; summary: string; deliverTo: string | null; readyAt: Date | null; total: number; currency: string }>(
  (p) => {
    const when = p.readyAt ? p.readyAt.toLocaleString('en-GB', { timeZone: BOOKING_TIME_ZONE, weekday: 'short', hour: '2-digit', minute: '2-digit' }) : 'as soon as possible';
    return {
      subject: `New order: ${title(p.order)}`,
      html: `<p>${e(p.buyer)} ordered ${e(p.summary)} for ${p.deliverTo === null ? 'pickup' : `delivery to ${e(p.deliverTo)}`}, ready <strong>${e(when)}</strong>. Total ${p.total} ${e(p.currency)}.</p><p>See it in your Orders.</p>`,
    };
  },
  (p) => ({
    subject: `አዲስ ትዕዛዝ፦ ${amharicTitle(p.order)}`,
    html: `<p>${e(p.buyer)} አዘዋል፦ ${e(p.summary)}። ${p.deliverTo === null ? 'መጥተው ይወስዳሉ' : `የሚደርስበት ቦታ፦ ${e(p.deliverTo)}`}። መዘጋጀት ያለበት፦ <strong>${p.readyAt ? e(amWhen(p.readyAt, { weekday: 'short' })) : 'በተቻለ ፍጥነት'}</strong>። ጠቅላላ ${p.total} ${e(p.currency)}።</p><p>በ«ትዕዛዞች» ውስጥ ይመልከቱት።</p>`,
  }),
);

/** A catering request or a date for an event. `what` is one of EVENT_TYPES, or "Catering". */
export const newDateRequestEmail = both<{ kind: 'catering' | 'event'; what: string; day: string; guests: number; buyer: string; notes: string | null }>(
  (p) => ({
    subject: p.kind === 'catering' ? `Catering request: ${p.day}` : `Date request: ${p.what}, ${p.day}`,
    html: `<p>${e(p.buyer)} ${p.kind === 'catering' ? 'asks for catering' : `asks about <strong>${e(eventEn(p.what))}</strong>`} on <strong>${e(p.day)}</strong> for <strong>${p.guests}</strong> guest${s(p.guests)}${p.notes ? ':' : '.'}</p>${note(p.notes)}<p>Set the price in your Orders to reply.</p>`,
  }),
  (p) => {
    const what = EVENTS[p.what] ?? p.what;
    return {
      subject: p.kind === 'catering' ? `የምግብ ዝግጅት ጥያቄ፦ ${amDate(p.day)}` : `የቀን ጥያቄ፦ ${what}፣ ${amDate(p.day)}`,
      html: `<p>${e(p.buyer)} ${p.kind === 'catering' ? 'የምግብ ዝግጅት' : 'ስለ ዝግጅት ቀን'} ጠይቀዋል${p.kind === 'catering' ? '' : `፦ <strong>${e(what)}</strong>`}። ቀን፦ <strong>${e(amDate(p.day))}</strong>። የእንግዶች ብዛት፦ <strong>${p.guests}</strong>።</p>${note(p.notes)}<p>መልስ ለመስጠት በ«ትዕዛዞች» ውስጥ ዋጋውን ያስገቡ።</p>`,
    };
  },
);

export const newQuoteEmail = both<{ service: string; buyer: string; details: string; filled: Filled; budget: string | null; neededBy: string | null }>(
  (p) => {
    const extra = [...orderDetails('en', p.filled), p.budget && `budget ${p.budget}`, p.neededBy && `needed by ${p.neededBy}`].filter(Boolean).join(', ');
    return {
      subject: `Quote request: ${p.service}`,
      html: `<p>${e(p.buyer)} asks for a quote for <strong>${e(p.service)}</strong>${extra ? ` (${e(extra)})` : ''}:</p><p>${e(p.details)}</p><p>Set the price in your Orders to reply, or decline.</p>`,
    };
  },
  (p) => {
    const extra = [...orderDetails('am', p.filled), p.budget && `በጀት፦ ${amharicBudget(p.budget)}`, p.neededBy && `የሚፈለግበት ቀን፦ ${amDate(p.neededBy)}`].filter(Boolean).join('፣ ');
    return {
      subject: `የዋጋ ጥያቄ፦ ${p.service}`,
      html: `<p>${e(p.buyer)} የ<strong>«${e(p.service)}»</strong> ዋጋ ጠይቀዋል${extra ? ` (${e(extra)})` : ''}፦</p><p>${e(p.details)}</p><p>መልስ ለመስጠት በ«ትዕዛዞች» ውስጥ ዋጋውን ያስገቡ፤ ካልፈለጉ ጥያቄውን አይቀበሉ።</p>`,
    };
  },
);

export const newJobApplicationEmail = both<{ job: string; buyer: string; notes: string | null; days: number }>(
  (p) => ({
    subject: `New application: ${p.job}`,
    html: `<p>${e(p.buyer)} applied for <strong>${e(p.job)}</strong>.</p>${note(p.notes)}<p>Their contact details are in your Orders. Applications close after ${p.days} days.</p>`,
  }),
  (p) => ({
    subject: `አዲስ ማመልከቻ፦ ${p.job}`,
    html: `<p>${e(p.buyer)} ለ<strong>«${e(p.job)}»</strong> አመልክተዋል።</p>${note(p.notes)}<p>የአድራሻ መረጃቸው በ«ትዕዛዞች» ውስጥ ይገኛል። ማመልከቻዎች ከ${p.days} ቀናት በኋላ ይዘጋሉ።</p>`,
  }),
);

export const newSchoolApplicationEmail = both<{ program: string; child: string; term: string; buyer: string; days: number }>(
  (p) => ({
    subject: `New application: ${p.program}`,
    html: `<p>${e(p.buyer)} applied for a place for <strong>${e(p.child)}</strong> in ${e(p.program)}, starting ${e(p.term)}.</p><p>The parent's contact details are in your Orders. Applications close after ${p.days} days.</p>`,
  }),
  (p) => ({
    subject: `አዲስ ማመልከቻ፦ ${p.program}`,
    html: `<p>${e(p.buyer)} በ«${e(p.program)}» ለ<strong>${e(p.child)}</strong> ቦታ አመልክተዋል። የሚጀምሩበት ጊዜ፦ ${e(p.term)}።</p><p>የወላጅ አድራሻ መረጃ በ«ትዕዛዞች» ውስጥ ይገኛል። ማመልከቻዎች ከ${p.days} ቀናት በኋላ ይዘጋሉ።</p>`,
  }),
);

/** A question about something listed (a car, a property, an animal), or a day to come and see it. */
export const newEnquiryEmail = both<{ order: Order; name: string; buyer: string; day: string | null; see: 'view' | 'visit' | 'see'; message: string | null; days: number }>(
  (p) => ({
    subject: title(p.order),
    html: `<p>${e(p.buyer)} ${p.day ? `would like to ${p.see} ${e(p.name)} on ${e(p.day)}` : `has a question about ${e(p.name)}`}.</p>${note(p.message)}<p>Their contact details are in your Orders. Enquiries close after ${p.days} days.</p>`,
  }),
  (p) => ({
    subject: amharicTitle(p.order),
    html: `<p>${e(p.buyer)} ${p.day ? `${e(amDate(p.day))} «${e(p.name)}» ${p.see === 'visit' ? 'መጎብኘት' : 'ማየት'} ይፈልጋሉ` : `ስለ «${e(p.name)}» ጥያቄ አላቸው`}።</p>${note(p.message)}<p>የአድራሻ መረጃቸው በ«ትዕዛዞች» ውስጥ ይገኛል። ጥያቄዎች ከ${p.days} ቀናት በኋላ ይዘጋሉ።</p>`,
  }),
);

/** An export lot (Agriculture audit F-006): a sample, or a price for an amount. */
export const newLotRequestEmail = both<{ order: Order; kind: string; details: NonNullable<Filled['farm']>; buyer: string; message: string | null }>(
  (p) => ({
    subject: title(p.order),
    html: `<p>${e(p.buyer)} asks for ${p.kind === 'sample' ? 'a sample' : 'an offer'}: ${e(orderDetails('en', { farm: p.details })[0])}.</p>${note(p.message)}<p>Set the price in your Orders to reply, or decline.</p>`,
  }),
  (p) => ({
    subject: amharicTitle(p.order),
    html: `<p>${e(p.buyer)} ${p.kind === 'sample' ? 'ናሙና' : 'የዋጋ ማቅረቢያ'} ጠይቀዋል፦ ${e(orderDetails('am', { farm: p.details })[0])}።</p>${note(p.message)}<p>መልስ ለመስጠት በ«ትዕዛዞች» ውስጥ ዋጋውን ያስገቡ፤ ካልፈለጉ ጥያቄውን አይቀበሉ።</p>`,
  }),
);

export const newEnrolmentEmail = both<{ order: Order; what: string; buyer: string; days: number }>(
  (p) => ({
    subject: `New enrolment: ${p.what}`,
    html: `<p>${e(p.buyer)} asks to enrol${p.order.learner_name ? ` for ${e(p.order.learner_name)}` : ''} in <strong>${e(title(p.order))}</strong>.</p><p>Confirm it in your Orders within ${p.days} days, or decline.</p>`,
  }),
  (p) => ({
    subject: `አዲስ ምዝገባ፦ ${p.what}`,
    html: `<p>${e(p.buyer)} ${p.order.learner_name ? `${e(p.order.learner_name)}ን ` : ''}በ<strong>«${e(amharicTitle(p.order))}»</strong> ${p.order.learner_name ? 'ለማስመዝገብ' : 'ለመመዝገብ'} ጠይቀዋል።</p><p>በ${p.days} ቀናት ውስጥ በ«ትዕዛዞች» ያረጋግጡት፤ ካልፈለጉ አይቀበሉት።</p>`,
  }),
);

export const newAppointmentEmail = both<{ order: Order; buyer: string; people: number; filled: Filled }>(
  (p) => ({
    subject: `New booking: ${title(p.order)}`,
    html: `<p>${e(p.buyer)} booked <strong>${e(title(p.order))}</strong>${p.people > 1 ? ` for ${p.people} people` : ''}.</p>${note(orderDetails('en', p.filled).join(' · '))}<p>See it in your Orders.</p>`,
  }),
  (p) => ({
    subject: `አዲስ ቀጠሮ፦ ${amharicTitle(p.order)}`,
    html: `<p>${e(p.buyer)} <strong>«${e(amharicTitle(p.order))}»</strong> ${p.people > 1 ? `ለ${p.people} ሰዎች ` : ''}ይዘዋል።</p>${note(orderDetails('am', p.filled).join(' · '))}<p>በ«ትዕዛዞች» ውስጥ ይመልከቱት።</p>`,
  }),
);

/** A guest opened the link in their email, so the booking is real (lib/bookingHolds.ts). */
export const bookingConfirmedByGuestEmail = both<{ order: Order }>(
  ({ order }) => ({
    subject: `New booking: ${title(order)}`,
    html: `<p>${e(order.buyer_name || 'A customer')} booked <strong>${e(title(order))}</strong> and confirmed it from their email.</p><p>Open Orders in NodBusiness to see it and answer.</p>`,
  }),
  ({ order }) => ({
    subject: `አዲስ ቦታ ማስያዣ፦ ${amharicTitle(order)}`,
    html: `<p>${e(order.buyer_name || 'አንድ ደንበኛ')} <strong>«${e(amharicTitle(order))}»</strong> ይዘው ከኢሜላቸው አረጋግጠዋል።</p><p>ለማየት እና መልስ ለመስጠት በNodBusiness ውስጥ «ትዕዛዞች»ን ይክፈቱ።</p>`,
  }),
);

// ── The buyer says they paid (lib/paymentReportAlerts.ts) ────────────────────

const closingEn = (order: Order) => new Date(String(order.payment_expires_at)).toLocaleString('en-GB', {
  timeZone: BOOKING_TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
});
const closingAm = (order: Order) => amWhen(new Date(String(order.payment_expires_at)), { weekday: 'short', day: 'numeric', month: 'short' });
/** What the buyer said, one line each. */
function report(order: Order, labels: [string, string, string, string], name: string, nobody: string, mark: string): string {
  const amount = order.total_price === null || order.total_price === undefined ? '' : `${Number(order.total_price).toLocaleString('en-US')} ${String(order.currency ?? '')}`;
  const values = [name, amount, order.buyer_name || nobody, order.payment_reference];
  return `<p>${values.flatMap((value, i) => (value ? [`${labels[i]}${mark} <strong>${e(value)}</strong>`] : [])).join('<br>')}</p>`;
}
const reportEn = (order: Order) => report(order, ['Order', 'Order total', 'Buyer', 'Payment reference'], title(order), 'The buyer', ':');
const reportAm = (order: Order) => report(order, ['ትዕዛዝ', 'ጠቅላላ', 'ገዢ', 'የክፍያ ማጣቀሻ'], amharicTitle(order), 'ገዢው', '፦');

interface Reported { order: Order; url: string }

export const paymentReportedEmail = both<Reported>(
  ({ order, url }) => ({
    subject: `Payment reported: ${title(order)}`,
    html: `<p>The buyer says they paid you.</p>${reportEn(order)}
     <p>Check your bank or mobile money account first. Confirm the payment only when you see the money there; a message or a screenshot is not proof.</p>
     ${order.payment_expires_at ? `<p>If you do not answer, the order closes by itself on ${e(closingEn(order))} (Addis Ababa time).</p>` : ''}${link(url, 'Open your orders')}`,
  }),
  ({ order, url }) => ({
    subject: `ክፍያ መፈጸሙ ተገልጿል፦ ${amharicTitle(order)}`,
    html: `<p>ገዢው እንደከፈሉዎት ገልጸዋል።</p>${reportAm(order)}
     <p>መጀመሪያ የባንክ ወይም የሞባይል ገንዘብ ሂሳብዎን ይመልከቱ። ክፍያውን የሚያረጋግጡት ገንዘቡ መግባቱን ሲያዩ ብቻ ነው፤ መልእክት ወይም የስክሪን ፎቶ ማረጋገጫ አይደለም።</p>
     ${order.payment_expires_at ? `<p>መልስ ካልሰጡ ትዕዛዙ ${e(closingAm(order))} (በአዲስ አበባ ሰዓት) በራሱ ይዘጋል።</p>` : ''}${link(url, 'ትዕዛዞችዎን ይክፈቱ')}`,
  }),
);

export const reportedOrderClosedEmail = both<Reported>(
  ({ order, url }) => ({
    subject: `Order closed, payment not confirmed: ${title(order)}`,
    html: `<p>This order closed because the payment was not confirmed in time. The buyer said they paid.</p>${reportEn(order)}
     <p>Check your account. If the money arrived, contact the buyer to send the order or give the money back.</p>${link(url, 'Open your orders')}`,
  }),
  ({ order, url }) => ({
    subject: `ትዕዛዙ ተዘግቷል፣ ክፍያው አልተረጋገጠም፦ ${amharicTitle(order)}`,
    html: `<p>ክፍያው በጊዜው ስላልተረጋገጠ ይህ ትዕዛዝ ተዘግቷል። ገዢው እንደከፈሉ ገልጸው ነበር።</p>${reportAm(order)}
     <p>ሂሳብዎን ይመልከቱ። ገንዘቡ ገብቶ ከሆነ ትዕዛዙን ለመላክ ወይም ገንዘቡን ለመመለስ ገዢውን ያነጋግሩ።</p>${link(url, 'ትዕዛዞችዎን ይክፈቱ')}`,
  }),
);

export const paymentReminderEmail = both<Reported>(
  ({ order, url }) => ({
    subject: `Order closes soon, payment not confirmed: ${title(order)}`,
    html: `<p>The buyer says they paid you, and you have not answered yet.</p>${reportEn(order)}
       <p>The order closes by itself on ${e(closingEn(order))} (Addis Ababa time). Check your account, then choose "Confirm payment received" or "Not received" in your orders.</p>${link(url, 'Open your orders')}`,
  }),
  ({ order, url }) => ({
    subject: `ትዕዛዙ በቅርቡ ይዘጋል፣ ክፍያው አልተረጋገጠም፦ ${amharicTitle(order)}`,
    html: `<p>ገዢው እንደከፈሉዎት ገልጸዋል፤ እርስዎ ግን ገና መልስ አልሰጡም።</p>${reportAm(order)}
       <p>ትዕዛዙ ${e(closingAm(order))} (በአዲስ አበባ ሰዓት) በራሱ ይዘጋል። ሂሳብዎን ይመልከቱ፤ ከዚያም በ«ትዕዛዞች» ውስጥ ክፍያው መድረሱን ያረጋግጡ ወይም አለመድረሱን ይግለጹ።</p>${link(url, 'ትዕዛዞችዎን ይክፈቱ')}`,
  }),
);
