/**
 * The emails a customer gets about an order, booking or request, in English and Amharic side by side.
 * The language is the one they used when ordering (orders.buyer_language); orders without one get English.
 * Every value from a person is escaped here; the mailer cleans the subject. Gift codes: lib/giftEmails.ts.
 */
import { amharic, escapeHtml as e, type Email, type EmailLanguage } from './emailText';
import { BOOKING_TIME_ZONE } from './roomAvailability';

export type Order = Record<string, unknown>;

/** One email in both languages; the Amharic one is marked as Amharic. */
export const both = <P>(en: (p: P) => Email, am: (p: P) => Email) => (lang: EmailLanguage, p: P): Email => {
  if (lang === 'en') return en(p);
  const { subject, html } = am(p);
  return { subject, html: amharic(html) };
};
export const link = (href: string, label: string) => `<p><a href="${e(href)}">${label}</a></p>`;
const money = (amount: unknown, currency: unknown) => `${Number(amount).toLocaleString('en-US')} ${String(currency)}`;
export const title = (order: Order) => String(order.product_title);

// ── Amharic for the words the server itself puts in an order's title and dates ──

const DATE_WORDS: Record<string, string> = {
  Mon: 'ሰኞ', Tue: 'ማክሰኞ', Wed: 'ረቡዕ', Thu: 'ሐሙስ', Fri: 'ዓርብ', Sat: 'ቅዳሜ', Sun: 'እሑድ',
  Jan: 'ጃንዋሪ', Feb: 'ፌብሩዋሪ', Mar: 'ማርች', Apr: 'ኤፕሪል', May: 'ሜይ', Jun: 'ጁን', Jul: 'ጁላይ', Aug: 'ኦገስት', Sep: 'ሴፕቴምበር', Sept: 'ሴፕቴምበር', Oct: 'ኦክቶበር', Nov: 'ኖቬምበር', Dec: 'ዲሴምበር',
};
/** A short English date the server wrote ("Tue 12 Jan, 14:30") in Amharic words. */
export const amDate = (text: string) => text.replace(/[A-Z][a-z]{2,3}\b/g, (w) => DATE_WORDS[w] ?? w).replace(/,/g, '');
/** A moment in Addis Ababa time, day first and on the 24-hour clock like the rest of the app. */
export const amWhen = (at: Date, options: Intl.DateTimeFormatOptions) =>
  amDate(at.toLocaleString('en-GB', { timeZone: BOOKING_TIME_ZONE, hour: '2-digit', minute: '2-digit', ...options }));

const DATE = String.raw`(?:[A-Z][a-z]{2},? )?\d{1,2} [A-Z][a-z]{2,3}(?: \d{4})?(?:,? \d{2}:\d{2})?`;
const PREFIX: Record<string, string> = {
  Quote: 'የዋጋ ጥያቄ', Sample: 'የናሙና ጥያቄ', Offer: 'የዋጋ ማቅረቢያ ጥያቄ', Viewing: 'ለማየት ቀጠሮ', 'Site visit': 'የቦታ ጉብኝት', Question: 'ጥያቄ', Application: 'ማመልከቻ', Membership: 'አባልነት',
};
const PREFIXED: Record<string, string[]> = {
  quote: ['Quote', 'Sample', 'Offer'], enquiry: ['Viewing', 'Site visit', 'Question'], application: ['Application'], admission: ['Application'], membership: ['Membership'],
};
export const EVENTS: Record<string, string> = {
  Catering: 'የምግብ ዝግጅት', Wedding: 'ሠርግ', Engagement: 'ቀለበት', Birthday: 'ልደት', 'Meeting or conference': 'ስብሰባ ወይም ጉባኤ', 'Holiday party': 'የበዓል ዝግጅት', Other: 'ሌላ ዝግጅት',
};
/** The kind of event in an English sentence: "a wedding", "an engagement", "an event" for Other. */
export const eventEn = (what: string): string => (what === 'Other' ? 'an event' : `${/^[AEIOU]/.test(what) ? 'an' : 'a'} ${what.toLowerCase()}`);

/**
 * The order's title with the parts the server added ("Quote:", "· 3 nights", the date) in Amharic. Names a
 * business typed stay as typed: only the exact shapes of each kind of order are changed, and only at the edges.
 */
