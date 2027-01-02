/**
 * The texts of notifications, in English and Amharic side by side, and how one is saved. Both are kept with the
 * notification (title_am, body_am; migrate153), so the app shows the language its screen is in. What a person typed (a
 * name, a comment, a reason) stays as typed. About orders: lib/orderNotices.ts.
 */
import { amDate } from './orderEmails';

export interface NoticeText { title: string; body: string }
export interface Notice extends NoticeText { am: NoticeText }

export const notice = (title: string, body: string, titleAm: string, bodyAm: string): Notice => ({ title, body, am: { title: titleAm, body: bodyAm } });

interface Queryable { query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }> }

/** Saves one notification and returns its row, for the live update to the open app (emitNotification). */
export async function saveNotice(db: Queryable, userId: unknown, type: string, n: Notice, link: string | null): Promise<Record<string, unknown>> {
  const { rows } = await db.query(
    `INSERT INTO notifications (user_id, type, title, body, link, is_read, title_am, body_am) VALUES ($1,$2,$3,$4,$5,false,$6,$7) RETURNING *`,
    [userId, type, n.title, n.body, link, n.am.title, n.am.body],
  );
  return rows[0] as Record<string, unknown>;
}

/** A day in Addis Ababa ("3 March 2027"), whatever time zone the server runs in. */
export const enDay = (at: Date | string): string =>
  new Date(at).toLocaleDateString('en-GB', { timeZone: 'Africa/Addis_Ababa', day: 'numeric', month: 'long', year: 'numeric' });
/** A day in Addis Ababa in Amharic words ("3 ማርች 2027"). */
export const amDay = (at: Date | string): string =>
  amDate(new Date(at).toLocaleDateString('en-GB', { timeZone: 'Africa/Addis_Ababa', day: 'numeric', month: 'short', year: 'numeric' }));

// ── People and posts ─────────────────────────────────────────────────────────

type Name = string | null | undefined;
const someone = (name: Name): [string, string] => [name || 'Someone', name || 'አንድ ሰው'];

export const likedNotice = (name: Name) => { const [en, am] = someone(name); return notice(`${en} liked your post`, '', `${am} ልጥፍዎን ወደውታል`, ''); };
export const reactedNotice = (name: Name, reaction: string) => { const [en, am] = someone(name); return notice(`${en} reacted ${reaction} to your post`, '', `${am} ለልጥፍዎ ${reaction} ምላሽ ሰጥተዋል`, ''); };
export const commentedNotice = (name: Name, text: string, reply: boolean) => {
  const [en, am] = someone(name);
  return notice(`${en} ${reply ? 'replied to a comment on' : 'commented on'} your post`, text, reply ? `${am} በልጥፍዎ ላይ ላለ አስተያየት መልስ ሰጥተዋል` : `${am} በልጥፍዎ ላይ አስተያየት ሰጥተዋል`, text);
};
export const repliedNotice = (name: Name, text: string) => { const [en, am] = someone(name); return notice(`${en} replied to your comment`, text, `${am} ለአስተያየትዎ መልስ ሰጥተዋል`, text); };
export const followRequestNotice = (name: Name) => { const [en, am] = someone(name); return notice(`${en} asked to follow you`, '', `${am} እርስዎን ለመከተል ጠይቀዋል`, ''); };
export const followAcceptedNotice = (name: Name) => { const [en, am] = someone(name); return notice(`${en} accepted your follow request`, '', `${am} የመከተል ጥያቄዎን ተቀብለዋል`, ''); };
/** Several likes, comments or follows with the same link, shown as one (routes/notifications.ts). */
export const groupedTitles = (type: string, count: unknown) => ({
  title: `${count} people ${type === 'like' ? 'liked' : type === 'comment' ? 'commented on' : 'followed'} your post`,
  title_am: `${count} ሰዎች ${type === 'like' ? 'ልጥፍዎን ወደውታል' : type === 'comment' ? 'በልጥፍዎ ላይ አስተያየት ሰጥተዋል' : 'ልጥፍዎን ተከትለዋል'}`,
});
/** `place`: the business or the group the message is in; none in a private chat. */
export const messageNotice = (name: Name, place: { business: string } | { group: string | null } | null, preview: { en: string; am: string }) => {
  const [en, am] = someone(name);
  if (!place) return notice(en, preview.en, am, preview.am);
  return 'business' in place ? notice(`${en} · ${place.business}`, preview.en, `${am} · ${place.business}`, preview.am)
    : notice(`${en} in ${place.group ?? 'a group'}`, preview.en, `${am} · ${place.group ?? 'ቡድን'}`, preview.am);
};
export const messageRequestNotice = (name: Name, preview: { en: string; am: string }) =>
  notice(`Message request from ${name ?? 'someone'}`, preview.en, `የመልዕክት ጥያቄ ከ${name ?? 'አንድ ሰው'}`, preview.am);

