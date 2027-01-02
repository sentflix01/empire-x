/**
 * The notifications about orders, bookings and requests, in English and Amharic side by side (see lib/notices.ts).
 * The names the server gives an order ("Quote: …", dates) are in Amharic too: amharicTitle. The emails about the same
 * events: lib/orderEmails.ts (customers) and lib/sellerEmails.ts (sellers).
 */
import { EVENTS, eventEn, amDate, amWhen, amharicTitle, title, type Order } from './orderEmails';
import { amharicBudget, amharicWord, orderDetails, type Filled } from './orderDetails';
import { amDay, notice } from './notices';
import { BOOKING_TIME_ZONE } from './roomAvailability';

const s = (n: number) => (n === 1 ? '' : 's');
const money = (order: Order) => `${Number(order.total_price).toLocaleString('en-US')} ${String(order.currency)}`;
/** One whose title is "<what>: <order>" and whose text does not depend on the order. */
const about = (en: string, am: string, body: string, bodyAm: string) => (order: Order) => notice(`${en}: ${title(order)}`, body, `${am}፦ ${amharicTitle(order)}`, bodyAm);

// ── For the seller: something new ────────────────────────────────────────────

export const newRequestNotice = (p: { item: string; requested: string; quantity: number; buyer: string; listed: string | null; terms: { details: Filled['farm']; unit: string | null; deliveries: number | null } }) => {
  const { details, unit, deliveries } = p.terms;
  const filled = (lang: 'en' | 'am') => orderDetails(lang, { farm: details })[0] || `${p.quantity}×`;
  const per = unit ? `Set the price per ${unit} to confirm it${deliveries ? `; the total counts all ${deliveries} deliveries` : ''}.` : 'Set the price to confirm it.';
  const perAm = unit ? `ለማረጋገጥ የአንድ ${amharicWord(unit)} ዋጋ ያስገቡ${deliveries ? `፤ ጠቅላላው ሁሉንም ${deliveries} ማድረሻዎች ያካትታል` : ''}።` : 'ለማረጋገጥ ዋጋውን ያስገቡ።';
  return notice(`New request: ${p.item}`, `${p.buyer} requested ${details ? `${p.requested} (${filled('en')})` : `${p.quantity}× ${p.requested}`}${p.listed ? ` (listed as ${p.listed})` : ''}. ${per}`,
    `አዲስ ጥያቄ፦ ${p.item}`, `${p.buyer} ${details ? `«${p.requested}» (${filled('am')})` : `${p.quantity}× «${p.requested}»`} ጠይቀዋል${p.listed ? ` (የተዘረዘረው ዋጋ፦ ${p.listed})` : ''}። ${perAm}`);
};

export const newStayNotice = (p: { name: string; buyer: string; kind: 'room' | 'vehicle' | 'machine'; count: number; from: string; to: string; amount: string; filled: Filled; hours: number }) => {
  const extra = (lang: 'en' | 'am') => [p.amount, ...orderDetails(lang, p.filled)];
  const [amount, ...en] = extra('en');
  return notice(`New ${p.kind === 'room' ? 'booking' : 'rental'} request: ${p.name}`,
    `${p.buyer} asks for ${p.count} ${p.kind}${s(p.count)}, ${p.from} to ${p.to} (${amount}${en.length ? `, ${en.join(' · ')}` : ''}). Confirm within ${p.hours} hours.`,
    `አዲስ የ${p.kind === 'room' ? 'ቦታ ማስያዣ' : 'ኪራይ'} ጥያቄ፦ ${p.name}`,
    `${p.buyer} ከ${p.from} እስከ ${p.to} ${p.count} ${{ room: 'ክፍል', vehicle: 'ተሽከርካሪ', machine: 'ማሽን' }[p.kind]} ጠይቀዋል (${extra('am').join('፣ ')})። በ${p.hours} ሰዓታት ውስጥ ያረጋግጡ።`);
};

export const newTourNotice = (p: { name: string; buyer: string; people: number; day: string; amount: string; hours: number }) =>
  notice(`New tour booking: ${p.name}`, `${p.buyer} asks for ${p.people} seat${s(p.people)} on ${p.day} (${p.amount}). Confirm within ${p.hours} hours.`,
    `አዲስ የጉዞ ቦታ ማስያዣ፦ ${p.name}`, `${p.buyer} ለ${amDate(p.day)} ${p.people} ቦታ ጠይቀዋል (${p.amount})። በ${p.hours} ሰዓታት ውስጥ ያረጋግጡ።`);

