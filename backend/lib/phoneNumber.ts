/**
 * lib/phoneNumber.ts — one way to write a phone number: E.164, "+251911223344".
 * Two spellings of a number must never become two accounts.
 */

/** A number typed as 09…, 9…, 07… or 7… (nine digits after the 0) is Ethiopian, with or without 251. */
export function toE164(raw: string): string | null {
  const compact = raw.replace(/[\s().-]/g, '').replace(/^00/, '+').replace(/^(?:\+?251)?0?(?=[79]\d{8}$)/, '+251');
  return /^\+?[1-9]\d{8,14}$/.test(compact) ? `+${compact.replace('+', '')}` : null;
}

/**
 * A number from Telegram or WhatsApp: always international, with or without "+". Never guessed as Ethiopian.
 * WhatsApp still writes Mexican mobiles with the old extra 1 (+521…); Telegram does not.
 */
export function providerNumberToE164(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.trim().replace(/^\+/, '').replace(/^521(?=\d{10}$)/, '52');
  return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
}
