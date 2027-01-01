/** The words gift cards and packages share: what is left, dates, and why the API refused. */
import type { TFunction } from 'i18next';
import en from '@/locales/en.json';

interface Left { kind: 'gift_card' | 'package'; currency: string; balance: number | null; visits_left: number | null }

const visitsLeft = (t: TFunction, count: number) => t('gifts.visitsLeft', { count });
const amountLeft = (t: TFunction, amount: string) => t('gifts.amountLeft', { amount });

export function giftLeft(t: TFunction, code: Left): string {
  return code.kind === 'gift_card'
    ? amountLeft(t, `${Number(code.balance ?? 0).toLocaleString('en-US')} ${code.currency}`)
    : visitsLeft(t, code.visits_left ?? 0);
}

/** Day first, in Addis Ababa time, as on the rest of the site ("12 Dec 2027"; Amharic writes the month in full, its short form puts the month first). */
export function giftDay(iso: string, language: string): string {
  const timeZone = 'Africa/Addis_Ababa';
  return language.startsWith('en')
    ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone })
    : new Date(iso).toLocaleDateString(language, { dateStyle: 'long', timeZone });
}

const KEY_OF = new Map(Object.entries(en.gifts.server).map(([key, english]) => [english, key]));

/**
 * The API answers in English. A sentence listed in `gifts.server` (word for word as the API sends
 * it), or one with a number in it, is shown in the person's language; any other stays as sent.
 */
export function giftErrorText(t: TFunction, err: unknown, fallbackKey: string): string {
  const message = (err as { error?: unknown } | null)?.error;
  if (typeof message !== 'string' || !message) return t(fallbackKey);
  const key = KEY_OF.get(message);
  if (key) return t(`gifts.server.${key}`);
  const amount = /^Only ([\d,.]+ [A-Z]{3}) is left on this card$/.exec(message);
  if (amount) return t('gifts.onlyAmountLeft', { amount: amount[1] });
  const visits = /^Only (\d+) visits? left in this package$/.exec(message);
  if (visits) return t('gifts.onlyVisitsLeft', { count: Number(visits[1]) });
  const limit = /^A business can list up to (\d+) gift cards and packages$/.exec(message);
  if (limit) return t('gifts.listLimit', { max: limit[1] });
  return message;
}
