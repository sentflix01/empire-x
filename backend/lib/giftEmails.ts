/**
 * The two emails only a gift card or package buyer gets, in English or Amharic (the others: lib/orderEmails.ts).
 * The language is the one the buyer used when ordering (orders.buyer_language, migrate148), else English.
 * Every value from a person is escaped here; the mailer cleans the subject.
 */
import { amharic, escapeHtml, type Email, type EmailLanguage } from './emailText';
import type { GiftCodeView } from './giftCodes';

const bigCode = (code: string) => `<p style="font-size:20px;font-weight:bold;letter-spacing:2px">${escapeHtml(code)}</p>`;

/** Right after ordering: how to pay, and that the code comes later. */
export function giftOrderedEmail(lang: EmailLanguage, { name, buyer, link }: { name: string; buyer: string; link: string }): Email {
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
export function giftCodeEmail(lang: EmailLanguage, { code, view, business, recipient }: { code: string; view: GiftCodeView; business: string | null; recipient: string | null }): Email {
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