// ── Products ─────────────────────────────────────────────────────────────────

export const lowStockNotice = (product: unknown, left: number) =>
  notice(`⚠️ Low stock: ${product}`, `Only ${left} unit${left !== 1 ? 's' : ''} left.`, `⚠️ ክምችቱ እያለቀ ነው፦ ${product}`, `የቀረው ብዛት፦ ${left}።`);
export const priceDropNotice = (product: unknown, price: number, currency: string, target: unknown) =>
  notice(`🏷️ Price drop! ${product}`, `Price dropped to ${price.toLocaleString()} ${currency} — your target was ${target}`,
    `🏷️ ዋጋው ቀንሷል! ${product}`, `አዲሱ ዋጋ ${price.toLocaleString()} ${currency} ነው፤ እርስዎ የጠበቁት ዋጋ ${target} ነበር።`);

// ── A business, its website and its plan ─────────────────────────────────────

export const sitePublishedNotice = (site: string) =>
  notice(`${site} is now live`, 'A business you follow just published its site.', `የ«${site}» ድረ-ገጽ አሁን ክፍት ነው`, 'የሚከተሉት ንግድ ድረ-ገጹን አሁን አትሟል።');
export const partnerInviteNotice = (business: string | null) =>
  notice('A business invited you to partner', `${business ?? 'A business'} offered you a commission storefront.`, 'አንድ ንግድ ለአጋርነት ጋብዞዎታል', `${business ? `«${business}»` : 'አንድ ንግድ'} በኮሚሽን የሚሠሩበት የመሸጫ ገጽ አቅርቦልዎታል።`);
export const businessClosedNotice = (name: string) =>
  notice('Business closed', `${name} has been deleted as you requested. Orders and payment receipts stay in your history.`, 'ንግዱ ተዘግቷል', `በጠየቁት መሠረት «${name}» ተሰርዟል። ትዕዛዞች እና የክፍያ ደረሰኞች በታሪክዎ ውስጥ ይቆያሉ።`);
export const deletionApprovedNotice = (name: string, closes: string, customers: number, note: string | null) =>
  notice('Deletion request approved', `${name} closes on ${closes}. Your announcement was sent to ${customers} customer(s) and is shown on your website until then.${note ? ` Note from Nodbusiness: ${note}` : ''}`,
    'የመሰረዝ ጥያቄዎ ጸድቋል', `«${name}» የሚዘጋው ${amDay(closes)} ነው። ማስታወቂያዎ ለ${customers} ደንበኞች ተልኳል፤ እስከዚያ ቀን ድረስ በድረ-ገጽዎ ላይ ይታያል።${note ? ` የNodbusiness ማስታወሻ፦ ${note}` : ''}`);
export const deletionRejectedNotice = (name: string, note: string) =>
  notice('Deletion request not approved', `${name} stays open. Nodbusiness: ${note}`, 'የመሰረዝ ጥያቄዎ አልጸደቀም', `«${name}» ክፍት ሆኖ ይቆያል። Nodbusiness፦ ${note}`);
export const planPaidNotice = (plan: string, until: Date) =>
  notice('Payment received', `Your ${plan} plan is active until ${enDay(until)}. Your receipt is in Billing history.`, 'ክፍያው ደርሷል', `የ${plan} ዕቅድዎ እስከ ${amDay(until)} ያገለግላል። ደረሰኝዎ በክፍያ ታሪክ (Billing history) ውስጥ ይገኛል።`);
export const planPaymentFailedNotice = () =>
  notice('Payment failed', 'Your Nodbusiness subscription payment failed. Update your payment method to keep your features.', 'ክፍያው አልተሳካም', 'የNodbusiness ዕቅድ ክፍያዎ አልተሳካም። አገልግሎቶቹን ማግኘት ለመቀጠል የክፍያ መንገድዎን ያስተካክሉ።');

