/**
 * lib/whatsappLogin.ts — sign up and sign in with WhatsApp, started by the person, without a code.
 *
 *   1. The site makes an attempt: a message code ("NB-7KQ2M9XA") and a number to match ("47").
 *   2. The person sends us the ready-made message. The sender is their phone number, which Meta vouches for.
 *   3. We reply with three numbers; they tap the one their screen shows. The waiting browser is then let in.
 *
 * Why this and not a 6-digit code: Meta requires its paid authentication template for codes, while messages people
 * send are free and so are the first 1,000 replies a month (checked 1 Jan 2027). Step 3 is what stops a scammer who
 * gets someone to send the scammer's own message: without it that browser would be let in at once.
 */
import crypto from 'crypto';
import pool from '../db/pool';
import logger from './logger';
import { incrementCounter, getValue } from './authSecurityStore';
import { providerNumberToE164 } from './phoneNumber';

export const ATTEMPT_TTL_SECONDS = 10 * 60;
/** Questions sent to one phone. Each costs one of the month's free replies. */
const ASKS_PER_HOUR = 3;
const ASKS_PER_DAY = 6;
const ASKS_PER_MONTH = 12;
/** Kept for numbers that have an account: strangers using up the month must not lock people out. */
const REPLIES_KEPT_FOR_ACCOUNTS = 0.3;
const TIMEOUT_MS = 8_000;
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
const LOCAL_SECRET = 'local-whatsapp-secret';

export type AttemptStatus = 'waiting' | 'asked' | 'approved' | 'used' | 'refused' | 'no_number' | 'limited' | 'expired';

const isLocal = () => process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test';

interface Settings { phoneNumberId: string; displayNumber: string; accessToken: string; appSecret: string; verifyToken: string; simulated: boolean }

/**
 * The WhatsApp settings, or null. On a developer's machine with none set, a stand-in: replies are printed in the
 * terminal and scripts/simulate-whatsapp.mjs plays the phone. Never outside development and tests.
 */
function settings(): Settings | null {
  const s = {
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() ?? '',
    displayNumber: (process.env.WHATSAPP_DISPLAY_NUMBER ?? '').replace(/\D/g, ''),
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN?.trim() ?? '',
    appSecret: process.env.WHATSAPP_APP_SECRET?.trim() ?? '',
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN?.trim() ?? '',
  };
  if (Object.values(s).every(Boolean)) return { ...s, simulated: false };
  if (isLocal() && Object.values(s).every((v) => !v)) {
    return { phoneNumberId: 'local', displayNumber: '251900000000', accessToken: '', appSecret: LOCAL_SECRET, verifyToken: LOCAL_SECRET, simulated: true };
  }
  return null;
}

export function isWhatsAppLoginConfigured(): boolean { return settings() !== null; }

// ── The month's free replies ─────────────────────────────────────────────────

const monthKey = () => `wa_replies:${new Date().toISOString().slice(0, 7)}`;

/** Stops a little before Meta's free 1,000, so the limit is ours and the page can say so. */
function monthlyLimit(): number {
  const n = Number(process.env.WHATSAPP_MONTHLY_REPLY_LIMIT);
  return Number.isInteger(n) && n > 0 ? n : 950;
}

export async function whatsAppRepliesLeft(): Promise<boolean> {
  return ((await getValue(monthKey())) ?? 0) < monthlyLimit();
}

// ── The browser's side ───────────────────────────────────────────────────────

const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex');

export interface StartedAttempt { id: string; secret: string; url: string; message: string; displayNumber: string; matchNumber: number; expiresIn: number }

export async function startAttempt(): Promise<StartedAttempt> {
  const s = settings();
  if (!s) throw new Error('WhatsApp login is not configured');
  const secret = crypto.randomBytes(32).toString('base64url');
  const code = Array.from({ length: 8 }, () => CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)]).join('');
  const matchNumber = crypto.randomInt(10, 100);
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO phone_auth_attempts (message_code, browser_hash, match_number, expires_at)
     VALUES ($1, $2, $3, NOW() + make_interval(secs => $4)) RETURNING id`,
    [code, sha256(secret), matchNumber, ATTEMPT_TTL_SECONDS],
  );
  const message = `Nodbusiness NB-${code}`;
  if (s.simulated) logger.info(`[whatsapp:local] node scripts/simulate-whatsapp.mjs send "${message}"`);
  return {
    id: rows[0].id, secret, message, matchNumber, expiresIn: ATTEMPT_TTL_SECONDS,
    displayNumber: `+${s.displayNumber}`, url: `https://wa.me/${s.displayNumber}?text=${encodeURIComponent(message)}`,
  };
}