export function amharicTitle(order: Order): string {
  const text = title(order);
  const type = String(order.product_type ?? '');
  const prefixes = PREFIXED[type];
  if (prefixes) {
    const found = prefixes.find((p) => text.startsWith(`${p}: `));
    const named = found ? `${PREFIX[found]}፦ ${text.slice(found.length + 2)}` : text;
    return type === 'membership' ? named.replace(/ \((\d+) months?\)$/, ' ($1 ወር)') : named;
  }
  if (type === 'room' || type === 'rental') {
    return text.replace(/( with (?:driver|operator))? · (\d+) (night|day)s?$/, (_m, extra: string | undefined, n: string, per: string) =>
      `${extra ? (extra.endsWith('driver') ? ' ከሹፌር ጋር' : ' ከኦፕሬተር ጋር') : ''} · ${n} ${per === 'night' ? 'ሌሊት' : 'ቀን'}`);
  }
  if (type === 'tour') return text.replace(new RegExp(` · (${DATE}) · (\\d+) (?:person|people)$`), (_m, day: string, n: string) => ` · ${amDate(day)} · ${n} ሰው`);
  if (type === 'catering' || type === 'event') {
    return text.replace(new RegExp(`^([A-Za-z ]+) · (${DATE}) · (\\d+) guests?$`), (_m, what: string, day: string, n: string) => `${EVENTS[what] ?? what} · ${amDate(day)} · ${n} እንግዳ`);
  }
  if (type === 'appointment') {
    return text.replace(new RegExp(` · (${DATE})(?: \\(week (\\d+) of (\\d+)\\))?$`), (_m, when: string, week?: string, of?: string) => ` · ${amDate(when)}${week ? ` (ከ${of} ሳምንታት ${week}ኛው)` : ''}`);
  }
  if (type === 'enrolment') return text.replace(new RegExp(` · starts (${DATE})$`), (_m, day: string) => ` · ${amDate(day)} ይጀምራል`);
  if (type === '' || type === 'product' || type === 'menu') return text.replace(/ \+ (\d+) more$/, ' + $1 ተጨማሪ');
  return text;
}

const KEEP_LINK_AM = 'ይህንን ሊንክ በሚስጥር ይያዙ፦';
const thanks = (buyer: string) => `እናመሰግናለን፣ ${e(buyer)}።`;

// ── Right after ordering ─────────────────────────────────────────────────────

export const requestSentEmail = both<{ item: string; buyer: string; url: string }>(
  (p) => ({
    subject: `Request sent: ${p.item}`,
    html: `<p>Thank you, ${e(p.buyer)}. The seller will confirm the price of ${e(p.item)}. You will then pay them directly.</p>
       ${link(p.url, 'View your request')}
       <p>Keep this link private: anyone with it can see your request.</p>`,
  }),
  (p) => ({
    subject: `ጥያቄዎ ተልኳል፦ ${p.item}`,
    html: `<p>${thanks(p.buyer)} ሻጩ የ${e(p.item)} ዋጋን ያረጋግጣል። ከዚያ በኋላ በቀጥታ ለሻጩ ይከፍላሉ።</p>
       ${link(p.url, 'ጥያቄዎን ይመልከቱ')}
       <p>${KEEP_LINK_AM} ሊንኩ ያለው ማንኛውም ሰው ጥያቄዎን ማየት ይችላል።</p>`,
  }),
);

interface StayEmail {
  name: string; buyer: string; from: string; to: string; hours: number; url: string; kind: 'room' | 'vehicle' | 'machine'; currency: unknown;
  deposit?: unknown; deliverToSite?: boolean; bringLicence?: boolean;
}
export const stayRequestedEmail = both<StayEmail>(
  (p) => {
    const who = p.kind === 'room' ? 'hotel' : 'business';
    return {
      subject: `Booking request sent: ${p.name}`,
      html: `<p>Thank you, ${e(p.buyer)}. Your request for ${e(p.name)} from ${e(p.from)} to ${e(p.to)} is held for ${p.hours} hours while the ${who} confirms it. You will then pay the ${who} directly.</p>
       ${p.deposit ? `<p>A deposit of ${e(money(p.deposit, p.currency))} is paid ${p.kind === 'machine' ? 'before the hire and returned with the machine' : 'at pick-up and returned with the vehicle'}.</p>` : ''}${p.deliverToSite ? '<p>The business will tell you the price of delivery to your site.</p>' : ''}${p.bringLicence ? '<p>Bring the driver\'s valid driving licence and ID to pick-up.</p>' : ''}
       ${link(p.url, 'View your booking')}
       <p>Keep this link private: anyone with it can see your booking.</p>`,
    };
  },
  (p) => {
    const who = p.kind === 'room' ? 'ሆቴሉ' : 'ንግዱ';
    return {
      subject: `የቦታ ማስያዣ ጥያቄዎ ተልኳል፦ ${p.name}`,
      html: `<p>${thanks(p.buyer)} ከ${e(p.from)} እስከ ${e(p.to)} ለ${e(p.name)} ያቀረቡት ጥያቄ ${who} እስኪያረጋግጥ ድረስ ለ${p.hours} ሰዓታት ተይዞልዎታል። ከዚያ በኋላ በቀጥታ ለ${who} ይከፍላሉ።</p>
       ${p.deposit ? `<p>የ${e(money(p.deposit, p.currency))} መያዣ ${p.kind === 'machine' ? 'ከኪራዩ በፊት ይከፈላል፤ ማሽኑ ሲመለስ ይመለስልዎታል' : 'ተሽከርካሪውን ሲረከቡ ይከፈላል፤ ተሽከርካሪው ሲመለስ ይመለስልዎታል'}።</p>` : ''}${p.deliverToSite ? '<p>ወደ ሥራ ቦታዎ የማድረሻ ዋጋውን ንግዱ ይነግርዎታል።</p>' : ''}${p.bringLicence ? '<p>ተሽከርካሪውን ሲረከቡ የአሽከርካሪውን የጸና መንጃ ፈቃድ እና መታወቂያ ይዘው ይምጡ።</p>' : ''}
       ${link(p.url, 'ቦታ ማስያዣዎን ይመልከቱ')}
       <p>${KEEP_LINK_AM} ሊንኩ ያለው ማንኛውም ሰው ቦታ ማስያዣዎን ማየት ይችላል።</p>`,
    };
  },
);

