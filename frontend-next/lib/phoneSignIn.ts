/**
 * Sign up and sign in with a phone number through Telegram or WhatsApp (DECISIONS 2027-01-01).
 * The API decides everything (backend/routes/phoneAuth.ts); this file carries the requests and keeps, for this tab,
 * what has to survive leaving the page: the way back, a referral code and a WhatsApp sign-in in progress.
 */
import type { TFunction } from 'i18next';
import client, { storeToken } from '@/lib/api/client';
import { apiErrorBody, apiErrorMessage } from '@/lib/apiErrorMessage';
import { safeReturnPath } from '@/lib/safeReturnPath';

const BASE = '/api/auth/phone';
const real = { headers: { 'X-Account-Mode': 'real' } };

export interface PhoneOptions { telegram: boolean; whatsapp: boolean }
export const NO_PHONE_OPTIONS: PhoneOptions = { telegram: false, whatsapp: false };

export type WhatsAppStatus = 'waiting' | 'asked' | 'refused' | 'no_number' | 'limited' | 'expired';

/** What the API answers once the number is proved: a session, a second step, or "finish signing up". */
export interface PhoneSignInResult {
  access_token?: string;
  mfa_required?: boolean;
  mfa_token?: string;
  signup_required?: boolean;
  signup_token?: string;
  phone?: string;
}

export interface WhatsAppAttempt { url: string; message: string; number: string; match: number; expiresAt: number }
export interface PhoneJourney { returnTo?: string; refCode?: string }

const keepSession = (data: PhoneSignInResult): PhoneSignInResult => { if (data.access_token) storeToken(data.access_token); return data; };

/** Which buttons to show. None when the API does not answer: email and Google stay. */
export async function phoneOptions(): Promise<PhoneOptions> {
  try {
    const { data } = await client.get<Partial<PhoneOptions>>(`${BASE}/options`);
    return { telegram: data?.telegram === true, whatsapp: data?.whatsapp === true };
  } catch { return NO_PHONE_OPTIONS; }
}

/** The Telegram page to go to. */
export async function startTelegram(journey: PhoneJourney): Promise<string> {
  const { data } = await client.post<{ url: string }>(`${BASE}/telegram/start`, {}, real);
  if (new URL(data.url).origin !== 'https://oauth.telegram.org') throw new Error('Unexpected sign-in address');
  write(JOURNEY_KEY, journey);
  return data.url;
}

export async function finishTelegram(code: string, state: string): Promise<PhoneSignInResult> {
  return keepSession((await client.post<PhoneSignInResult>(`${BASE}/telegram/callback`, { code, state }, real)).data);
}

export async function startWhatsApp(): Promise<WhatsAppAttempt> {
  const { data } = await client.post<{ url: string; message: string; whatsapp_number: string; match_number: number; expires_in: number }>(`${BASE}/whatsapp/start`, {}, real);
  const attempt = { url: data.url, message: data.message, number: data.whatsapp_number, match: data.match_number, expiresAt: Date.now() + data.expires_in * 1000 };
  write(ATTEMPT_KEY, attempt);
  return attempt;
}

export async function whatsAppStatus(): Promise<{ status: WhatsAppStatus } | { result: PhoneSignInResult }> {
  const { data } = await client.post<PhoneSignInResult & { status?: WhatsAppStatus }>(`${BASE}/whatsapp/status`, {}, real);
  return data.status ? { status: data.status } : { result: keepSession(data) };
}

export async function completePhoneSignup(signupToken: string, answer: { date_of_birth: string; accepted_terms_version: string }): Promise<void> {
  keepSession((await client.post<PhoneSignInResult>(`${BASE}/complete`, { signup_token: signupToken, ...answer }, real)).data);
}

// ── Kept for this tab ────────────────────────────────────────────────────────

const JOURNEY_KEY = 'nb_phone_journey';
const ATTEMPT_KEY = 'nb_whatsapp_attempt';

function write(key: string, value: unknown): void {
  try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* private window: only the way back is lost */ }
}
function read<T>(key: string): T | null {
  try { return JSON.parse(sessionStorage.getItem(key) ?? 'null') as T | null; } catch { return null; }
}
const forget = (key: string) => { try { sessionStorage.removeItem(key); } catch { /* nothing kept */ } };

export function savedJourney(): PhoneJourney {
  const j = read<PhoneJourney>(JOURNEY_KEY);
  return { returnTo: safeReturnPath(j?.returnTo ?? null), refCode: typeof j?.refCode === 'string' ? j.refCode : undefined };
}
export const forgetJourney = () => forget(JOURNEY_KEY);

/** Phones often reload the page when the person comes back from WhatsApp: the same attempt goes on. */
export function savedWhatsAppAttempt(): WhatsAppAttempt | null {
  const a = read<WhatsAppAttempt>(ATTEMPT_KEY);
  return a && a.expiresAt > Date.now() && a.url?.startsWith('https://wa.me/') ? a : null;
}
export const forgetWhatsAppAttempt = () => forget(ATTEMPT_KEY);

// A suspended person proved who they are by signing in: /appeal opens without an emailed code. In memory only.
let appealToken: string | null = null;
export function takeAppealToken(): string | null { const token = appealToken; appealToken = null; return token; }

const TELEGRAM_RETRY = ['PHONE_NOT_SHARED', 'TELEGRAM_LOGIN_EXPIRED', 'TELEGRAM_UNAVAILABLE', 'TELEGRAM_NOT_VERIFIED'];
/** Whether going to Telegram again can help. It cannot when the number belongs to another account or the account is suspended. */
export function telegramCanRetry(err: unknown): boolean {
  const code = apiErrorBody(err)?.code;
  return typeof code === 'string' && TELEGRAM_RETRY.includes(code);
}

/** The API's refusal in the person's language. */
export function phoneErrorText(t: TFunction, err: unknown): string {
  const body = apiErrorBody(err);
  const said = apiErrorMessage(err, t('phoneAuth.failed'));
  if (typeof body?.appeal_token === 'string') appealToken = body.appeal_token;
  if (body?.code === 'PHONE_USES_OTHER_APP') {
    return t('phoneAuth.errors.PHONE_USES_OTHER_APP', { app: body.channel === 'telegram' ? 'Telegram' : 'WhatsApp', defaultValue: said });
  }
  return typeof body?.code === 'string' ? t(`phoneAuth.errors.${body.code}`, { defaultValue: said }) : said;
}