/** Where the attempt is. An approved one is handed over once, with its number. */
export async function checkAttempt(id: string, secret: string): Promise<{ status: AttemptStatus; phone?: string }> {
  const { rows: [used] } = await pool.query<{ phone_e164: string }>(
    `UPDATE phone_auth_attempts SET status = 'used'
      WHERE id = $1 AND browser_hash = $2 AND status = 'approved' AND expires_at > NOW() RETURNING phone_e164`,
    [id, sha256(secret)],
  );
  if (used) return { status: 'approved', phone: used.phone_e164 };
  const { rows: [row] } = await pool.query<{ status: AttemptStatus; live: boolean }>(
    'SELECT status, expires_at > NOW() AS live FROM phone_auth_attempts WHERE id = $1 AND browser_hash = $2', [id, sha256(secret)],
  );
  if (!row || row.status === 'used' || (!row.live && ['waiting', 'asked', 'approved'].includes(row.status))) return { status: 'expired' };
  // Tapped between the two queries: the next question collects it.
  return { status: row.status === 'approved' ? 'asked' : row.status };
}

// ── Meta's side ──────────────────────────────────────────────────────────────

const sameText = (a: string, b: string) => crypto.timingSafeEqual(Buffer.from(sha256(a), 'hex'), Buffer.from(sha256(b), 'hex'));

/** Meta's one-time check of the webhook address: the text to echo, or null. */
export function webhookChallenge(query: Record<string, unknown>): string | null {
  const s = settings();
  const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = query;
  if (!s || mode !== 'subscribe' || typeof token !== 'string' || typeof challenge !== 'string' || !/^[\w-]{1,200}$/.test(challenge)) return null;
  return sameText(token, s.verifyToken) ? challenge : null;
}

/** X-Hub-Signature-256 is an HMAC of the exact bytes received. */
export function isFromMeta(rawBody: unknown, signature: string | undefined): boolean {
  const s = settings();
  if (!s || !Buffer.isBuffer(rawBody) || !signature) return false;
  return sameText(signature, `sha256=${crypto.createHmac('sha256', s.appSecret).update(rawBody).digest('hex')}`);
}