export const tourRequestedEmail = both<{ name: string; buyer: string; people: number; day: string; hours: number; url: string }>(
  (p) => ({
    subject: `Tour booking request sent: ${p.name}`,
    html: `<p>Thank you, ${e(p.buyer)}. Your ${p.people} seat${p.people === 1 ? '' : 's'} on ${e(p.name)} (${e(p.day)}) are held for ${p.hours} hours while the operator confirms. You will then pay the operator directly.</p>
       ${link(p.url, 'View your booking')}
       <p>Keep this link private: anyone with it can see your booking.</p>`,
  }),
  (p) => ({
    subject: `የጉዞ ቦታ ማስያዣ ጥያቄዎ ተልኳል፦ ${p.name}`,
    html: `<p>${thanks(p.buyer)} በ${e(p.name)} (${e(amDate(p.day))}) ላይ የጠየቁት ${p.people} ቦታ አስጎብኚው እስኪያረጋግጥ ድረስ ለ${p.hours} ሰዓታት ተይዞልዎታል። ከዚያ በኋላ በቀጥታ ለአስጎብኚው ይከፍላሉ።</p>
       ${link(p.url, 'ቦታ ማስያዣዎን ይመልከቱ')}
       <p>${KEEP_LINK_AM} ሊንኩ ያለው ማንኛውም ሰው ቦታ ማስያዣዎን ማየት ይችላል።</p>`,
  }),
);

export const orderPlacedEmail = both<{ order: Order; buyer: string; total: number; currency: string; days: number; url: string }>(
  (p) => ({
    subject: `Your order: ${title(p.order)}`,
    html: `<p>Thank you, ${e(p.buyer)}. Your total is ${p.total} ${e(p.currency)}. Pay the seller directly using the details on your order page, then tap "I've paid".</p>
       ${link(p.url, 'View your order and payment details')}
       <p>Keep this link private: anyone with it can see your order. Unpaid orders expire after ${p.days} days.</p>`,
  }),
  (p) => ({
    subject: `ትዕዛዝዎ፦ ${amharicTitle(p.order)}`,
    html: `<p>${thanks(p.buyer)} ጠቅላላ ክፍያዎ ${p.total} ${e(p.currency)} ነው። በትዕዛዝ ገጽዎ ላይ ባለው መረጃ ለሻጩ በቀጥታ ይክፈሉ፤ ከዚያም በገጹ ላይ መክፈልዎን ያሳውቁ።</p>
       ${link(p.url, 'ትዕዛዝዎን እና የክፍያ መረጃውን ይመልከቱ')}
       <p>${KEEP_LINK_AM} ሊንኩ ያለው ማንኛውም ሰው ትዕዛዝዎን ማየት ይችላል። ያልተከፈለባቸው ትዕዛዞች ከ${p.days} ቀናት በኋላ ጊዜያቸው ያልፋል።</p>`,
  }),
);

export const menuOrderedEmail = both<{ order: Order; buyer: string; summary: string; deliverTo: string | null; readyAt: Date | null; total: number; currency: string; url: string }>(
  (p) => {
    const how = p.deliverTo === null ? 'pickup' : `delivery to ${p.deliverTo}`;
    const when = p.readyAt ? p.readyAt.toLocaleString('en-GB', { timeZone: BOOKING_TIME_ZONE, weekday: 'short', hour: '2-digit', minute: '2-digit' }) : 'as soon as possible';
    return {
      subject: `Your order: ${title(p.order)}`,
      html: `<p>Thank you, ${e(p.buyer)}. Your order (${e(p.summary)}) is for ${e(how)}, ready ${e(when)}. Total ${p.total} ${e(p.currency)}, paid to the business directly.</p>
       ${link(p.url, 'View your order')}<p>Keep this link private: anyone with it can see your order.</p>`,
    };
  },
  (p) => ({
    subject: `ትዕዛዝዎ፦ ${amharicTitle(p.order)}`,
    html: `<p>${thanks(p.buyer)} ትዕዛዝዎ፦ ${e(p.summary)}።</p>
       <p>${p.deliverTo === null ? 'ከንግዱ መጥተው ይወስዳሉ' : `የሚደርስበት ቦታ፦ ${e(p.deliverTo)}`}። የሚዘጋጅበት ጊዜ፦ ${p.readyAt ? e(amWhen(p.readyAt, { weekday: 'short' })) : 'በተቻለ ፍጥነት'}። ጠቅላላ ${p.total} ${e(p.currency)}፣ በቀጥታ ለንግዱ የሚከፈል።</p>
       ${link(p.url, 'ትዕዛዝዎን ይመልከቱ')}<p>${KEEP_LINK_AM} ሊንኩ ያለው ማንኛውም ሰው ትዕዛዝዎን ማየት ይችላል።</p>`,
  }),
);

