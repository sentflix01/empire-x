/**
 * routes/mfa.ts — managing two-factor sign-in (audit F-017). Mounted at
 * /api/auth/mfa; the sign-in step itself (POST /verify) lives in routes/auth.ts.
 *
 *   GET  /status          whether it is on, recovery codes left, whether a password exists
 *   POST /setup           { password? } → { secret, otpauth_url } (not yet on)
 *   POST /enable          { code } → { recovery_codes } shown once
 *   POST /disable         { code, password? }
 *   POST /recovery-codes  { code } → { recovery_codes } (replaces the old ones)
 *   POST /email-code      → emails a 6-digit code to an account with no password
 *
 * People with a password confirm it for setup and disable. Accounts with no
 * password (Google sign-in) confirm with a code emailed to them instead, so a
 * stolen session alone cannot turn two-factor sign-in on or off (QA pass 3,
 * T-24; owner, 27 Dec 2026). Wrong codes on /disable and /recovery-codes are
 * counted before the check, 5 per 15 minutes. Admins cannot turn it off while
 * it is required for admins (ADMIN_MFA_REQUIRED).
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { clearValue, getValue, incrementCounter, setValue } from '../lib/authSecurityStore';
import { sendOtpEmail } from '../utils/mailer';
import pool from '../db/pool';
import { getCurrentDatabaseEnvironment } from '../db/pool';
import { requireAuth, invalidateUserCache } from '../middleware/auth';
import { isEnabled } from '../lib/featureFlags';
import { checkSecondFactor, disable, enable, getMfa, replaceRecoveryCodes, startSetup, unusedRecoveryCodes } from '../lib/mfa';
import { adminMfaRequired } from '../lib/adminMfa';
import { otpauthUri } from '../lib/totp';
import * as apiError from '../lib/apiError';
import logger from '../lib/logger';

const router = Router();

async function passwordHash(userId: string): Promise<string | null> {
  const { rows } = await pool.query<{ password_hash: string | null }>('SELECT password_hash FROM users WHERE id = $1', [userId]);
  return rows[0]?.password_hash ?? null;
}

const EMAIL_CODE_TTL_SECONDS = 10 * 60;
const EMAIL_CODES_PER_HOUR = 5;
const EMAIL_CODE_TRIES = 5;
const MANAGE_FAILURES_MAX = 5;
const MANAGE_FAILURES_WINDOW_SECONDS = 15 * 60;

/** The emailed code is kept only as a salted hash, as the key of a short-lived row. */
const emailCodeKey = (userId: string, code: string) =>
  `mfa_email_code:${userId}:${crypto.createHash('sha256').update(code + (process.env.OTP_SALT ?? '')).digest('hex')}`;

/**
 * People with a password must confirm it. Accounts with no password (Google sign-in) confirm with the code from
 * POST /email-code: each try is counted first (5 per code), and a right code works once. With `keep`, a right code
 * is not used up yet: the caller calls useEmailCode once the whole action has succeeded.
 */
async function identityConfirmed(userId: string, body: { password?: unknown; email_code?: unknown }, keep = false): Promise<boolean> {
  const hash = await passwordHash(userId);
  if (hash) return typeof body.password === 'string' && body.password.length <= 128 && bcrypt.compare(body.password, hash);
  const code = typeof body.email_code === 'string' ? body.email_code.trim() : '';
  if (!/^\d{6}$/.test(code)) return false;
  const tries = await incrementCounter(`mfa_email_tries:${userId}`, EMAIL_CODE_TTL_SECONDS);
  if (tries > EMAIL_CODE_TRIES) return false;
  const key = emailCodeKey(userId, code);
  if ((await getValue(key)) === null) return false;
  if (!keep) await useEmailCode(userId, code);
  return true;
}

/** Uses up an emailed code (no-op for a password account, which sends none). */
async function useEmailCode(userId: string, code: unknown): Promise<void> {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code.trim())) return;
  await clearValue(emailCodeKey(userId, code.trim()));
  await clearValue(`mfa_email_tries:${userId}`);
}

