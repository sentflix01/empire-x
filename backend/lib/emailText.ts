/**
 * What every two-language email shares: the languages, HTML escaping and the Amharic wrapper.
 * Apart from utils/mailer.ts so that writing an email does not need the sender.
 */
export type EmailLanguage = 'en' | 'am';
export interface Email { subject: string; html: string }
/** Writes one email in the language asked for. */
export type WriteEmail = (lang: EmailLanguage, business: string | null) => Email;

/** Only the languages the emails are written in; anything else is not stored. */
export const emailLanguage = (value: unknown): EmailLanguage | null => (value === 'en' || value === 'am' ? value : null);

/**
 * The language a buyer is using, kept with the order because most emails about it are sent later, when nobody is
 * there to ask. The app sends it with every order (X-App-Language, lib/api/client.ts); pages loaded before that
 * header existed send a gift order's language in the body.
 */
export const buyerLanguage = (req: { get(name: string): string | undefined; body?: unknown }): EmailLanguage | null =>
  emailLanguage(req.get('x-app-language')) ?? emailLanguage((req.body as { language?: unknown } | undefined)?.language);

/** Escapes text for an email's HTML body. Every value a member can type goes through this (audit NB-306). */
export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

/** Lets mail apps and screen readers read the Amharic as Amharic. */
export const amharic = (html: string) => `<div lang="am">${html}</div>`;