/** A catering, date or quote request: the business answers with a price. */
export const priceAskedEmail = both<{ kind: 'catering' | 'event' | 'quote'; about: string; buyer: string; url: string }>(
  (p) => ({
    subject: `Your ${p.kind === 'event' ? 'date' : p.kind} request: ${p.about}`,
    html: `<p>Thank you, ${e(p.buyer)}. The business will reply with a price. Nothing is charged now.</p>${link(p.url, 'View your request')}`,
  }),
  (p) => ({
    subject: p.kind === 'quote' ? `የዋጋ ጥያቄዎ፦ ${p.about}` : `${p.kind === 'catering' ? 'የምግብ ዝግጅት ጥያቄዎ' : 'የቀን ጥያቄዎ'}፦ ${amDate(p.about)}`,
    html: `<p>${thanks(p.buyer)} ንግዱ ዋጋውን ይልክልዎታል። አሁን ምንም ክፍያ የለም።</p>${link(p.url, 'ጥያቄዎን ይመልከቱ')}`,
  }),
);

export const jobAppliedEmail = both<{ job: string; buyer: string; url: string }>(
  (p) => ({
    subject: `Application sent: ${p.job}`,
    html: `<p>Thank you, ${e(p.buyer)}. Your application was sent; the business will contact you if it goes further.</p>${link(p.url, 'View your application')}`,
  }),
  (p) => ({
    subject: `ማመልከቻዎ ተልኳል፦ ${p.job}`,
    html: `<p>${thanks(p.buyer)} ማመልከቻዎ ተልኳል፤ ወደ ቀጣዩ ደረጃ ካለፈ ንግዱ ያነጋግርዎታል።</p>${link(p.url, 'ማመልከቻዎን ይመልከቱ')}`,
  }),
);

export const schoolAppliedEmail = both<{ program: string; child: string; buyer: string; url: string }>(
  (p) => ({
    subject: `Application sent: ${p.program}`,
    html: `<p>Thank you, ${e(p.buyer)}. Your application for ${e(p.child)} was sent; the school will contact you. Nothing is charged.</p>${link(p.url, 'View your application')}`,
  }),
  (p) => ({
    subject: `ማመልከቻዎ ተልኳል፦ ${p.program}`,
    html: `<p>${thanks(p.buyer)} ለ${e(p.child)} ያቀረቡት ማመልከቻ ተልኳል፤ ትምህርት ቤቱ ያነጋግርዎታል። ምንም ክፍያ የለም።</p>${link(p.url, 'ማመልከቻዎን ይመልከቱ')}`,
  }),
);

export const enquirySentEmail = both<{ order: Order; buyer: string; url: string; agreeTime: boolean; property?: boolean }>(
  (p) => ({
    subject: `Sent: ${title(p.order)}`,
    html: `<p>Thank you, ${e(p.buyer)}. The seller will contact you${p.agreeTime ? ' to agree a time' : ''}. Nothing is paid or reserved now${p.property ? '; never pay a deposit before you have seen the contract' : ''}.</p>${link(p.url, 'View your enquiry')}`,
  }),
  (p) => ({
    subject: `ተልኳል፦ ${amharicTitle(p.order)}`,
    html: `<p>${thanks(p.buyer)} ሻጩ ${p.agreeTime ? 'ሰዓት ለመስማማት ' : ''}ያነጋግርዎታል። አሁን የሚከፈልም ሆነ የሚያዝ ነገር የለም${p.property ? '፤ ውሉን ሳያዩ በፍጹም ቅድመ ክፍያ አይክፈሉ' : ''}።</p>${link(p.url, 'ጥያቄዎን ይመልከቱ')}`,
  }),
);

export const lotRequestedEmail = both<{ order: Order; buyer: string; url: string }>(
  (p) => ({
    subject: `Sent: ${title(p.order)}`,
    html: `<p>Thank you, ${e(p.buyer)}. The seller will reply. Nothing is charged now.</p>${link(p.url, 'View your request')}`,
  }),
  (p) => ({
    subject: `ተልኳል፦ ${amharicTitle(p.order)}`,
    html: `<p>${thanks(p.buyer)} ሻጩ መልስ ይሰጥዎታል። አሁን ምንም ክፍያ የለም።</p>${link(p.url, 'ጥያቄዎን ይመልከቱ')}`,
  }),
);

export const membershipOrderedEmail = both<{ order: Order; buyer: string; url: string }>(
  (p) => ({
    subject: `Your order: ${title(p.order)}`,
    html: `<p>Thank you, ${e(p.buyer)}. Pay the business directly with the details on your order page. Your membership starts when they confirm your payment.</p>
       ${link(p.url, 'Open your order')}`,
  }),
  (p) => ({
    subject: `ትዕዛዝዎ፦ ${amharicTitle(p.order)}`,
    html: `<p>${thanks(p.buyer)} በትዕዛዝ ገጽዎ ላይ ባለው መረጃ ለንግዱ በቀጥታ ይክፈሉ። አባልነትዎ ንግዱ ክፍያዎን ሲያረጋግጥ ይጀምራል።</p>
       ${link(p.url, 'ትዕዛዝዎን ይክፈቱ')}`,
  }),
);