/** Shown only to websites that do not fit Free; the renewal email says it too. */
export const FREE_HINT = 'Or make it fit Free: one website, basic sections only, up to 50 products and services. Then publish it again.';
const FREE_HINT_AM = 'ወይም ለነጻው ዕቅድ እንዲስማማ ያድርጉት፦ አንድ ድረ-ገጽ፣ መሠረታዊ ክፍሎች ብቻ፣ እስከ 50 ምርቶች እና አገልግሎቶች። ከዚያ እንደገና ያትሙት።';
/** The plan ended `day` days ago (scripts/business-subscription-lifecycle.js). `removal`: when the business is removed. */
export function planEndedNotice(business: string | null, day: number, removal: Date): Notice {
  const name = business || 'your business';
  const am = business ? `«${business}»` : 'ንግድዎ';
  if (day === 0) return notice('Your plan has ended', `${name} stays visible for 24 hours. Renew to keep it online. ${FREE_HINT}`, 'ዕቅድዎ አብቅቷል', `${am} ለ24 ሰዓታት መታየቱን ይቀጥላል። ክፍት ሆኖ እንዲቆይ ዕቅዱን ያድሱ። ${FREE_HINT_AM}`);
  if (day === 3 || day === 7) return notice('Your website is hidden', `Renew ${name} to make it visible again. It will be removed on ${enDay(removal)} if it stays unpaid. ${FREE_HINT}`, 'ድረ-ገጽዎ ተደብቋል', `${am} እንደገና እንዲታይ ዕቅዱን ያድሱ። ካልተከፈለ ${amDay(removal)} ይወገዳል። ${FREE_HINT_AM}`);
  if (day === 9) return notice('Last day to renew', `${name} and its website will be removed tomorrow unless you renew today.`, 'ለማደስ የመጨረሻው ቀን', `ዛሬ ካላደሱ ${am} እና ድረ-ገጹ ነገ ይወገዳሉ።`);
  return notice('Business profile removed', `${name} was removed because its plan stayed unpaid. Your Nodbusiness account is still available.`, 'የንግድ መገለጫው ተወግዷል', `የዕቅዱ ክፍያ ስላልተፈጸመ ${am} ተወግዷል። የNodbusiness መለያዎ አሁንም አለ።`);
}
/** The plan ended and the business moved to Free. `offline`: it has no published website. */
export const movedToFreeNotice = (business: string | null, offline: boolean) => {
  const am = business ? `«${business}»` : 'ንግድዎ';
  return offline
    ? notice('Your plan has ended', `${business || 'Your business'} has no published website, so it is now on the Free level and offline. Everything is saved. Publish a website with basic sections for free, or choose a plan.`,
      'ዕቅድዎ አብቅቷል', `${am} የታተመ ድረ-ገጽ ስለሌለው አሁን በነጻው ዕቅድ ላይ ነው፤ ለደንበኞችም አይታይም። ሁሉም ነገር ተቀምጧል። መሠረታዊ ክፍሎች ያሉት ድረ-ገጽ በነጻ ያትሙ፣ ወይም ዕቅድ ይምረጡ።`)
    : notice('Your website is now on Free', `The plan of ${business || 'your business'} has ended. Your website stays online on the Free level: basic sections and up to 50 products and services.`,
      'ድረ-ገጽዎ አሁን በነጻው ዕቅድ ላይ ነው', `የ${am} ዕቅድ አብቅቷል። ድረ-ገጽዎ በነጻው ዕቅድ ክፍት ሆኖ ይቆያል፦ መሠረታዊ ክፍሎች እና እስከ 50 ምርቶች እና አገልግሎቶች።`);
};
export const planEndsSoonNotice = (business: string | null, trial: boolean, ends: Date | string, movesToFree: boolean) =>
  notice(trial ? 'Your free period ends soon' : 'Your plan ends soon',
    `${business || 'your business'}: ${trial ? 'the free period' : 'the plan'} ends on ${enDay(ends)}. ${movesToFree ? 'Your website then moves to Free and stays online.' : 'Renew to keep your website published.'}`,
    trial ? 'ነጻ ጊዜዎ በቅርቡ ያበቃል' : 'ዕቅድዎ በቅርቡ ያበቃል',
    `${business ? `«${business}»` : 'ንግድዎ'}፦ ${trial ? 'ነጻ ጊዜው' : 'ዕቅዱ'} ${amDay(ends)} ያበቃል። ${movesToFree ? 'ከዚያ በኋላ ድረ-ገጽዎ ወደ ነጻው ዕቅድ ይዛወራል፤ ክፍት ሆኖም ይቆያል።' : 'ድረ-ገጽዎ እንደታተመ እንዲቆይ ዕቅዱን ያድሱ።'}`);

