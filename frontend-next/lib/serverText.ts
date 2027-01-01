/**
 * The sign-in and sign-up API answers in English, often without an error code.
 * A sentence listed in `auth.server` (locales/en.json, word for word as the
 * API sends it) is shown in the person's language; any other stays as sent.
 */
import type { TFunction } from 'i18next';
import en from '@/locales/en.json';

const KEY_OF = new Map(Object.entries(en.auth.server).map(([key, english]) => [english, key]));

export function serverText(t: TFunction, message: string): string {
  const key = KEY_OF.get(message);
  return key ? t(`auth.server.${key}`, { defaultValue: message }) : message;
}
