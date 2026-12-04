/**
 * Terms that must be handled the same way everywhere. Kept names stay as
 * written; fixed terms get one agreed translation (filled in the workbook's
 * Glossary sheet by the language team).
 */
export const KEEP_AS_IS = [
  ['Nodbusiness / NodBusiness', 'Brand name. Never translate or transliterate.'],
  ['Nodbusiness Pro', 'Plan name. Keep as written.'],
  ['telebirr, CBE Birr, Chapa, Google, Stripe', 'Company and product names. Keep as written.'],
  ['ETB, USD, PDF, QR, OTP, CVV, CVC, MB, GB', 'Codes and units. Keep as written.'],
  ['{{name}}, {{count}}, {{amount}} …', 'Placeholders. The app puts a value there. Copy them exactly, letters and braces included.'],
  ['<b> </b>, <a> </a>', 'Formatting tags. Keep them around the matching words; you may move them within the sentence.'],
];

/** Fixed terms: the language team agrees one translation for each. */
export const FIXED_TERMS = [
  ['Showroom', 'A business website built in the app'],
  ['Business', 'A company profile on Nodbusiness'],
  ['Marketplace', 'Where products are listed and bought'],
  ['Feed', 'The list of posts on the Home page'],
  ['Post', 'Something a person shares in the feed (noun)'],
  ['Follow / Unfollow', 'Subscribe to someone’s posts'],
  ['Order', 'A purchase from a seller'],
  ['Seller / Buyer', 'The two sides of an order'],
  ['Subscription / Plan', 'What a business pays monthly'],
  ['Wallet', 'The money balance page'],
  ['Two-factor sign-in', 'Second step after the password'],
  ['Sign in / Sign out', 'Entering and leaving an account'],
];