/** Three different numbers, the right one among them, in random order. */
function choices(right: number): number[] {
  const all = new Set([right]);
  while (all.size < 3) all.add(crypto.randomInt(10, 100));
  const list = [...all];
  for (let i = list.length - 1; i > 0; i -= 1) { const j = crypto.randomInt(i + 1); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}

async function askNumber(s: Settings, phone: string, attemptId: string, right: number): Promise<void> {
  const numbers = choices(right);
  const body = 'Nodbusiness: tap the number shown on your own Nodbusiness screen. Whoever has that number on their screen gets into your account.\n\n'
    + 'If someone sent you here or told you which number to tap, do not tap: they are trying to take your account.\n\n'
    + 'Nodbusiness: በራስዎ ስክሪን ላይ የሚታየውን ቁጥር ይንኩ። ሌላ ሰው የትኛውን እንደሚነኩ ከነገረዎት ምንም አይንኩ።';
  if (s.simulated) {
    logger.info(`[whatsapp:local] asked ${phone} to choose ${numbers.join(' / ')}. Answer: node scripts/simulate-whatsapp.mjs tap ${attemptId} <number> ${phone}`);
    return;
  }
  const version = process.env.WHATSAPP_GRAPH_VERSION?.trim() || 'v27.0';
  const res = await fetch(`https://graph.facebook.com/${version}/${encodeURIComponent(s.phoneNumberId)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.accessToken}` },
    body: JSON.stringify({
      messaging_product: 'whatsapp', recipient_type: 'individual', to: phone, type: 'interactive',
      interactive: {
        type: 'button', body: { text: body },
        action: { buttons: numbers.map((n) => ({ type: 'reply', reply: { id: `nb:${attemptId}:${n}`, title: String(n) } })) },
      },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const error = (await res.json().catch(() => null) as { error?: { code?: number } } | null)?.error;
    throw new Error(`WhatsApp send: HTTP ${res.status}, code ${error?.code ?? 'none'}`);
  }
}

/** Counts one of the month's replies, if this number may still have one. */
async function takeReply(phone: string): Promise<boolean> {
  const { rowCount } = await pool.query('SELECT 1 FROM user_phones WHERE phone_e164 = $1', [phone]);
  const limit = rowCount ? monthlyLimit() : Math.ceil(monthlyLimit() * (1 - REPLIES_KEPT_FOR_ACCOUNTS));
  if (((await getValue(monthKey())) ?? 0) >= limit) return false;
  return (await incrementCounter(monthKey(), 32 * 86_400)) <= limit;
}

async function messageArrived(s: Settings, text: string, from: unknown): Promise<void> {
  const code = /\bNB-([A-Z0-9]{8})\b/i.exec(text)?.[1]?.toUpperCase();
  if (!code) return; // not a sign-in message: never answered, so it costs nothing
  const phone = providerNumberToE164(from);
  if (!phone) {
    // People with a WhatsApp username can hide their number from businesses; then there is no number to verify.
    await pool.query("UPDATE phone_auth_attempts SET status = 'no_number' WHERE message_code = $1 AND status = 'waiting' AND expires_at > NOW()", [code]);
    return;
  }
  // Claimed in one statement, so Meta's retries and a second sender change nothing.
  const { rows: [attempt] } = await pool.query<{ id: string; match_number: number }>(
    `UPDATE phone_auth_attempts SET status = 'asked', phone_e164 = $2
      WHERE message_code = $1 AND status = 'waiting' AND expires_at > NOW() RETURNING id, match_number`, [code, phone],
  );
  if (!attempt) return;
  const who = sha256(phone);
  const overLimit = (await incrementCounter(`wa_ask_hour:${who}`, 3600)) > ASKS_PER_HOUR
    || (await incrementCounter(`wa_ask_day:${who}`, 86_400)) > ASKS_PER_DAY
    || (await incrementCounter(`wa_ask_month:${who}`, 30 * 86_400)) > ASKS_PER_MONTH
    || !(await takeReply(phone));
  if (overLimit) {
    await pool.query("UPDATE phone_auth_attempts SET status = 'limited' WHERE id = $1", [attempt.id]);
    logger.warn('WhatsApp sign-in: reply limit reached, no reply sent');
    return;
  }
  try {
    await askNumber(s, phone, attempt.id, attempt.match_number);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'WhatsApp sign-in: question not sent');
    // Back to waiting: sending the message again tries again.
    await pool.query("UPDATE phone_auth_attempts SET status = 'waiting', phone_e164 = NULL WHERE id = $1 AND status = 'asked'", [attempt.id]);
  }
}

async function buttonTapped(buttonId: string, from: unknown): Promise<void> {
  const m = /^nb:([0-9a-f-]{36}):(\d{2})$/.exec(buttonId);
  const phone = providerNumberToE164(from);
  if (!m || !phone) return;
  // One tap decides: a wrong number ends the attempt. Only the phone that was asked can answer.
  await pool.query(
    `UPDATE phone_auth_attempts SET status = CASE WHEN match_number = $2 THEN 'approved' ELSE 'refused' END
      WHERE id = $1 AND phone_e164 = $3 AND status = 'asked' AND expires_at > NOW()`, [m[1], Number(m[2]), phone],
  );
}

type Loose = Record<string, unknown>;
const list = (v: unknown): Loose[] => (Array.isArray(v) ? v.filter((x): x is Loose => Boolean(x) && typeof x === 'object') : []);
const object = (v: unknown): Loose => (v && typeof v === 'object' ? v as Loose : {});

/** Handles one delivery from Meta (signature already checked). Everything but sign-in messages is ignored. */
export async function handleWebhook(payload: unknown): Promise<void> {
  const s = settings();
  if (!s) return;
  for (const entry of list(object(payload).entry)) {
    for (const change of list(entry.changes)) {
      const value = object(change.value);
      if (change.field !== 'messages' || object(value.metadata).phone_number_id !== s.phoneNumberId) continue;
      for (const message of list(value.messages)) {
        const text = object(message.text).body;
        const button = object(object(message.interactive).button_reply).id;
        if (message.type === 'text' && typeof text === 'string') await messageArrived(s, text, message.from);
        else if (message.type === 'interactive' && typeof button === 'string') await buttonTapped(button, message.from);
      }
    }
  }
}
