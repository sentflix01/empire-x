/**
 * Parts of the API answer in English without an error code: sign-in, sign-up
 * and chat. A sentence listed in `auth.server` or `messages.server`
 * (locales/en.json, word for word as the API sends it) is shown in the
 * person's language; any other stays as sent.
 */
import type { TFunction } from 'i18next';
import en from '@/locales/en.json';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { tx } from '@/lib/tx';

const keysOf = (area: string, sentences: Record<string, string>) =>
  Object.entries(sentences).map(([key, english]): [string, string] => [english, `${area}.${key}`]);
const KEY_OF = new Map([...keysOf('messages.server', en.messages.server), ...keysOf('auth.server', en.auth.server)]);

export function serverText(t: TFunction, message: string): string {
  const key = KEY_OF.get(message);
  return key ? t(key, { defaultValue: message }) : message;
}

/** `apiErrorMessage`, in the person's language when the sentence is known. */
export function apiErrorText(err: unknown, fallback: string): string {
  const message = apiErrorMessage(err, fallback);
  const key = KEY_OF.get(message);
  return key ? tx(key, message) : message;
}
