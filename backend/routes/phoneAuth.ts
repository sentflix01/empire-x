/**
 * routes/phoneAuth.ts — sign up and sign in with a phone number, free of message costs
 * (DECISIONS 2027-01-01 "Phone sign-up with Telegram and WhatsApp"). Mounted at /api/auth/phone.
 *
 *   Telegram: POST /telegram/start → Telegram → POST /telegram/callback
 *   WhatsApp: POST /whatsapp/start → the person sends a message and taps a number → POST /whatsapp/status
 *   New number: both answer `signup_required`; POST /complete asks for the date of birth and Terms, as for Google.
 *
 * A number opens an account only through the app that made it. Telegram keeps a number after its SIM is given to
 * someone else, so "same number" alone must not let a Telegram user into a WhatsApp person's account or the reverse.
 *
 * Refusals here are 400, not 401: the web client answers a 401 by refreshing a session, and there is none yet.
 *
 * Both flags (phone_signup_telegram, phone_signup_whatsapp) are off by default; off also stops sign-in that way.
 */
import crypto from 'crypto';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import type { CookieOptions, Request, Response } from 'express';
import pool, { getCurrentDatabaseEnvironment } from '../db/pool';
import { requireAuth, invalidateUserCache } from '../middleware/auth';
import { ageRefusalKey, blocksSignIn, checkAgeAndTerms, refreshCookieSameSite, respondWithMfaChallenge, signToken } from './auth';
import { issueAppealToken } from '../lib/appeals';
import { clearValue, getValue, incrementCounter, setValue } from '../lib/authSecurityStore';
import { cookieValue } from '../lib/cookies';
import { isEnabled } from '../lib/featureFlags';
import { TERMS_VERSION } from '../lib/legalVersions';
import { finishTelegramLogin, isTelegramLoginConfigured, startTelegramLogin, TelegramLoginError } from '../lib/telegramLogin';
import { ATTEMPT_TTL_SECONDS, checkAttempt, isWhatsAppLoginConfigured, startAttempt, whatsAppRepliesLeft } from '../lib/whatsappLogin';
import { sendOtpEmail } from '../utils/mailer';
import * as apiError from '../lib/apiError';
import logger from '../lib/logger';

const router = Router();

type Channel = 'telegram' | 'whatsapp';
interface VerifiedPhone { via: Channel; phone: string; sub: string | null; name: string | null }

const TELEGRAM_COOKIE = 'telegram_login';
const WHATSAPP_COOKIE = 'whatsapp_login';
const TELEGRAM_TTL_SECONDS = 10 * 60;
const SIGNUP_AUDIENCE = 'nodbusiness-phone-signup';
const CHANNEL_NAME: Record<Channel, string> = { telegram: 'Telegram', whatsapp: 'WhatsApp' };

function cookieOptions(seconds?: number): CookieOptions {
  return {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: refreshCookieSameSite(), path: '/api/auth/phone',
    ...(seconds ? { maxAge: seconds * 1000 } : {}),
  };
}

async function available(channel: Channel): Promise<boolean> {
  if (getCurrentDatabaseEnvironment() !== 'real') return false;
  if (!(channel === 'telegram' ? isTelegramLoginConfigured() : isWhatsAppLoginConfigured())) return false;
  return isEnabled(`phone_signup_${channel}`);
}

function notAvailable(res: Response, channel: Channel): void {
  res.status(503).json({ error: `Sign-in with ${CHANNEL_NAME[channel]} is not available right now. Use email or Google.`, code: 'PHONE_SIGN_IN_OFF' });
}