export const newOrderNotice = (order: Order, buyer: string, summary: string) =>
  notice(`New order: ${title(order)}`, `${buyer} ordered ${summary} and will pay you directly.`, `አዲስ ትዕዛዝ፦ ${amharicTitle(order)}`, `${buyer} አዘዋል፦ ${summary}። በቀጥታ ለእርስዎ ይከፍላሉ።`);
/** An order through the cart (routes/orders.ts). */
export const newCartOrderNotice = (order: Order) =>
  notice(`New order: ${title(order)}`, `${order.buyer_name || 'A buyer'} ordered ${order.quantity}× ${title(order)}.`, `አዲስ ትዕዛዝ፦ ${amharicTitle(order)}`, `${order.buyer_name || 'አንድ ገዢ'} ${order.quantity}× «${amharicTitle(order)}» አዘዋል።`);

export const newMenuOrderNotice = (order: Order, buyer: string, summary: string, deliverTo: string | null, readyAt: Date | null) => {
  const when = readyAt ? readyAt.toLocaleString('en-GB', { timeZone: BOOKING_TIME_ZONE, weekday: 'short', hour: '2-digit', minute: '2-digit' }) : 'as soon as possible';
  return notice(`New order: ${title(order)}`, `${buyer} ordered ${summary} for ${deliverTo === null ? 'pickup' : `delivery to ${deliverTo}`}, ready ${when}.`,
    `አዲስ ትዕዛዝ፦ ${amharicTitle(order)}`, `${buyer} አዘዋል፦ ${summary}። ${deliverTo === null ? 'መጥተው ይወስዳሉ' : `የሚደርስበት ቦታ፦ ${deliverTo}`}። መዘጋጀት ያለበት፦ ${readyAt ? amWhen(readyAt, { weekday: 'short' }) : 'በተቻለ ፍጥነት'}።`);
};

export const newDateRequestNotice = (p: { kind: 'catering' | 'event'; what: string; day: string; guests: number; buyer: string }) => {
  const guests = `${p.guests} guest${s(p.guests)}`;
  const [day, what] = [amDate(p.day), EVENTS[p.what] ?? p.what];
  return p.kind === 'catering'
    ? notice(`Catering request: ${p.day}`, `${p.buyer} asks for catering for ${guests}. Set the price to reply.`, `የምግብ ዝግጅት ጥያቄ፦ ${day}`, `${p.buyer} ለ${p.guests} እንግዳ የምግብ ዝግጅት ጠይቀዋል። መልስ ለመስጠት ዋጋውን ያስገቡ።`)
    : notice(`Date request: ${p.what}, ${p.day}`, `${p.buyer} asks about ${p.day} for ${eventEn(p.what)} with ${guests}. Set the price to reply.`, `የቀን ጥያቄ፦ ${what}፣ ${day}`, `${p.buyer} ስለ ዝግጅት ቀን ጠይቀዋል፦ ${what}፣ ${day}፣ ${p.guests} እንግዳ። መልስ ለመስጠት ዋጋውን ያስገቡ።`);
};

export const newQuoteNotice = (p: { service: string; buyer: string; filled: Filled; budget: string | null; neededBy: string | null }) => {
  const en = [...orderDetails('en', p.filled), p.budget && `budget ${p.budget}`, p.neededBy && `needed by ${p.neededBy}`].filter(Boolean).join(', ');
  const am = [...orderDetails('am', p.filled), p.budget && `በጀት፦ ${amharicBudget(p.budget)}`, p.neededBy && `የሚፈለግበት ቀን፦ ${amDate(p.neededBy)}`].filter(Boolean).join('፣ ');
  return notice(`Quote request: ${p.service}`, `${p.buyer} asks for a quote${en ? ` (${en})` : ''}. Set the price to reply.`, `የዋጋ ጥያቄ፦ ${p.service}`, `${p.buyer} ዋጋ ጠይቀዋል${am ? ` (${am})` : ''}። መልስ ለመስጠት ዋጋውን ያስገቡ።`);
};