// ── Customers of a business ──────────────────────────────────────────────────

export const loyaltyFullNotice = (reward: string, business: string | null) =>
  notice(`Your loyalty card is full: ${reward}`, `Ask ${business ?? 'the business'} for your reward.`, `የታማኝነት ካርድዎ ሞልቷል፦ ${reward}`, `ሽልማትዎን ከ${business ? `«${business}»` : 'ንግዱ'} ይጠይቁ።`);
export const membershipEndedNotice = (business: string, plan: string, leftUntil: Date | null) => {
  const day = leftUntil && enDay(leftUntil);
  return notice(day ? `${business} cancelled one period of your membership` : `${business} ended your membership`, `${plan}. ${day ? `You are still a member until ${day}. ` : ''}Ask the business about your payment.`,
    day ? `«${business}» ከአባልነትዎ አንዱን ጊዜ ሰርዟል` : `«${business}» አባልነትዎን አቋርጧል`, `${plan}። ${leftUntil ? `እስከ ${amDay(leftUntil)} አባል ሆነው ይቆያሉ። ` : ''}ስለ ክፍያዎ ንግዱን ይጠይቁ።`);
};
export const membershipEndsNotice = (business: string, plan: string, ends: Date) =>
  notice(`Your membership ends on ${enDay(ends)}`,
    `${plan} at ${business}. It does not renew by itself. To go on, pay for the next period before that day.`, `አባልነትዎ ${amDay(ends)} ያበቃል`, `${plan}፣ በ«${business}»። በራሱ አይታደስም። ለመቀጠል ከዚያ ቀን በፊት ለቀጣዩ ጊዜ ይክፈሉ።`);
export const availableNowNotice = (business: string, choice: string | null) =>
  notice(choice ? `${choice} is available now` : `Good news from ${business}`, choice ? `${business}: you asked us to tell you.` : 'You asked to be told. Open the website to see.',
    choice ? `«${choice}» አሁን ይገኛል` : `መልካም ዜና ከ«${business}»`, choice ? `${business}፦ እንድናሳውቅዎት ጠይቀው ነበር።` : 'እንድናሳውቅዎት ጠይቀው ነበር። ለማየት ድረ-ገጹን ይክፈቱ።');
/** For the owner: the first person on the waiting list. */
export const someoneWaitingNotice = (what: string) => notice('Someone is waiting', what, 'በተጠባባቂዎች ዝርዝር ላይ ሰው አለ', what);

// ── The account, reports and appeals ─────────────────────────────────────────

export const emailAddedNotice = (email: string) =>
  notice('Email added to your account', `${email} can now be used to sign in. If you did not add it, contact support now.`, 'ወደ መለያዎ ኢሜይል ታክሏል', `አሁን በ${email} መግባት ይቻላል። እርስዎ ካልጨመሩት አሁኑኑ የድጋፍ ቡድናችንን ያነጋግሩ።`);
export const withdrawalNotice = (userId: string, amount: number) =>
  notice('Withdrawal Request', `User ${userId} requested withdrawal of ${amount} ETB`, 'ገንዘብ የማውጣት ጥያቄ', `ተጠቃሚ ${userId} ${amount} ETB ለማውጣት ጠይቀዋል`);