/** The same ending for both channels: a session, a second step, a refusal, or "finish signing up". */
async function signInOrSignUp(who: VerifiedPhone, res: Response): Promise<void> {
  const { rows } = await pool.query<{
    id: string; role: string; is_banned: boolean; ban_reason: string | null; onboarding_mode: 'demo' | 'real' | null;
    phone_e164: string; verified_via: Channel; telegram_sub: string | null;
  }>(
    `SELECT u.id, u.role, u.is_banned, u.ban_reason, u.onboarding_mode, p.phone_e164, p.verified_via, p.telegram_sub
       FROM user_phones p JOIN users u ON u.id = p.user_id WHERE p.phone_e164 = $1 OR p.telegram_sub = $2`, [who.phone, who.sub],
  );
  const user = rows.find((r) => (who.via === 'telegram' ? r.telegram_sub === who.sub : r.verified_via === 'whatsapp'));

  if (!user) {
    const other = rows[0];
    if (other) {
      res.status(409).json(other.verified_via === who.via
        ? { error: 'This number already has an account from another Telegram user. Sign up with email or Google.', code: 'PHONE_IN_USE' }
        : { error: `This number already has an account. Continue with ${CHANNEL_NAME[other.verified_via]} to sign in.`, code: 'PHONE_USES_OTHER_APP', channel: other.verified_via });
      return;
    }
    if (process.env.ADMIN_ONLY_MODE === 'true') { res.status(404).json({ error: 'Not found' }); return; }
    const signupToken = jwt.sign(
      { type: 'phone_signup', via: who.via, phone: who.phone, telegram_sub: who.sub, name: who.name },
      process.env.JWT_SECRET as string, { expiresIn: '15m', audience: SIGNUP_AUDIENCE, jwtid: uuidv4() },
    );
    res.json({ signup_required: true, signup_token: signupToken, phone: who.phone, terms_version: TERMS_VERSION });
    return;
  }

  if (process.env.ADMIN_ONLY_MODE === 'true' && user.role !== 'admin') { res.status(404).json({ error: 'Not found' }); return; }
  if (blocksSignIn(user)) {
    // Appeals are normally opened with an emailed code; someone without an email has just proved who they are here.
    res.status(403).json({ error: 'Account suspended. Contact support.', code: 'ACCOUNT_SUSPENDED', ...issueAppealToken(user.id) });
    return;
  }
  await pool.query('UPDATE user_phones SET last_used_at = NOW() WHERE user_id = $1', [user.id]);
  if (user.phone_e164 !== who.phone) {
    // They changed their number in Telegram: follow it, which also frees the old number for its next owner.
    await pool.query(
      `UPDATE user_phones SET phone_e164 = $2, verified_at = NOW() WHERE user_id = $1
        AND NOT EXISTS (SELECT 1 FROM user_phones WHERE phone_e164 = $2)`, [user.id, who.phone],
    ).catch((err: Error) => logger.warn({ err: err.message, userId: user.id }, 'phone sign-in: changed number not stored'));
  }
  if (await respondWithMfaChallenge(user.id, res)) return;
  res.json({ access_token: signToken(user.id, res), onboarding_mode: user.onboarding_mode ?? null, is_demo: false });
}

/** What the sign-up and sign-in pages may offer. */
router.get('/options', async (_req: Request, res: Response) => {
  res.set('Cache-Control', 'no-store');
  try {
    const [telegram, whatsapp] = await Promise.all([available('telegram'), available('whatsapp')]);
    res.json({ telegram, whatsapp: whatsapp && await whatsAppRepliesLeft() });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'phone sign-in options failed');
    res.json({ telegram: false, whatsapp: false });
  }
});

// ── Telegram ─────────────────────────────────────────────────────────────────

router.post('/telegram/start', async (_req: Request, res: Response) => {
  if (!(await available('telegram'))) { notAvailable(res, 'telegram'); return; }
  const { url, state, verifier } = startTelegramLogin();
  // Kept in this browser only, so a sign-in someone else started cannot be finished here.
  const cookie = jwt.sign({ type: 'telegram_login', state, verifier }, process.env.JWT_SECRET as string, { expiresIn: TELEGRAM_TTL_SECONDS });
  res.cookie(TELEGRAM_COOKIE, cookie, cookieOptions(TELEGRAM_TTL_SECONDS));
  res.json({ url });
});

router.post('/telegram/callback', async (req: Request, res: Response) => {
  const { code, state } = (req.body ?? {}) as { code?: unknown; state?: unknown };
  const cookie = cookieValue(req.get('cookie'), TELEGRAM_COOKIE);
  res.clearCookie(TELEGRAM_COOKIE, cookieOptions());
  if (!(await available('telegram'))) { notAvailable(res, 'telegram'); return; }
  let started: jwt.JwtPayload | null = null;
  try { started = jwt.verify(cookie ?? '', process.env.JWT_SECRET as string) as jwt.JwtPayload; } catch { /* missing or expired */ }
  if (started?.type !== 'telegram_login' || typeof code !== 'string' || !code || code.length > 2000 || typeof state !== 'string' || state !== started.state) {
    res.status(400).json({ error: 'This Telegram sign-in has expired. Try again.', code: 'TELEGRAM_LOGIN_EXPIRED' });
    return;
  }
  try {
    const identity = await finishTelegramLogin(code, String(started.verifier));
    await signInOrSignUp({ via: 'telegram', ...identity }, res);
  } catch (err) {
    if (!(err instanceof TelegramLoginError)) {
      logger.error({ err: (err as Error).message }, 'Telegram sign-in failed');
      apiError.serverError(res, 'Telegram sign-in is temporarily unavailable. Please try again.');
      return;
    }
    logger.warn({ err: err.message }, 'Telegram sign-in refused');
    if (err.reason === 'no_phone') {
      res.status(422).json({ error: 'Telegram did not share your phone number. Try again and allow it, or use email or Google.', code: 'PHONE_NOT_SHARED' });
    } else if (err.reason === 'unavailable') {
      res.status(503).json({ error: 'Telegram sign-in is temporarily unavailable. Please try again.', code: 'TELEGRAM_UNAVAILABLE' });
    } else {
      res.status(400).json({ error: 'Telegram sign-in could not be verified. Please try again.', code: 'TELEGRAM_NOT_VERIFIED' });
    }
  }
});