/** The refusal for a wrong password or emailed code, which says which one is asked for. */
function identityRefused(res: Response, hasPassword: boolean): void {
  if (hasPassword) { res.status(401).json({ error: 'Password is not correct.', code: 'PASSWORD_INVALID' }); return; }
  res.status(401).json({ error: 'That email code is wrong or has expired. Ask for a new one.', code: 'EMAIL_CODE_INVALID' });
}

/** Counts a try on /disable or /recovery-codes before the code is checked; false once over the limit. */
async function manageTryAllowed(userId: string, res: Response): Promise<boolean> {
  const tries = await incrementCounter(`mfa_manage_tries:${userId}`, MANAGE_FAILURES_WINDOW_SECONDS);
  if (tries <= MANAGE_FAILURES_MAX) return true;
  res.status(429).json({ error: 'Too many tries. Try again in 15 minutes.', code: 'MFA_LOCKED' });
  return false;
}

function realOnly(req: Request, res: Response): boolean {
  if (getCurrentDatabaseEnvironment() === 'real' && !req.user?.is_demo) return true;
  res.status(403).json({ error: 'Two-factor sign-in is not available in Demo.', code: 'MFA_NOT_IN_DEMO' });
  return false;
}

router.get('/status', requireAuth, async (req: Request, res: Response) => {
  try {
    const row = await getMfa(req.user!.id);
    res.json({
      enabled: Boolean(row?.enabled_at),
      pending: Boolean(row && !row.enabled_at),
      recovery_codes_left: row?.enabled_at ? unusedRecoveryCodes(row) : 0,
      setup_allowed: await isEnabled('two_factor_auth', req.user!.id),
      required: req.user!.role === 'admin' && adminMfaRequired(),
      // Setup and turning off ask for the password only when there is one.
      has_password: Boolean(await passwordHash(req.user!.id)),
    });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'MFA status error');
    apiError.serverError(res, 'Could not load two-factor settings');
  }
});

router.post('/setup', requireAuth, async (req: Request, res: Response) => {
  if (!realOnly(req, res)) return;
  try {
    if (!(await isEnabled('two_factor_auth', req.user!.id))) {
      res.status(403).json({ error: 'Two-factor sign-in is not available yet.', code: 'MFA_NOT_AVAILABLE' });
      return;
    }
    const existing = await getMfa(req.user!.id);
    if (existing?.enabled_at) { res.status(409).json({ error: 'Two-factor sign-in is already on.', code: 'MFA_ALREADY_ON' }); return; }
    if (!(await identityConfirmed(req.user!.id, req.body as { password?: unknown; email_code?: unknown }))) {
      identityRefused(res, Boolean(await passwordHash(req.user!.id)));
      return;
    }
    const secret = await startSetup(req.user!.id);
    res.json({ secret, otpauth_url: otpauthUri(secret, req.user!.email ?? req.user!.id) });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'MFA setup error');
    apiError.serverError(res, 'Could not start two-factor setup');
  }
});

router.post('/enable', requireAuth, async (req: Request, res: Response) => {
  if (!realOnly(req, res)) return;
  const code = (req.body as { code?: unknown }).code;
  if (typeof code !== 'string' || !code.trim()) { apiError.validationError(res, 'Enter the 6-digit code from your app'); return; }
  try {
    const row = await getMfa(req.user!.id);
    if (!row) { res.status(409).json({ error: 'Start setup first.', code: 'MFA_NOT_STARTED' }); return; }
    if (row.enabled_at) { res.status(409).json({ error: 'Two-factor sign-in is already on.', code: 'MFA_ALREADY_ON' }); return; }
    const matched = await checkSecondFactor(req.user!.id, code, { allowRecovery: false, requireEnabled: false });
    if (!matched) { res.status(400).json({ error: 'That code is not correct. Check the time on your phone and try again.', code: 'MFA_CODE_INVALID' }); return; }
    const recoveryCodes = await enable(req.user!.id);
    await invalidateUserCache(req.user!.id);
    logger.info({ userId: req.user!.id }, 'Two-factor sign-in turned on');
    res.json({ enabled: true, recovery_codes: recoveryCodes });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'MFA enable error');
    apiError.serverError(res, 'Could not turn on two-factor sign-in');
  }
});

