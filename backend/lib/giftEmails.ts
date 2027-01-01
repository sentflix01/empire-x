/**
 * The emails a gift card or package buyer gets, in English or Amharic. The language is the one the buyer
 * used when ordering (orders.buyer_language, migrate148); orders without one get English.
 * Every value from a person is escaped here; the mailer cleans the subject.
 */
import { escapeHtml } from '../utils/mailer';
import type { GiftCodeView } from './giftCodes';

export type EmailLanguage = 'en' | 'am';
export interface GiftEmail { subject: string; html: string }

/** Only the languages these emails are written in; anything else is not stored. */
export const emailLanguage = (value: unknown): EmailLanguage | null => (value === 'en' || value === 'am' ? value : null);

/** Lets mail apps and screen readers read the Amharic as Amharic. */
const amharic = (html: string) => `<div lang="am">${html}</div>`;
const bigCode = (code: string) => `<p style="font-size:20px;font-weight:bold;letter-spacing:2px">${escapeHtml(code)}</p>`;

/** Right after ordering: how to pay, and that the code comes later. */
export function giftOrderedEmail(lang: EmailLanguage, { name, buyer, link }: { name: string; buyer: string; link: string }): GiftEmail {
  const open = (label: string) => `<p><a href="${escapeHtml(link)}">${label}</a></p>`;
  if (lang === 'am') {
    return {
      subject: `ትዕዛዝዎ፦ ${name}`,
      html: amharic(`<p>እናመሰግናለን፣ ${escapeHtml(buyer)}። በትዕዛዝ ገጽዎ ላይ ባለው መረጃ ለንግዱ በቀጥታ ይክፈሉ። ንግዱ ክፍያዎን ሲያረጋግጥ ኮዱን በኢሜይል እንልክልዎታለን።</p>${open('ትዕዛዝዎን ይክፈቱ')}`),
    };
  }
  return {
    subject: `Your order: ${name}`,
    html: `<p>Thank you, ${escapeHtml(buyer)}. Pay the business directly with the details on your order page. When they confirm your payment, we email you the code.</p>${open('Open your order')}`,
  };
}

/** The gift code: the only place the plain code is ever shown. */
export function giftCodeEmail(lang: EmailLanguage, { code, view, business, recipient }: { code: string; view: GiftCodeView; business: string | null; recipient: string | null }): GiftEmail {
  const amount = `${Number(view.initial_value ?? 0).toLocaleString('en-US')} ${escapeHtml(view.currency)}`;
  const visits = view.initial_visits ?? 0;
  const until = (locale: string) => escapeHtml(new Date(view.expires_at).toLocaleDateString(locale, { dateStyle: 'long', timeZone: 'Africa/Addis_Ababa' }));
  if (lang === 'am') {
    const what = view.kind === 'gift_card' ? `${amount} የሚያወጣ` : `${visits} ${visits === 1 ? 'ጉብኝት' : 'ጉብኝቶች'}`;
    return {
      subject: `የስጦታ ኮድዎ፦ ${view.name}`,
      html: amharic(`<p>እናመሰግናለን። ከ${escapeHtml(business ?? 'ንግዱ')} የገዙት ${escapeHtml(view.name)}${recipient ? ` (ለ${escapeHtml(recipient)})` : ''} ይኸውና፦ ${what}።</p>
     ${bigCode(code)}
     <p>ይህንን ኮድ በንግዱ ያሳዩ፤ ሲጠቀሙበት የተጠቀሙት ይቀነሳል። እስከ ${until('am')} ያገለግላል።</p>
     <p>ኮዱን በሚስጥር ይያዙ፤ ኮዱ ያለው ማንኛውም ሰው ሊጠቀምበት ይችላል።</p>`),
    };
  }
  const what = view.kind === 'gift_card' ? `${amount} to spend` : `${visits} visit${visits === 1 ? '' : 's'}`;
  return {
    subject: `Your gift code: ${view.name}`,
    html: `<p>Thank you. Here is your ${escapeHtml(view.name)}${recipient ? ` for ${escapeHtml(recipient)}` : ''} from ${escapeHtml(business ?? 'the business')}: ${what}.</p>
     ${bigCode(code)}
     <p>Show this code at the business; they take it off when you use it. Valid until ${until('en-GB')}.</p>
     <p>Keep it private: anyone with the code can use it.</p>`,
  };
}

/** The business says the reported payment has not arrived. */
export function giftPaymentMissingEmail(lang: EmailLanguage, name: string): GiftEmail {
  return lang === 'am'
    ? { subject: `ክፍያው አልደረሰም፦ ${name}`, html: amharic(`<p>ለ${escapeHtml(name)} የከፈሉት ክፍያ ለሻጩ ገና አልደረሰም። እባክዎ በትዕዛዝ ገጽዎ ላይ ያለውን የክፍያ መረጃ ያረጋግጡ።</p>`) }
    : { subject: `Payment not received: ${name}`, html: `<p>The seller has not received your payment for ${escapeHtml(name)} yet. Please check the payment details on your order page.</p>` };
}

/** Nobody confirmed a payment in time. */
export function giftExpiredEmail(lang: EmailLanguage, { name, days, saidPaid }: { name: string; days: number; saidPaid: boolean }): GiftEmail {
  return lang === 'am'
    ? { subject: `የትዕዛዙ ጊዜ አልፏል፦ ${name}`, html: amharic(`<p>ክፍያው በ${days} ቀናት ውስጥ ስላልተረጋገጠ የ${escapeHtml(name)} ትዕዛዝዎ ጊዜ አልፏል።</p>${saidPaid ? '<p>እንደከፈሉ ነግረውናል። እባክዎ የክፍያ ማረጋገጫ ቁጥርዎን ይዘው ሻጩን ያነጋግሩ። NodBusiness ገንዘቡን አይይዝም።</p>' : ''}`) }
    : { subject: `Order expired: ${name}`, html: `<p>Your order for ${escapeHtml(name)} expired because the payment was not confirmed within ${days} days.</p>${saidPaid ? '<p>You told us you paid. Please contact the seller with your payment reference. NodBusiness does not hold the money.</p>' : ''}` };
}