export const newJobApplicationNotice = (job: string, buyer: string) =>
  notice(`New application: ${job}`, `${buyer} applied. Contact them directly, or decline in Orders.`, `አዲስ ማመልከቻ፦ ${job}`, `${buyer} አመልክተዋል። በቀጥታ ያነጋግሯቸው፤ ካልፈለጉ በ«ትዕዛዞች» ውስጥ አይቀበሉት።`);
export const newSchoolApplicationNotice = (program: string, buyer: string, child: string, term: string) =>
  notice(`New application: ${program}`, `${buyer} applied for ${child} (${term}). Contact the parent, or decline in Orders.`, `አዲስ ማመልከቻ፦ ${program}`, `${buyer} ለ${child} አመልክተዋል (${term})። ወላጁን ያነጋግሩ፤ ካልፈለጉ በ«ትዕዛዞች» ውስጥ አይቀበሉት።`);

/** A question about something listed, or a day to come and see it (`day`). */
export const newEnquiryNotice = (order: Order, name: string, buyer: string, day: string | null, see: 'view' | 'visit' | 'see') =>
  notice(title(order), `${buyer} ${day ? `would like to ${see} ${name} on ${day}` : `has a question about ${name}`}. Call them back, or decline in Orders.`,
    amharicTitle(order), `${buyer} ${day ? `${amDate(day)} «${name}» ${see === 'visit' ? 'መጎብኘት' : 'ማየት'} ይፈልጋሉ` : `ስለ «${name}» ጥያቄ አላቸው`}። መልሰው ይደውሉላቸው፤ ካልፈለጉ በ«ትዕዛዞች» ውስጥ አይቀበሉት።`);
export const newLotRequestNotice = (order: Order, kind: string, details: Filled['farm'], buyer: string) =>
  notice(title(order), `${buyer} asks for ${kind === 'sample' ? 'a sample' : 'an offer'} (${orderDetails('en', { farm: details })[0] ?? ''}). Reply with a price, or decline.`,
    amharicTitle(order), `${buyer} ${kind === 'sample' ? 'ናሙና' : 'የዋጋ ማቅረቢያ'} ጠይቀዋል (${orderDetails('am', { farm: details })[0] ?? ''})። ዋጋ በማስገባት መልስ ይስጡ፤ ካልፈለጉ አይቀበሉት።`);

export const newEnrolmentNotice = (order: Order, what: string, buyer: string, state: 'waiting' | 'signed-up' | 'asks') => {
  const who = order.learner_name ? ` for ${String(order.learner_name)}` : '';
  const learner = order.learner_name ? `ለ${String(order.learner_name)} ` : '';
  if (state === 'waiting') return notice(`Waiting list: ${what}`, `${buyer} joined the waiting list${who}. Offer the place in Orders when a seat is free.`, `የተጠባባቂዎች ዝርዝር፦ ${what}`, `${buyer} ${learner}በተጠባባቂዎች ዝርዝር ውስጥ ተመዝግበዋል። ቦታ ሲለቀቅ በ«ትዕዛዞች» ውስጥ ቦታውን ይስጡ።`);
  if (state === 'signed-up') return notice(`New sign-up: ${what}`, `${buyer} signed up${who}.`, `አዲስ ተመዝጋቢ፦ ${what}`, `${buyer} ${learner}ተመዝግበዋል።`);
  return notice(`New enrolment: ${what}`, `${buyer} asks to enrol${who}. Confirm it in Orders.`, `አዲስ ምዝገባ፦ ${what}`, `${buyer} ${learner}ምዝገባ ጠይቀዋል። በ«ትዕዛዞች» ውስጥ ያረጋግጡት።`);
};

export const giftOrderedNotice = (name: string, buyer: string, isPackage: boolean) =>
  notice(`${isPackage ? 'Package' : 'Gift card'} ordered: ${name}`, `${buyer} ordered ${name}. Confirm when you receive the payment; the code is then emailed.`, `${isPackage ? 'ጥቅል' : 'የስጦታ ካርድ'} ታዟል፦ ${name}`, `${buyer} «${name}» አዘዋል። ክፍያው ሲደርስዎ ያረጋግጡ፤ ከዚያ ኮዱ በኢሜይል ይላካል።`);