// ── WhatsApp ─────────────────────────────────────────────────────────────────

router.post('/whatsapp/start', async (_req: Request, res: Response) => {
  try {
    if (!(await available('whatsapp')) || !(await whatsAppRepliesLeft())) { notAvailable(res, 'whatsapp'); return; }
    const a = await startAttempt();
    res.cookie(WHATSAPP_COOKIE, `${a.id}.${a.secret}`, cookieOptions(ATTEMPT_TTL_SECONDS));
    res.status(201).json({ url: a.url, message: a.message, whatsapp_number: a.displayNumber, match_number: a.matchNumber, expires_in: a.expiresIn });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'WhatsApp sign-in start failed');
    apiError.serverError(res, 'WhatsApp sign-in is temporarily unavailable. Please try again.');
  }
});

/** Asked every few seconds by the browser that started it. Ends with the same answers as the Telegram callback. */
router.post('/whatsapp/status', async (req: Request, res: Response) => {
  const m = /^([0-9a-f-]{36})\.([\w-]{43})$/.exec(cookieValue(req.get('cookie'), WHATSAPP_COOKIE) ?? '');
  if (!m) { res.json({ status: 'expired' }); return; }
  try {
    if (!(await available('whatsapp'))) { notAvailable(res, 'whatsapp'); return; }
    const attempt = await checkAttempt(m[1], m[2]);
    if (attempt.status !== 'waiting' && attempt.status !== 'asked') res.clearCookie(WHATSAPP_COOKIE, cookieOptions());
    if (attempt.status === 'approved' && attempt.phone) {
      await signInOrSignUp({ via: 'whatsapp', phone: attempt.phone, sub: null, name: null }, res);
      return;
    }
    res.json({ status: attempt.status });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'WhatsApp sign-in status failed');
    apiError.serverError(res, 'WhatsApp sign-in is temporarily unavailable. Please try again.');
  }
});

// ── A new number: date of birth and Terms, then the account ──────────────────

router.post('/complete', async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as { signup_token?: unknown; date_of_birth?: unknown; accepted_terms_version?: unknown };
  if (getCurrentDatabaseEnvironment() !== 'real' || process.env.ADMIN_ONLY_MODE === 'true') { res.status(404).json({ error: 'Not found' }); return; }
  let claims: jwt.JwtPayload | null = null;
  try { claims = jwt.verify(String(body.signup_token ?? ''), process.env.JWT_SECRET as string, { audience: SIGNUP_AUDIENCE }) as jwt.JwtPayload; } catch { /* below */ }
  if (claims?.type !== 'phone_signup') {
    res.status(400).json({ error: 'This sign-up step has expired. Start again.', code: 'SIGNUP_TOKEN_EXPIRED' });
    return;
  }
  const { via, phone, telegram_sub: sub, name } = claims as unknown as { via: Channel; phone: string; telegram_sub: string | null; name: string | null };
  try {
    if (!(await available(via))) { notAvailable(res, via); return; }
    const accepted = await checkAgeAndTerms(body, res, ageRefusalKey('phone', phone));
    if (!accepted) return;
    // One statement: both rows or neither. A second click or a race hits the unique number.
    const { rows } = await pool.query<{ user_id: string }>(
      `WITH account AS (
         INSERT INTO users (email, full_name, provider, is_verified, is_demo, birth_year, age_confirmed_at, terms_version_accepted, terms_accepted_at)
         VALUES (NULL, $1, 'phone', TRUE, FALSE, $2, NOW(), $3, NOW()) RETURNING id)
       INSERT INTO user_phones (user_id, phone_e164, verified_via, telegram_sub) SELECT id, $4, $5, $6 FROM account RETURNING user_id`,
      [name, accepted.birthYear, TERMS_VERSION, phone, via, sub],
    );
    res.status(201).json({ access_token: signToken(rows[0].user_id, res), onboarding_mode: null, is_demo: false });
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      res.status(409).json({ error: 'An account for this number already exists. Start again to sign in.', code: 'ACCOUNT_EXISTS' });
      return;
    }
    logger.error({ err: (err as Error).message }, 'Phone sign-up completion failed');
    apiError.serverError(res, 'Sign-up is temporarily unavailable. Please try again.');
  }
});