/** What was reported, by its English label (TARGET_LABEL, lib/moderation.ts): on its own, and as "your …". */
const REPORTED: Record<string, [string, string]> = {
  post: ['ልጥፍ', 'ልጥፍዎ'], listing: ['ለሽያጭ የቀረበ ዕቃ', 'ለሽያጭ ያቀረቡት ዕቃ'], comment: ['አስተያየት', 'አስተያየትዎ'], message: ['መልዕክት', 'መልዕክትዎ'],
  review: ['ግምገማ', 'ግምገማዎ'], website: ['ድረ-ገጽ', 'ድረ-ገጽዎ'], account: ['መለያ', 'መለያዎ'],
};
const BODY_MAX = 999;
/** The statement of reasons (DSA Art. 17) to the person whose content it was; `hint` says how to appeal. */
export function decisionNotice(action: string, label: string, reason: string | null, hint: NoticeBoth): Notice {
  const [, yours] = REPORTED[label] ?? [label, label];
  const title = action === 'remove_content' ? (label === 'website' ? 'Your website was taken down' : `Your ${label} was removed`)
    : action === 'ban' ? 'Your account has been suspended' : `Warning about your ${label}`;
  const titleAm = action === 'remove_content' ? `${yours} ተነስቷል` : action === 'ban' ? 'መለያዎ ታግዷል' : `ማስጠንቀቂያ ስለ ${yours}`;
  const base = action === 'warn'
    ? `Your ${label} was reported and breaks the community guidelines. Reason: ${reason}. Further breaches can lead to removal or suspension.` : `Reason: ${reason}`;
  const baseAm = action === 'warn'
    ? `${yours} ጥቆማ ቀርቦበታል፤ የማኅበረሰብ መመሪያዎችንም ይጥሳል። ምክንያት፦ ${reason}። ጥሰቱ ከተደገመ ይዘቱ ሊነሳ ወይም መለያዎ ሊታገድ ይችላል።` : `ምክንያት፦ ${reason}`;
  // Keep the notice within the 1000-character notification body.
  const fit = (text: string, end: string) => (end ? `${text.slice(0, BODY_MAX - end.length)} ${end}` : text);
  return notice(title, fit(base, hint.en), titleAm, fit(baseAm, hint.am));
}
export interface NoticeBoth { en: string; am: string }
export const APPEAL_HINT_AM = 'ይህ ስህተት ነው ብለው ካሰቡ በ180 ቀናት ውስጥ አንድ ጊዜ ይግባኝ መጠየቅ ይችላሉ፦ ይህን ማሳወቂያ ወይም «ግላዊነት እና ደህንነት» → «የመለያ ሁኔታ»ን ይክፈቱ፤ '
  + 'መለያዎ ከታገደ ደግሞ ወደ /appeal ይሂዱና ኢሜይልዎን በኮድ ያረጋግጡ። በተቻለ መጠን ሌላ ሰው ይመለከተዋል።';

/** To the person who reported something: what came of it. */
export function reportOutcomeNotice(label: string, action: string): Notice {
  const en = action === 'dismiss' ? 'We reviewed it and found no breach of our guidelines.'
    : action === 'remove_content' ? (label === 'website' ? 'We took the website down.' : `We removed the ${label}.`)
      : action === 'ban' ? 'We suspended the account responsible.' : 'We warned the person responsible.';
  const am = action === 'dismiss' ? 'ተመልክተነዋል፤ መመሪያዎቻችንን የሚጥስ ነገር አላገኘንም።'
    : action === 'remove_content' ? (label === 'website' ? 'ድረ-ገጹን አንስተነዋል።' : 'ጥቆማ የቀረበበትን ይዘት አንስተነዋል።')
      : action === 'ban' ? 'ኃላፊነት ያለበትን መለያ አግደነዋል።' : 'ኃላፊነት ላለበት ሰው ማስጠንቀቂያ ሰጥተናል።';
  return notice('Update on your report', `Thanks for your report about a ${label}. ${en}`, 'ስላቀረቡት ጥቆማ', `ስለ ${REPORTED[label]?.[0] ?? label} ላቀረቡት ጥቆማ እናመሰግናለን። ${am}`);
}
export const reportClosedNotice = (dismissed: boolean) =>
  notice('Update on your report', dismissed ? 'We reviewed your report and found no breach of our guidelines.' : 'We reviewed your report and closed it.',
    'ስላቀረቡት ጥቆማ', dismissed ? 'ጥቆማዎን ተመልክተነዋል፤ መመሪያዎቻችንን የሚጥስ ነገር አላገኘንም።' : 'ጥቆማዎን ተመልክተን ዘግተነዋል።');
export const siteRestoredNotice = (live: boolean, note: string) => {
  const n = notice('Your website was restored', `${live ? 'Your website is live again at the same address.' : 'Your website is back in your Studio.'} Note from our team: ${note}`,
    'ድረ-ገጽዎ ተመልሷል', `${live ? 'ድረ-ገጽዎ በዚያው አድራሻ እንደገና ክፍት ነው።' : 'ድረ-ገጽዎ ወደ ስቱዲዮዎ ተመልሷል።'} የቡድናችን ማስታወሻ፦ ${note}`);
  return { ...n, body: n.body.slice(0, 1000), am: { ...n.am, body: n.am.body.slice(0, 1000) } };
};