interface BookedEmail {
  order: Order; buyer: string; business: string; url: string; deposit: number | null; depositBy: Date; currency: string;
  /** Who is paid on the day, for a booking that is already confirmed. */
  pays: 'visit' | 'driver' | null;
  /** Weekly lessons: each one with its own link. */
  series: Array<{ order: Order; url: string }>;
}
export const appointmentBookedEmail = both<BookedEmail>(
  (p) => ({
    subject: `Your booking: ${title(p.order)}`,
    html: `<p>Thank you, ${e(p.buyer)}. You booked <strong>${e(title(p.order))}</strong>${p.order.staff_name ? ` with ${e(p.order.staff_name)}` : ''} at ${e(p.business)}.</p>
       ${p.deposit ? `<p>Please pay the deposit of ${e(money(p.deposit, p.currency))} to the business by ${e(p.depositBy.toLocaleString('en-GB', { timeZone: BOOKING_TIME_ZONE, hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }))}, or the time is released. The rest is paid at the visit.</p>` : p.pays ? (p.pays === 'driver' ? '<p>You pay the driver.</p>' : '<p>You pay at the visit.</p>') : ''}
       ${p.series.length ? `<p>Weekly lessons: ${p.series.map((s) => `<a href="${e(s.url)}">${e(title(s.order))}</a>`).join('<br>')}</p>` : ''}
       ${link(p.url, 'View or cancel your booking')}
       <p>Keep this link private: anyone with it can see your booking.</p>`,
  }),
  (p) => ({
    subject: `ቀጠሮዎ፦ ${amharicTitle(p.order)}`,
    html: `<p>${thanks(p.buyer)} በ${e(p.business)}${p.order.staff_name ? ` ከ${e(p.order.staff_name)} ጋር` : ''} <strong>«${e(amharicTitle(p.order))}»</strong> ይዘዋል።</p>
       ${p.deposit ? `<p>እባክዎ የ${e(money(p.deposit, p.currency))} ቅድመ ክፍያውን እስከ ${e(amWhen(p.depositBy, { day: 'numeric', month: 'short' }))} ለንግዱ ይክፈሉ፤ ካልሆነ ሰዓቱ ይለቀቃል። ቀሪው በቀጠሮው ጊዜ ይከፈላል።</p>` : p.pays ? (p.pays === 'driver' ? '<p>ክፍያውን ለሹፌሩ ይከፍላሉ።</p>' : '<p>ክፍያውን በቀጠሮው ጊዜ ይከፍላሉ።</p>') : ''}
       ${p.series.length ? `<p>ሳምንታዊ ትምህርቶች፦ ${p.series.map((s) => `<a href="${e(s.url)}">${e(amharicTitle(s.order))}</a>`).join('<br>')}</p>` : ''}
       ${link(p.url, 'ቀጠሮዎን ይመልከቱ ወይም ይሰርዙ')}
       <p>${KEEP_LINK_AM} ሊንኩ ያለው ማንኛውም ሰው ቀጠሮዎን ማየት ይችላል።</p>`,
  }),
);

// ── Classes and courses ──────────────────────────────────────────────────────

interface EnrolmentEmail { order: Order; what: string; buyer: string; url: string }
const learnerEn = (order: Order) => (order.learner_name ? ` for ${e(order.learner_name)}` : '');
const learnerAm = (order: Order) => (order.learner_name ? `ለ${e(order.learner_name)} ` : '');

export const waitingListEmail = both<EnrolmentEmail>(
  (p) => ({
    subject: `Waiting list: ${p.what}`,
    html: `<p>Thank you, ${e(p.buyer)}. ${e(p.what)} is full, so you are on the waiting list${learnerEn(p.order)}. The school will offer you a place if one becomes free. Nothing is charged now.</p>${link(p.url, 'View your enrolment')}`,
  }),
  (p) => ({
    subject: `የተጠባባቂዎች ዝርዝር፦ ${p.what}`,
    html: `<p>${thanks(p.buyer)} ${e(p.what)} ስለሞላ ${learnerAm(p.order)}በተጠባባቂዎች ዝርዝር ውስጥ ተመዝግበዋል። ቦታ ከተለቀቀ ትምህርት ቤቱ ያሳውቅዎታል። አሁን ምንም ክፍያ የለም።</p>${link(p.url, 'ምዝገባዎን ይመልከቱ')}`,
  }),
);

export const signedUpEmail = both<EnrolmentEmail>(
  (p) => ({
    subject: `You're signed up: ${p.what}`,
    html: `<p>Thank you, ${e(p.buyer)}. You are signed up for <strong>${e(title(p.order))}</strong>${learnerEn(p.order)}.</p>${link(p.url, 'View or keep this link')}`,
  }),
  (p) => ({
    subject: `ተመዝግበዋል፦ ${p.what}`,
    html: `<p>${thanks(p.buyer)} ${learnerAm(p.order)}በ<strong>«${e(amharicTitle(p.order))}»</strong> ተመዝግበዋል።</p>${link(p.url, 'ይህንን ሊንክ ይክፈቱ ወይም ያስቀምጡ')}`,
  }),
);