export const membershipOrderedNotice = (plan: string, buyer: string) =>
  notice(`Membership ordered: ${plan}`, `${buyer} ordered a membership. Confirm when you receive the payment; it then starts.`, `አባልነት ታዟል፦ ${plan}`, `${buyer} አባልነት አዘዋል። ክፍያው ሲደርስዎ ያረጋግጡ፤ ከዚያ አባልነቱ ይጀምራል።`);

export const newAppointmentNotice = (order: Order, buyer: string, weeks: number, filled: Filled) => {
  const en = orderDetails('en', filled).join(' · ');
  const am = orderDetails('am', filled).join(' · ');
  return notice(`New booking: ${title(order)}`,
    `${buyer} booked ${title(order)}${order.staff_name ? ` with ${String(order.staff_name)}` : ''}${order.learner_name ? ` for ${String(order.learner_name)}` : ''}${weeks > 1 ? ` and the same time for ${weeks - 1} more weeks` : ''}${en ? ` (${en})` : ''}.`,
    `አዲስ ቀጠሮ፦ ${amharicTitle(order)}`,
    `${buyer} ${order.learner_name ? `ለ${String(order.learner_name)} ` : ''}${order.staff_name ? `ከ${String(order.staff_name)} ጋር ` : ''}«${amharicTitle(order)}» ይዘዋል${weeks > 1 ? `፤ ለተጨማሪ ${weeks - 1} ሳምንታትም በተመሳሳይ ሰዓት` : ''}${am ? ` (${am})` : ''}።`);
};
/** A guest opened the link in their email (lib/bookingHolds.ts). */
export const bookingConfirmedByGuestNotice = (order: Order) =>
  notice(`New booking: ${title(order)}`, `${order.buyer_name || 'A customer'} confirmed this booking from their email. Open Orders to answer it.`, `አዲስ ቦታ ማስያዣ፦ ${amharicTitle(order)}`, `${order.buyer_name || 'አንድ ደንበኛ'} ይህን ከኢሜላቸው አረጋግጠዋል። መልስ ለመስጠት «ትዕዛዞች»ን ይክፈቱ።`);
export const bookingCancelledNotice = (order: Order) =>
  notice(`Booking cancelled: ${title(order)}`, `${order.buyer_name || 'The customer'} cancelled.`, `ቀጠሮው ተሰርዟል፦ ${amharicTitle(order)}`, `${order.buyer_name || 'ደንበኛው'} ሰርዘዋል።`);
export const enrolmentCancelledNotice = (order: Order) =>
  notice(`Enrolment cancelled: ${title(order)}`, `${order.buyer_name || 'The learner'} ${order.waitlisted ? 'left the waiting list' : 'cancelled the enrolment'}.`, `ምዝገባው ተሰርዟል፦ ${amharicTitle(order)}`, `${order.buyer_name || 'ተማሪው'} ${order.waitlisted ? 'ከተጠባባቂዎች ዝርዝር ወጥተዋል' : 'ምዝገባውን ሰርዘዋል'}።`);

// ── For the seller: the buyer says they paid (lib/paymentReportAlerts.ts) ────

const buyerEn = (order: Order) => String(order.buyer_name || 'The buyer');
const buyerAm = (order: Order) => String(order.buyer_name || 'ገዢው');
export const paymentReportedNotice = (order: Order, reference: string | null) =>
  notice(`Payment reported: ${title(order)}`, `${buyerEn(order)} says they paid${reference ? ` (ref ${reference})` : ''}. Check your account, then confirm the payment.`,
    `ክፍያ መፈጸሙ ተገልጿል፦ ${amharicTitle(order)}`, `${buyerAm(order)} እንደከፈሉ ገልጸዋል${reference ? ` (የክፍያ ማጣቀሻ፦ ${reference})` : ''}። ሂሳብዎን ይመልከቱ፤ ከዚያ ክፍያውን ያረጋግጡ።`);