export const APPEALED: Record<string, [string, string]> = {
  remove_content: ['the removal of your content', 'ይዘትዎ በመነሳቱ'], warn: ['the warning you received', 'በተሰጠዎት ማስጠንቀቂያ'], ban: ['the suspension of your account', 'መለያዎ በመታገዱ'],
};
export const appealReceivedNotice = (action: string) =>
  notice('We received your appeal', `Where possible, a person who did not make the first decision will review your appeal against ${APPEALED[action]?.[0]}. We aim to reply within 14 days.`,
    'ይግባኝዎ ደርሶናል', `${APPEALED[action]?.[1]} ላይ ያቀረቡትን ይግባኝ በተቻለ መጠን የመጀመሪያውን ውሳኔ ያልሰጠ ሰው ይመለከተዋል። በ14 ቀናት ውስጥ መልስ ለመስጠት እንጥራለን።`);

/** What changed when an appeal was decided, by the English sentence lib/appeals.ts picks. */
export const APPEAL_CHANGES = {
  listing: ['Your listing is back as a draft; publish it again when it is ready.', 'ለሽያጭ ያቀረቡት ዕቃ እንደ ረቂቅ ተመልሷል፤ ዝግጁ ሲሆን እንደገና ያትሙት።'],
  website: ['Your website is back as it was before it was taken down.', 'ድረ-ገጽዎ ከመነሳቱ በፊት ወደነበረበት ተመልሷል።'],
  content: ['Your content is visible again.', 'ይዘትዎ እንደገና ይታያል።'],
  active: ['Your account is active again; you can sign in.', 'መለያዎ እንደገና ይሠራል፤ መግባት ይችላሉ።'],
  otherBan: ['Another suspension on your account still applies.', 'በመለያዎ ላይ ያለ ሌላ እገዳ አሁንም ይሠራል።'],
  warning: ['The warning has been withdrawn.', 'ማስጠንቀቂያው ተነስቷል።'],
  stands: ['We looked at it again and the decision stays in place.', 'እንደገና ተመልክተነዋል፤ ውሳኔው እንዳለ ይቆያል።'],
} as const;
export const appealDecidedNotice = (change: keyof typeof APPEAL_CHANGES, note: string) =>
  notice(change === 'stands' ? 'Your appeal was reviewed: the decision stands' : 'Your appeal was successful', `${APPEAL_CHANGES[change][0]} Reviewer's note: ${note}`,
    change === 'stands' ? 'ይግባኝዎ ታይቷል፦ ውሳኔው ይጸናል' : 'ይግባኝዎ ተቀባይነት አግኝቷል', `${APPEAL_CHANGES[change][1]} የገምጋሚው ማስታወሻ፦ ${note}`);

// ── Taken away by an admin: a reward (lib/businessRewards.ts) or a certificate (routes/credentials.ts) ────────

/** The reason an admin typed, or null when it is missing or not 5 to 500 characters. */
export const removalReason = (body: unknown): string | null => {
  const typed = (body as { reason?: unknown } | null | undefined)?.reason;
  const reason = typeof typed === 'string' ? typed.trim() : '';
  return reason.length >= 5 && reason.length <= 500 ? reason : null;
};
const REWARD_NAMES = { customers: ['customers reward', 'የደንበኞች ሽልማት'], rating: ['Highly rated reward', 'የከፍተኛ ደረጃ ሽልማት'] } as const;
/** reason: null when the reward is given back. */
export const rewardNotice = (business: string | null, kind: keyof typeof REWARD_NAMES, reason: string | null) => {
  const [en, am] = REWARD_NAMES[kind];
  const name = business || 'your business';
  const nameAm = business ? `«${business}»` : 'ንግድዎ';
  return reason
    ? notice(`${name}: reward removed`, `Nodbusiness removed the ${en}. Reason: ${reason}`, `${nameAm}፦ ሽልማት ተወግዷል`, `Nodbusiness ${am} አስወግዷል። ምክንያት፦ ${reason}`)
    : notice(`${name}: reward given back`, `Nodbusiness gave back the ${en}. It shows when the numbers reach it.`, `${nameAm}፦ ሽልማት ተመልሷል`, `Nodbusiness ${am} መልሷል። ቁጥሮቹ ሲደርሱ ይታያል።`);
};
export const credentialRemovedNotice = (name: string, reason: string) =>
  notice('Removed from your profile', `Nodbusiness removed "${name}". Reason: ${reason}`, 'ከመገለጫዎ ተወግዷል', `Nodbusiness «${name}»ን አስወግዷል። ምክንያት፦ ${reason}`);