export const enrolmentSentEmail = both<EnrolmentEmail>(
  (p) => ({
    subject: `Enrolment sent: ${p.what}`,
    html: `<p>Thank you, ${e(p.buyer)}. The school will confirm your place in <strong>${e(title(p.order))}</strong>; you then pay them as shown on your enrolment page. Nothing is charged now.</p>${link(p.url, 'View your enrolment')}`,
  }),
  (p) => ({
    subject: `ምዝገባዎ ተልኳል፦ ${p.what}`,
    html: `<p>${thanks(p.buyer)} ትምህርት ቤቱ በ<strong>«${e(amharicTitle(p.order))}»</strong> ያለዎትን ቦታ ያረጋግጣል፤ ከዚያም በምዝገባ ገጽዎ ላይ በተገለጸው መሠረት ይከፍላሉ። አሁን ምንም ክፍያ የለም።</p>${link(p.url, 'ምዝገባዎን ይመልከቱ')}`,
  }),
);

export const placeFreeEmail = both<{ order: Order }>(
  ({ order }) => ({
    subject: `A place is free: ${title(order)}`,
    html: `<p>Good news: a place came free in <strong>${e(title(order))}</strong>. ${order.status === 'confirmed' ? 'You have a place.' : 'The school will confirm it and tell you how to pay.'}</p>`,
  }),
  ({ order }) => ({
    subject: `ቦታ ተገኝቷል፦ ${amharicTitle(order)}`,
    html: `<p>መልካም ዜና፦ በ<strong>«${e(amharicTitle(order))}»</strong> ቦታ ተለቅቋል። ${order.status === 'confirmed' ? 'ቦታ አግኝተዋል።' : 'ትምህርት ቤቱ ያረጋግጣል፤ እንዴት እንደሚከፍሉም ይነግርዎታል።'}</p>`,
  }),
);

// ── The business answers ─────────────────────────────────────────────────────

export const paymentConfirmedEmail = both<{ order: Order; memberUntil: Date | null }>(
  ({ order, memberUntil }) => ({
    subject: `Payment confirmed: ${title(order)}`,
    html: `<p>The seller confirmed your payment for ${e(title(order))}.${memberUntil ? ` Your membership runs until ${memberUntil.toLocaleDateString('en-GB', { timeZone: BOOKING_TIME_ZONE, day: 'numeric', month: 'long', year: 'numeric' })}. It does not renew by itself.` : ''}</p>`,
  }),
  ({ order, memberUntil }) => ({
    subject: `ክፍያዎ ተረጋግጧል፦ ${amharicTitle(order)}`,
    html: `<p>ሻጩ ለ«${e(amharicTitle(order))}» የከፈሉትን ክፍያ አረጋግጧል።${memberUntil ? ` አባልነትዎ እስከ ${amDate(memberUntil.toLocaleDateString('en-GB', { timeZone: BOOKING_TIME_ZONE, day: 'numeric', month: 'short', year: 'numeric' }))} ያገለግላል። በራሱ አይታደስም።` : ''}</p>`,
  }),
);

/** The business says the reported payment has not arrived. */
export const paymentMissingEmail = both<{ order: Order }>(
  ({ order }) => ({ subject: `Payment not received: ${title(order)}`, html: `<p>The seller has not received your payment for ${e(title(order))} yet. Please check the payment details on your order page.</p>` }),
  ({ order }) => ({ subject: `ክፍያው አልደረሰም፦ ${amharicTitle(order)}`, html: `<p>ለ«${e(amharicTitle(order))}» የከፈሉት ክፍያ ለሻጩ ገና አልደረሰም። እባክዎ በትዕዛዝ ገጽዎ ላይ ያለውን የክፍያ መረጃ ያረጋግጡ።</p>` }),
);

export const bookingPricedEmail = both<{ order: Order; payAtVisit: boolean }>(
  ({ order, payAtVisit }) => ({
    subject: `Price confirmed: ${title(order)}`,
    html: `<p>The business confirmed your booking for ${e(title(order))} at <strong>${e(money(order.total_price, order.currency))}</strong>. ${payAtVisit ? 'You pay at the visit.' : 'Pay the business with the details on your booking page, or at the visit.'}</p>`,
  }),
  ({ order, payAtVisit }) => ({
    subject: `ዋጋው ተረጋግጧል፦ ${amharicTitle(order)}`,
    html: `<p>ንግዱ የ«${e(amharicTitle(order))}» ቀጠሮዎን በ<strong>${e(money(order.total_price, order.currency))}</strong> አረጋግጧል። ${payAtVisit ? 'ክፍያውን በቀጠሮው ጊዜ ይከፍላሉ።' : 'በቀጠሮ ገጽዎ ላይ ባለው መረጃ ለንግዱ ይክፈሉ፣ ወይም በቀጠሮው ጊዜ ይክፈሉ።'}</p>`,
  }),
);