// ── Add an email to an account made with a phone ─────────────────────────────
// It becomes a second way in (emailed code, password reset) if the phone or the app is lost.

const EMAIL_CODE_TTL_SECONDS = 10 * 60;
const EMAIL_CODES_PER_HOUR = 5;
const EMAIL_TRIES = 5;
/** Adding an email adds a way in, so a stolen or unlocked session is not enough: the phone was proved this recently. */
const PHONE_PROOF_MINUTES = 30;
const emailCodeKey = (userId: string, email: string, code: string) =>
  `add_email_code:${userId}:${crypto.createHash('sha256').update(`${email}:${code}:${process.env.OTP_SALT ?? ''}`).digest('hex')}`;

function readEmail(req: Request, res: Response): string | null {
  const email = String((req.body as { email?: unknown })?.email ?? '').trim().toLowerCase();
  if (email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return email;
  apiError.validationError(res, 'Enter a valid email address.');
  return null;
}

const emailTaken = (res: Response) => res.status(409).json({ error: 'This email already has an account.', code: 'EMAIL_TAKEN' });

router.post('/add-email', requireAuth, async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const email = readEmail(req, res);
  if (!email) return;
  try {
    const { rows: [state] } = await pool.query<{ has_email: boolean; taken: boolean; recent: boolean }>(
      `SELECT EXISTS (SELECT 1 FROM users WHERE id = $1 AND email IS NOT NULL) AS has_email,
              EXISTS (SELECT 1 FROM users WHERE email = $2) AS taken,
              EXISTS (SELECT 1 FROM user_phones WHERE user_id = $1 AND last_used_at > NOW() - make_interval(mins => $3)) AS recent`,
      [userId, email, PHONE_PROOF_MINUTES]);
    if (state.has_email) { res.status(409).json({ error: 'This account already has an email.', code: 'EMAIL_ALREADY_SET' }); return; }
    if (!state.recent) {
      res.status(403).json({ error: 'To keep your account safe, sign out, sign in again with your phone, then add the email.', code: 'SIGN_IN_AGAIN' });
      return;
    }
    // Counted first, so this cannot be used to look up many addresses.
    if ((await incrementCounter(`add_email_issued:${userId}`, 3600)) > EMAIL_CODES_PER_HOUR) {
      res.status(429).json({ error: 'Too many codes asked for. Try again in an hour.', code: 'EMAIL_CODE_LIMIT' });
      return;
    }
    if (state.taken) { emailTaken(res); return; }
    const code = crypto.randomInt(100_000, 1_000_000).toString();
    await pool.query('DELETE FROM auth_security_state WHERE key LIKE $1', [`add_email_code:${userId}:%`]); // a new code replaces the last
    await clearValue(`add_email_tries:${userId}`);
    await setValue(emailCodeKey(userId, email, code), 1, EMAIL_CODE_TTL_SECONDS);
    await sendOtpEmail(email, code);
    res.json({ sent: true, expires_in: EMAIL_CODE_TTL_SECONDS });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Add email: code not sent');
    apiError.serverError(res, 'Could not send the code. Please try again.');
  }
});

router.post('/add-email/verify', requireAuth, async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const email = readEmail(req, res);
  if (!email) return;
  const code = String((req.body as { code?: unknown })?.code ?? '').trim();
  try {
    const tries = await incrementCounter(`add_email_tries:${userId}`, EMAIL_CODE_TTL_SECONDS);
    const key = emailCodeKey(userId, email, code);
    if (tries > EMAIL_TRIES || !/^\d{6}$/.test(code) || (await getValue(key)) === null) {
      res.status(400).json({ error: 'That code is wrong or has expired. Request a new one.', code: 'INVALID_EMAIL_CODE' });
      return;
    }
    await clearValue(key);
    const { rowCount } = await pool.query('UPDATE users SET email = $2, updated_at = NOW() WHERE id = $1 AND email IS NULL', [userId, email]);
    if (!rowCount) { res.status(409).json({ error: 'This account already has an email.', code: 'EMAIL_ALREADY_SET' }); return; }
    await invalidateUserCache(userId);
    await pool.query(
      `INSERT INTO notifications (user_id, type, title, body, link) VALUES ($1, 'system', 'Email added to your account', $2, '/account')`,
      [userId, `${email} can now be used to sign in. If you did not add it, contact support now.`],
    ).catch((err: Error) => logger.warn({ err: err.message }, 'Add email: notification not stored'));
    res.json({ email });
  } catch (err) {
    if ((err as { code?: string }).code === '23505') { emailTaken(res); return; }
    logger.error({ err: (err as Error).message }, 'Add email failed');
    apiError.serverError(res, 'Could not add the email. Please try again.');
  }
});

module.exports = router;