router.post('/disable', requireAuth, async (req: Request, res: Response) => {
  if (!realOnly(req, res)) return;
  const { code } = req.body as { code?: unknown };
  if (typeof code !== 'string' || !code.trim()) { apiError.validationError(res, 'Enter a code from your app or a recovery code'); return; }
  try {
    if (req.user!.role === 'admin' && adminMfaRequired()) {
      res.status(403).json({ error: 'Admins must keep two-factor sign-in on.', code: 'MFA_REQUIRED_FOR_ADMINS' });
      return;
    }
    const row = await getMfa(req.user!.id);
    if (!row?.enabled_at) { res.status(409).json({ error: 'Two-factor sign-in is not on.', code: 'MFA_NOT_ON' }); return; }
    if (!(await manageTryAllowed(req.user!.id, res))) return;
    // Password or emailed code first, so a wrong one never uses up a recovery code; the emailed code is used up
    // only once the authenticator or recovery code is right too.
    const body = req.body as { password?: unknown; email_code?: unknown };
    if (!(await identityConfirmed(req.user!.id, body, true))) {
      identityRefused(res, Boolean(await passwordHash(req.user!.id)));
      return;
    }
    if (!(await checkSecondFactor(req.user!.id, code, { allowRecovery: true, requireEnabled: true }))) {
      res.status(400).json({ error: 'That code is not correct.', code: 'MFA_CODE_INVALID' });
      return;
    }
    await useEmailCode(req.user!.id, body.email_code);
    await clearValue(`mfa_manage_tries:${req.user!.id}`);
    await disable(req.user!.id);
    await invalidateUserCache(req.user!.id);
    logger.info({ userId: req.user!.id }, 'Two-factor sign-in turned off');
    res.json({ enabled: false });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'MFA disable error');
    apiError.serverError(res, 'Could not turn off two-factor sign-in');
  }
});

router.post('/email-code', requireAuth, async (req: Request, res: Response) => {
  if (!realOnly(req, res)) return;
  try {
    if (await passwordHash(req.user!.id)) {
      res.status(409).json({ error: 'Confirm with your password instead.', code: 'PASSWORD_EXISTS' });
      return;
    }
    const sent = await incrementCounter(`mfa_email_issued:${req.user!.id}`, 60 * 60);
    if (sent > EMAIL_CODES_PER_HOUR) {
      res.status(429).json({ error: 'Too many codes asked for. Try again in an hour.', code: 'EMAIL_CODE_LIMIT' });
      return;
    }
    const { rows: [u] } = await pool.query<{ email: string }>('SELECT email FROM users WHERE id = $1', [req.user!.id]);
    if (!u?.email) {
      res.status(409).json({ error: 'Add an email to your account first.', code: 'EMAIL_REQUIRED' });
      return;
    }
    // A new code replaces any earlier one.
    await pool.query('DELETE FROM auth_security_state WHERE key LIKE $1', [`mfa_email_code:${req.user!.id}:%`]);
    await clearValue(`mfa_email_tries:${req.user!.id}`);
    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    await setValue(emailCodeKey(req.user!.id, code), 1, EMAIL_CODE_TTL_SECONDS);
    await sendOtpEmail(u.email, code);
    res.json({ sent: true, expires_in: EMAIL_CODE_TTL_SECONDS });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'MFA email code error');
    apiError.serverError(res, 'Could not send the code');
  }
});

router.post('/recovery-codes', requireAuth, async (req: Request, res: Response) => {
  if (!realOnly(req, res)) return;
  const code = (req.body as { code?: unknown }).code;
  if (typeof code !== 'string' || !code.trim()) { apiError.validationError(res, 'Enter the 6-digit code from your app'); return; }
  try {
    if (!(await manageTryAllowed(req.user!.id, res))) return;
    if (!(await checkSecondFactor(req.user!.id, code, { allowRecovery: false, requireEnabled: true }))) {
      res.status(400).json({ error: 'That code is not correct.', code: 'MFA_CODE_INVALID' });
      return;
    }
    await clearValue(`mfa_manage_tries:${req.user!.id}`);
    res.json({ recovery_codes: await replaceRecoveryCodes(req.user!.id) });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'MFA recovery codes error');
    apiError.serverError(res, 'Could not create new recovery codes');
  }
});

module.exports = router;