/** The shorter one sent to the phone. */
export const paymentReportedPush = (order: Order) =>
  notice(`Payment reported: ${title(order)}`, `${buyerEn(order)} says they paid. Check your account, then confirm.`, `ክፍያ መፈጸሙ ተገልጿል፦ ${amharicTitle(order)}`, `${buyerAm(order)} እንደከፈሉ ገልጸዋል። ሂሳብዎን ይመልከቱ፤ ከዚያ ያረጋግጡ።`);
export const reportedOrderClosedPush = (order: Order) =>
  notice(`Order closed, payment not confirmed: ${title(order)}`, `${buyerEn(order)} said they paid, but it was not confirmed in time.`, `ትዕዛዙ ተዘግቷል፣ ክፍያው አልተረጋገጠም፦ ${amharicTitle(order)}`, `${buyerAm(order)} እንደከፈሉ ገልጸው ነበር፤ ክፍያው ግን በጊዜው አልተረጋገጠም።`);
export const paymentReminderNotice = (order: Order) => {
  const at = new Date(String(order.payment_expires_at));
  const closes = at.toLocaleString('en-GB', { timeZone: BOOKING_TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  return notice(`Order closes soon, payment not confirmed: ${title(order)}`, `${buyerEn(order)} says they paid. Check your account and answer before ${closes} (Addis Ababa time).`,
    `ትዕዛዙ በቅርቡ ይዘጋል፣ ክፍያው አልተረጋገጠም፦ ${amharicTitle(order)}`, `${buyerAm(order)} እንደከፈሉ ገልጸዋል። ሂሳብዎን ይመልከቱ፤ ከ${amWhen(at, { weekday: 'short', day: 'numeric', month: 'short' })} (በአዲስ አበባ ሰዓት) በፊት መልስ ይስጡ።`);
};

// ── For the buyer: the seller answered ───────────────────────────────────────

export const paymentConfirmedNotice = (order: Order, memberUntil: Date | null) =>
  notice(`Payment confirmed: ${title(order)}`,
    `The seller confirmed your payment.${memberUntil ? ` Your membership runs until ${memberUntil.toLocaleDateString('en-GB', { timeZone: BOOKING_TIME_ZONE, day: 'numeric', month: 'long', year: 'numeric' })}. It does not renew by itself.` : ''}`,
    `ክፍያዎ ተረጋግጧል፦ ${amharicTitle(order)}`, `ሻጩ ክፍያዎን አረጋግጧል።${memberUntil ? ` አባልነትዎ እስከ ${amDay(memberUntil)} ያገለግላል። በራሱ አይታደስም።` : ''}`);
export const paymentMissingNotice = about('Payment not received', 'ክፍያው አልደረሰም', 'The seller has not received your payment yet. Check the details and try again.', 'ክፍያዎ ለሻጩ ገና አልደረሰም። የክፍያ መረጃውን ያረጋግጡና እንደገና ይሞክሩ።');
export const bookingPricedNotice = (order: Order, payAtVisit: boolean) =>
  notice(`Price confirmed: ${title(order)}`, `The business confirmed ${money(order)}. ${payAtVisit ? 'You pay at the visit.' : 'Pay the business with the details on your booking page, or at the visit.'}`,
    `ዋጋው ተረጋግጧል፦ ${amharicTitle(order)}`, `ንግዱ ${money(order)} አረጋግጧል። ${payAtVisit ? 'ክፍያውን በቀጠሮው ጊዜ ይከፍላሉ።' : 'በቀጠሮ ገጽዎ ላይ ባለው መረጃ ለንግዱ ይክፈሉ፣ ወይም በቀጠሮው ጊዜ ይክፈሉ።'}`);
export const requestPricedNotice = (order: Order) =>
  notice(`Price confirmed: ${title(order)}`, `The seller confirmed ${money(order)}. Pay them directly, then report the payment.`, `ዋጋው ተረጋግጧል፦ ${amharicTitle(order)}`, `ሻጩ ${money(order)} አረጋግጧል። በቀጥታ ለሻጩ ይክፈሉ፤ ከዚያም መክፈልዎን ያሳውቁ።`);
export const placeFreeNotice = (order: Order) =>
  notice(`A place is free: ${title(order)}`, order.status === 'confirmed' ? 'You have a place.' : 'The school will confirm your place and how to pay.', `ቦታ ተገኝቷል፦ ${amharicTitle(order)}`, order.status === 'confirmed' ? 'ቦታ አግኝተዋል።' : 'ትምህርት ቤቱ ቦታዎን ያረጋግጣል፤ እንዴት እንደሚከፍሉም ይነግርዎታል።');
export const requestDeclinedNotice = (order: Order) => {
  const [en, am] = [title(order), amharicTitle(order)];
  if (order.product_type === 'admission') return notice(`${en}: no place offered`, 'Thank you for applying. The school cannot offer a place this time.', `ቦታ አልተገኘም፦ ${am}`, 'ስላመለከቱ እናመሰግናለን። ትምህርት ቤቱ በዚህ ጊዜ ቦታ መስጠት አይችልም።');
  if (order.product_type === 'enquiry') return notice(`${en}: closed`, 'The seller closed your enquiry. Nothing was ordered or reserved.', `ተዘግቷል፦ ${am}`, 'ሻጩ ጥያቄዎን ዘግቶታል። የታዘዘም ሆነ የተያዘ ነገር የለም።');
  if (order.product_type === 'application') return notice(`${en}: not taken forward`, 'Thank you for applying. The business will not take your application further.', `ወደ ቀጣዩ ደረጃ አላለፈም፦ ${am}`, 'ስላመለከቱ እናመሰግናለን። ንግዱ ማመልከቻዎን ወደ ቀጣዩ ደረጃ አያሳልፈውም።');
  return notice(`Request declined: ${en}`, 'The seller cannot take this request.', `ጥያቄዎ ተቀባይነት አላገኘም፦ ${am}`, 'ሻጩ ይህን ጥያቄ መቀበል አይችልም።');
};

// ── Closed because nobody answered or paid in time (expireStaleDirectOrders) ──

export const depositNotPaidNotice = about('Deposit not paid', 'ቅድመ ክፍያው አልተከፈለም', 'No deposit was confirmed in time, so the time is free for others again.', 'ቅድመ ክፍያው በጊዜው ስላልተረጋገጠ ሰዓቱ እንደገና ለሌሎች ክፍት ነው።');
export const bookingReleasedNotice = about('Booking released', 'ቀጠሮው ተለቅቋል', 'The deposit was not confirmed in time, so the time was released.', 'ቅድመ ክፍያው በጊዜው ስላልተረጋገጠ ሰዓቱ ተለቅቋል።');
export const bookingClosedNotice = about('Booking closed', 'ቀጠሮው ተዘግቷል', 'It was not marked attended or paid within a day of its time.', 'ከቀጠሮው ሰዓት በኋላ በአንድ ቀን ውስጥ እንደተገኙ ወይም እንደተከፈለ ምልክት አልተደረገበትም።');
export const menuOrderClosedNotice = about('Order closed', 'ትዕዛዙ ተዘግቷል', 'It was not marked paid within 6 hours of its ready time. If it was collected, you can still find it under closed orders.', 'ከተዘጋጀበት ሰዓት በኋላ በ6 ሰዓታት ውስጥ እንደተከፈለ ምልክት አልተደረገበትም። ደንበኛው ወስዶት ከሆነ በተዘጉ ትዕዛዞች ውስጥ ያገኙታል።');
export const menuOrderUnconfirmedNotice = about('Order closed', 'ትዕዛዙ ተዘግቷል', 'The business did not confirm this order in time.', 'ንግዱ ይህን ትዕዛዝ በጊዜው አላረጋገጠም።');
export const unansweredNotice = (order: Order, days: number) => {
  const enquiry = order.product_type === 'enquiry';
  return about(enquiry ? 'Enquiry closed' : 'Application closed', enquiry ? 'ጥያቄው ተዘግቷል' : 'ማመልከቻው ተዘግቷል', `It got no answer within ${days} days.`, `በ${days} ቀናት ውስጥ መልስ አላገኘም።`)(order);
};
export const waitingListClosedNotice = about('Waiting list closed', 'የተጠባባቂዎች ዝርዝር ተዘግቷል', 'The class has started and no place came free. Nothing was charged.', 'ሥልጠናው ተጀምሯል፤ የተለቀቀ ቦታ አልተገኘም። ምንም ክፍያ አልተፈጸመም።');
export const enrolmentLapsedNotice = (order: Order) =>
  about('Enrolment closed', 'ምዝገባው ተዘግቷል', order.class_id ? 'It was not confirmed in time, so the seat is free again.' : 'It was not confirmed in time.', order.class_id ? 'በጊዜው ስላልተረጋገጠ ቦታው እንደገና ክፍት ነው።' : 'በጊዜው አልተረጋገጠም።')(order);
export const enrolmentUnconfirmedNotice = about('Enrolment closed', 'ምዝገባው ተዘግቷል', 'The school did not confirm it in time. Nothing was charged.', 'ትምህርት ቤቱ በጊዜው አላረጋገጠም። ምንም ክፍያ አልተፈጸመም።');
export const stayLapsedNotice = (order: Order, hours: number) => {
  const [en, am] = order.product_type === 'tour' ? ['seats are', 'ቦታዎቹ እንደገና ክፍት ናቸው'] : order.product_type !== 'rental' ? ['room is', 'ክፍሉ እንደገና ክፍት ነው'] : order.job_details ? ['machine is', 'ማሽኑ እንደገና ክፍት ነው'] : ['vehicle is', 'ተሽከርካሪው እንደገና ክፍት ነው'];
  return about('Request closed', 'ጥያቄው ተዘግቷል', `It was not confirmed within ${hours} hours, so the ${en} free again.`, `በ${hours} ሰዓታት ውስጥ ስላልተረጋገጠ ${am}።`)(order);
};
export const requestLapsedNotice = about('Request closed', 'ጥያቄው ተዘግቷል', 'The business did not confirm in time. Nothing was charged.', 'ንግዱ በጊዜው አላረጋገጠም። ምንም ክፍያ አልተፈጸመም።');
export const codLapsedNotice = about('Order closed', 'ትዕዛዙ ተዘግቷል', 'This cash-on-delivery order was not confirmed within 7 days, so its stock is free again.', 'ሲደርስ የሚከፈልበት ይህ ትዕዛዝ በ7 ቀናት ውስጥ ስላልተረጋገጠ ዕቃው እንደገና ለሽያጭ ክፍት ነው።');
export const codUnconfirmedNotice = about('Order closed', 'ትዕዛዙ ተዘግቷል', 'The seller did not confirm this order within 7 days. Nothing was charged; you can order again.', 'ሻጩ ይህን ትዕዛዝ በ7 ቀናት ውስጥ አላረጋገጠም። ምንም ክፍያ አልተፈጸመም፤ እንደገና ማዘዝ ይችላሉ።');
export const orderExpiredBuyerNotice = about('Order expired', 'የትዕዛዙ ጊዜ አልፏል', 'The payment was not confirmed in time.', 'ክፍያው በጊዜው አልተረጋገጠም።');
export const orderExpiredSellerNotice = (order: Order, saidPaid: boolean) =>
  (order.unit_price === null ? about('Order expired', 'የትዕዛዙ ጊዜ አልፏል', 'The request got no price within 7 days.', 'ጥያቄው በ7 ቀናት ውስጥ ዋጋ አልተሰጠውም።')
    : saidPaid ? about('Order expired', 'የትዕዛዙ ጊዜ አልፏል', 'The buyer said they paid, but the payment was not confirmed in time. Check your account.', 'ገዢው እንደከፈሉ ገልጸው ነበር፤ ክፍያው ግን በጊዜው አልተረጋገጠም። ሂሳብዎን ይመልከቱ።')
      : about('Order expired', 'የትዕዛዙ ጊዜ አልፏል', 'No payment was confirmed within 7 days.', 'በ7 ቀናት ውስጥ ምንም ክፍያ አልተረጋገጠም።'))(order);

// ── Delivery, completion, returns ────────────────────────────────────────────

const DELIVERY: Record<string, string> = { Packed: 'ታሽጓል', 'Picked Up': 'ለማድረስ ተወስዷል', 'In Transit': 'በመንገድ ላይ ነው', 'Out for Delivery': 'ሊደርስዎ ወጥቷል', Delivered: 'ደርሷል' };
export const deliveryNotice = (order: Order, status: string, note: string | null) =>
  notice(`📦 Delivery update: ${status}`, note ?? `Your order for ${title(order)} is ${status}`, `📦 የማድረሻ መረጃ፦ ${DELIVERY[status] ?? status}`, note ?? `የ«${amharicTitle(order)}» ትዕዛዝዎ ${DELIVERY[status] ?? status}።`);
export const orderCompletedNotice = (order: Order) => notice('📦 Order completed!', `Your order for ${title(order)} is complete.`, '📦 ትዕዛዙ ተጠናቋል!', `የ«${amharicTitle(order)}» ትዕዛዝዎ ተጠናቋል።`);
export const saleCompletedNotice = (order: Order) => notice('✅ Sale completed!', `Order for ${title(order)} has been completed.`, '✅ ሽያጩ ተጠናቋል!', `የ«${amharicTitle(order)}» ትዕዛዝ ተጠናቋል።`);
export const chapaPaidBuyerNotice = (order: Order) => notice('✅ Payment confirmed!', `Your payment for ${title(order)} was confirmed via Chapa.`, '✅ ክፍያዎ ተረጋግጧል!', `ለ«${amharicTitle(order)}» የከፈሉት ክፍያ በChapa በኩል ተረጋግጧል።`);
export const chapaPaidSellerNotice = (order: Order) => notice('💰 Payment received!', `Payment for ${title(order)} was received via Chapa.`, '💰 ክፍያ ደርሷል!', `የ«${amharicTitle(order)}» ክፍያ በChapa በኩል ደርሷል።`);
/** To the phone, with the amount. */
export const chapaPaidSellerPush = (order: Order) => notice('💰 Payment received!', `${title(order)} — ${order.total_price} ETB via Chapa`, '💰 ክፍያ ደርሷል!', `${amharicTitle(order)} — ${order.total_price} ETB በChapa`);
export const returnRequestedNotice = (product: string) => notice('↩️ Return request', `Buyer requested a return for order: ${product}`, '↩️ ዕቃ የመመለስ ጥያቄ', `ገዢው «${product}» ለመመለስ ጠይቀዋል።`);
export const returnDecidedNotice = (product: string, refund: string | null) =>
  (refund !== null
    ? notice('✅ Return approved', `Your return for ${product} was approved. Agreed refund: ${refund}. The seller will arrange payment separately; no refund was processed by Nodbusiness.`,
      '✅ ዕቃ የመመለስ ጥያቄዎ ተቀባይነት አግኝቷል', `«${product}» ለመመለስ ያቀረቡት ጥያቄ ተቀባይነት አግኝቷል። የተስማሙበት ተመላሽ ገንዘብ፦ ${refund}። ሻጩ ክፍያውን በተናጠል ያመቻቻል፤ Nodbusiness የመለሰው ገንዘብ የለም።`)
    : notice('Return request rejected', `Your return for ${product} was rejected.`, 'ዕቃ የመመለስ ጥያቄዎ ተቀባይነት አላገኘም', `«${product}» ለመመለስ ያቀረቡት ጥያቄ ተቀባይነት አላገኘም።`));
export const accountClosedOrderNotice = (order: { product_title: string | null }) =>
  notice(`Order cancelled: ${order.product_title ?? 'order'}`, 'This order was cancelled because the other account was closed. Nothing was paid on it.', `ትዕዛዙ ተሰርዟል፦ ${order.product_title ? amharicTitle(order as Order) : 'ትዕዛዝ'}`, 'ሌላኛው መለያ ስለተዘጋ ይህ ትዕዛዝ ተሰርዟል። ምንም ክፍያ አልተፈጸመበትም።');
export const appointmentReminderNotice = (order: Order, business: string | null, startsAt: Date) => {
  const when = startsAt.toLocaleString('en-GB', { timeZone: BOOKING_TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  return notice(`Reminder: ${title(order)}`, `Your booking at ${business ?? 'the business'}${order.staff_name ? ` with ${order.staff_name}` : ''} is on ${when} (Addis Ababa time).`,
    `ማስታወሻ፦ ${amharicTitle(order)}`, `በ${business ?? 'ንግዱ'}${order.staff_name ? ` ከ${order.staff_name} ጋር` : ''} ያለዎት ቀጠሮ ${amWhen(startsAt, { weekday: 'short', day: 'numeric', month: 'short' })} (በአዲስ አበባ ሰዓት) ነው።`);
};