export const requestPricedEmail = both<{ order: Order; days: number }>(
  ({ order, days }) => ({
    subject: `Price confirmed: ${title(order)}`,
    html: `<p>The seller confirmed your request for ${e(title(order))} at <strong>${e(money(order.total_price, order.currency))}</strong>.</p>
       <p>Open the link we sent when you made the request to see how to pay, then tap "I've paid". Unpaid orders expire after ${days} days.</p>`,
  }),
  ({ order, days }) => ({
    subject: `ዋጋው ተረጋግጧል፦ ${amharicTitle(order)}`,
    html: `<p>ሻጩ ለ«${e(amharicTitle(order))}» ያቀረቡትን ጥያቄ በ<strong>${e(money(order.total_price, order.currency))}</strong> አረጋግጧል።</p>
       <p>እንዴት እንደሚከፍሉ ለማየት ጥያቄውን ሲያቀርቡ የላክንልዎትን ሊንክ ይክፈቱ፤ ከዚያም በገጹ ላይ መክፈልዎን ያሳውቁ። ያልተከፈለባቸው ትዕዛዞች ከ${days} ቀናት በኋላ ጊዜያቸው ያልፋል።</p>`,
  }),
);

/** The seller cannot take a request; what that means depends on what was asked. */
export const requestDeclinedEmail = both<{ order: Order }>(
  ({ order }) => {
    if (order.product_type === 'admission') return { subject: `${title(order)}: no place offered`, html: `<p>Thank you for applying. The school cannot offer ${e(order.learner_name ?? 'your child')} a place this time.</p>` };
    if (order.product_type === 'enquiry') return { subject: `${title(order)}: closed`, html: `<p>The seller closed your enquiry (${e(title(order))}). Nothing was ordered or reserved.</p>` };
    if (order.product_type === 'application') return { subject: `${title(order)}: not taken forward`, html: `<p>Thank you for applying. The business will not take your ${e(title(order).toLowerCase())} further.</p>` };
    return { subject: `Request declined: ${title(order)}`, html: `<p>The seller cannot take your request for ${e(title(order))}. Nothing was charged.</p>` };
  },
  ({ order }) => {
    const name = amharicTitle(order);
    if (order.product_type === 'admission') return { subject: `ቦታ አልተገኘም፦ ${name}`, html: `<p>ስላመለከቱ እናመሰግናለን። ትምህርት ቤቱ በዚህ ጊዜ ለ${e(order.learner_name ?? 'ልጅዎ')} ቦታ መስጠት አይችልም።</p>` };
    if (order.product_type === 'enquiry') return { subject: `ተዘግቷል፦ ${name}`, html: `<p>ሻጩ ጥያቄዎን ዘግቶታል (${e(name)})። የታዘዘም ሆነ የተያዘ ነገር የለም።</p>` };
    if (order.product_type === 'application') return { subject: `ወደ ቀጣዩ ደረጃ አላለፈም፦ ${name}`, html: `<p>ስላመለከቱ እናመሰግናለን። ንግዱ ማመልከቻዎን (${e(name)}) ወደ ቀጣዩ ደረጃ አያሳልፈውም።</p>` };
    return { subject: `ጥያቄዎ ተቀባይነት አላገኘም፦ ${name}`, html: `<p>ሻጩ ለ«${e(name)}» ያቀረቡትን ጥያቄ መቀበል አይችልም። ምንም ክፍያ አልተፈጸመም።</p>` };
  },
);

// ── Time ran out ─────────────────────────────────────────────────────────────

export const bookingReleasedEmail = both<{ order: Order }>(
  ({ order }) => ({ subject: `Booking released: ${title(order)}`, html: `<p>Your booking for ${e(title(order))} was released because the business did not confirm a deposit in time. If you paid, contact the business with your payment reference; you can also book another time.</p>` }),
  ({ order }) => ({ subject: `ቀጠሮው ተለቅቋል፦ ${amharicTitle(order)}`, html: `<p>ንግዱ ቅድመ ክፍያውን በጊዜው ስላላረጋገጠ የ«${e(amharicTitle(order))}» ቀጠሮዎ ተለቅቋል። ከፍለው ከሆነ የክፍያ ማረጋገጫ ቁጥርዎን ይዘው ንግዱን ያነጋግሩ፤ ሌላ ሰዓት መያዝም ይችላሉ።</p>` }),
);

export const waitingListClosedEmail = both<{ order: Order }>(
  ({ order }) => ({ subject: `Waiting list closed: ${title(order)}`, html: `<p>${e(title(order))} has started and no place came free. Nothing was charged.</p>` }),
  ({ order }) => ({ subject: `የተጠባባቂዎች ዝርዝር ተዘግቷል፦ ${amharicTitle(order)}`, html: `<p>ሥልጠናው (${e(amharicTitle(order))}) ተጀምሯል፤ የተለቀቀ ቦታ አልተገኘም። ምንም ክፍያ አልተፈጸመም።</p>` }),
);

export const enrolmentClosedEmail = both<{ order: Order }>(
  ({ order }) => ({ subject: `Enrolment closed: ${title(order)}`, html: `<p>Your enrolment in ${e(title(order))} was closed because the school did not confirm it in time. Nothing was charged; you can enrol again.</p>` }),
  ({ order }) => ({ subject: `ምዝገባው ተዘግቷል፦ ${amharicTitle(order)}`, html: `<p>ትምህርት ቤቱ በጊዜው ስላላረጋገጠ የ«${e(amharicTitle(order))}» ምዝገባዎ ተዘግቷል። ምንም ክፍያ አልተፈጸመም፤ እንደገና መመዝገብ ይችላሉ።</p>` }),
);

export const requestLapsedEmail = both<{ order: Order; hours: number }>(
  ({ order, hours }) => ({ subject: `Request closed: ${title(order)}`, html: `<p>Your request for ${e(title(order))} was closed because the business did not confirm it within ${hours} hours. Nothing was charged; you can send a new request.</p>` }),
  ({ order, hours }) => ({ subject: `ጥያቄው ተዘግቷል፦ ${amharicTitle(order)}`, html: `<p>ንግዱ በ${hours} ሰዓታት ውስጥ ስላላረጋገጠ ለ«${e(amharicTitle(order))}» ያቀረቡት ጥያቄ ተዘግቷል። ምንም ክፍያ አልተፈጸመም፤ አዲስ ጥያቄ መላክ ይችላሉ።</p>` }),
);

/** Nobody confirmed a payment in time. */
export const orderExpiredEmail = both<{ order: Order; days: number; saidPaid: boolean }>(
  ({ order, days, saidPaid }) => ({
    subject: `Order expired: ${title(order)}`,
    html: `<p>Your order for ${e(title(order))} expired because the payment was not confirmed within ${days} days.</p>${saidPaid ? '<p>You told us you paid. Please contact the seller with your payment reference. NodBusiness does not hold the money.</p>' : ''}`,
  }),
  ({ order, days, saidPaid }) => ({
    subject: `የትዕዛዙ ጊዜ አልፏል፦ ${amharicTitle(order)}`,
    html: `<p>ክፍያው በ${days} ቀናት ውስጥ ስላልተረጋገጠ የ«${e(amharicTitle(order))}» ትዕዛዝዎ ጊዜ አልፏል።</p>${saidPaid ? '<p>እንደከፈሉ ነግረውናል። እባክዎ የክፍያ ማረጋገጫ ቁጥርዎን ይዘው ሻጩን ያነጋግሩ። NodBusiness ገንዘቡን አይይዝም።</p>' : ''}`,
  }),
);

/** An unpaid order closed because the seller's account was closed (routes/admin.ts). */
const sellerClosed = both<null>(
  () => ({ subject: 'Your Nodbusiness order was cancelled', html: '<p>An order you placed was cancelled because the seller\'s account was closed. Nothing was paid on it, so there is nothing to refund.</p>' }),
  () => ({ subject: 'የNodbusiness ትዕዛዝዎ ተሰርዟል', html: '<p>የሻጩ መለያ ስለተዘጋ ያዘዙት ትዕዛዝ ተሰርዟል። ምንም ክፍያ ስላልተፈጸመበት የሚመለስ ገንዘብ የለም።</p>' }),
);
export const sellerClosedEmail = (lang: EmailLanguage) => sellerClosed(lang, null);

// ── The day before ───────────────────────────────────────────────────────────

export const appointmentReminderEmail = both<{ order: Order; buyer: string | null; business: string | null; startsAt: Date; phone: string | null }>(
  (p) => {
    const when = p.startsAt.toLocaleString('en-GB', { timeZone: BOOKING_TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    return {
      subject: `Reminder: ${title(p.order)}`,
      html: `<p>Hello ${e(p.buyer || '')},</p><p>Your booking at ${e(p.business ?? 'the business')}${p.order.staff_name ? ` with ${e(p.order.staff_name)}` : ''} is on ${e(when)} (Addis Ababa time).</p>
           ${p.phone ? `<p>To change or cancel, call ${e(p.phone)} or use the link in your booking email.</p>` : '<p>To cancel, use the link in your booking email.</p>'}`,
    };
  },
  (p) => ({
    subject: `ማስታወሻ፦ ${amharicTitle(p.order)}`,
    html: `<p>ሰላም${p.buyer ? ` ${e(p.buyer)}` : ''}፣</p><p>በ${e(p.business ?? 'ንግዱ')}${p.order.staff_name ? ` ከ${e(p.order.staff_name)} ጋር` : ''} ያለዎት ቀጠሮ ${e(amWhen(p.startsAt, { weekday: 'short', day: 'numeric', month: 'short' }))} (በአዲስ አበባ ሰዓት፣ በ24 ሰዓት አቆጣጠር) ነው።</p>
           ${p.phone ? `<p>ለመቀየር ወይም ለመሰረዝ ወደ ${e(p.phone)} ይደውሉ ወይም በቀጠሮ ኢሜይልዎ ውስጥ ያለውን ሊንክ ይጠቀሙ።</p>` : '<p>ለመሰረዝ በቀጠሮ ኢሜይልዎ ውስጥ ያለውን ሊንክ ይጠቀሙ።</p>'}`,
  }),
);
