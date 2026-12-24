/**
 * routes/auth.ts — Authentication endpoints
 *
 * Security improvements in this file:
 *
 *   OTP hashing (Task 6):
 *     OTP codes are now stored as SHA-256(otp + OTP_SALT) in the DB instead
 *     of plaintext. Anyone with read access to the database cannot extract
 *     active OTP codes and impersonate users. The plaintext OTP is still sent
 *     to the user via email — only the stored copy is hashed.
 *     Add OTP_SALT=<random-32-char-string> to your .env.
 *
 *   Token architecture:
 *     - Access token:  15 min, returned in response body (stored in memory by client)
 *     - Refresh token: 7 days, HttpOnly Secure cookie (XSS-immune, path=/api/auth)
 *     - Revocation:    JTI stored in Redis with matching TTL
 *     - Logout-all:    revoke_before:{userId} timestamp in Redis
 */
import crypto from 'crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { OAuth2Client } from 'google-auth-library';
import type { Request, Response } from 'express';
import pool from '../db/pool';
import { getCurrentDatabaseEnvironment, runWithDatabaseEnvironment } from '../db/pool';
import {
  clearDemoSessionCookie, clearDemoTrack1Cookie, setDemoSessionCookie, setDemoTrack1Cookie,
  signDemoAccessToken, signDemoSessionCookie, verifyDemoTrack1Cookie, isDemoSessionSecretValid,
} from '../middleware/demoEnvironment';
import { sendCustomEmail, sendOtpEmail, sendPasswordResetEmail } from '../utils/mailer';
import { requireAuth, invalidateUserCache, UNDER_AGE_BAN_REASON } from '../middleware/auth';
import { evictSocketUser, forceDisconnectUser } from '../socket';
import { anonymizeAccount, deletionBlocker, exportAccountData } from '../lib/accountData';
import { deleteStoredFiles } from '../lib/storedFiles';
import { tokenKey } from '../lib/tokenKeys';
import { deleteVerificationFolder } from '../lib/verificationRetention';
import { auditLog } from '../lib/auditLogger';
import { clearValue, getValue, incrementCounter, isTokenRevoked, revokeAllSessions, revokeSessionFamily, revokeTokenId, setValue, takeValue, useTokenIdOnce } from '../lib/authSecurityStore';
import * as apiError from '../lib/apiError';
import logger from '../lib/logger';
import { newPasswordProblem } from '../lib/passwordPolicy';
import { checkSecondFactor, isMfaEnabled } from '../lib/mfa';
import { signStepUpToken, STEP_UP_TTL_SECONDS, type StepUpMethod } from '../lib/stepUp';
import {
  AGE_MESSAGES, ageRefusalHoldSeconds, UNDER_AGE_MESSAGE, checkDateOfBirth, checkTermsAcceptance,
} from '../lib/ageRequirement';
import { TERMS_VERSION } from '../lib/legalVersions';

const router = Router();

// Legacy account-mode requests can no longer provision or authenticate a
// separate Demo identity. An authenticated Demo workspace already has verified
// server-side session state and continues through its selected database.
router.use((req, res, next) => {
  const requested = req.get('X-Account-Mode') ?? (req.body as { account_mode?: string } | undefined)?.account_mode;
  if (req.demoSession) { next(); return; }
  if (requested === 'demo') {
    res.status(409).json({ error: 'Demo is a workspace for your Real account. Sign in or create a Real account, then switch to Demo.', code: 'WORKSPACE_SWITCH_REQUIRED' });
    return;
  }
  next();
});

async function establishDemoAccountSession(userId: string, res: Response, isAnonymous = false): Promise<{ sessionId: string; expiresAt: Date }> {
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Serialize logins for one Demo identity, then retire its previous session
    // so a lost cookie or a new browser can always establish a fresh session.
    await client.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [userId]);
    await client.query(
      "UPDATE demo_sessions SET status='ended', ended_at=NOW() WHERE user_id=$1 AND status='active'",
      [userId],
    );
    const { rows } = await client.query<{ id: string }>(
      "INSERT INTO demo_sessions (user_id, expires_at, is_anonymous) VALUES ($1, $2, $3) RETURNING id",
      [userId, expiresAt, isAnonymous],
    );
    await client.query('COMMIT');
    const sessionId = rows[0].id;
    setDemoSessionCookie(res, signDemoSessionCookie(sessionId, userId, expiresAt), expiresAt);
    return { sessionId, expiresAt };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

// Read at request time so a restart picks up env changes without recompiling.
// Do NOT cache at module level — the env var may not be set during test imports.
function getGoogleClient(): OAuth2Client {
  return new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
}

// Pre-computed bcrypt digest of a random string — used only to burn an
// identical amount of CPU when the email does not exist (anti-enumeration).
const DUMMY_BCRYPT_HASH = '$2a$12$R/qSj/pe5cMtU.tBG99JTucrKpq7PEFJ2Bt17Y6N5PIp.2c3zllKO';

// ── OTP helpers ───────────────────────────────────────────────────────────────

/**
 * Hash an OTP with a salt before storing in the database.
 * Uses SHA-256 — fast enough for a 6-digit code where the
 * preimage space is only 900,000 values. The OTP_SALT adds
 * an application-level secret to prevent DB-only rainbow tables.
 *
 * Production refuses to start without OTP_SALT (index.ts, audit F-017);
 * development falls back to an empty salt.
 */
function hashOtp(otp: string): string {
  const salt = process.env.OTP_SALT ?? '';
  return crypto.createHash('sha256').update(otp + salt).digest('hex');
}

function generateOtp(): string {
  // CSPRNG — Math.random() is predictable and must never gate account access.
  return crypto.randomInt(100_000, 1_000_000).toString(); // unbiased, unlike randomBytes % n
}

/**
 * Returns true when the submitted OTP matches the stored hash.
 * A null/empty stored hash (already-verified or never-issued) always fails
 * without throwing — timingSafeEqual cannot compare against a NULL column.
 */
function verifyOtp(submitted: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || storedHash.length !== 64) return false;
  const submittedHash = hashOtp(submitted);
  // Constant-time compare to prevent timing attacks
  return crypto.timingSafeEqual(
    Buffer.from(submittedHash, 'hex'),
    Buffer.from(storedHash, 'hex'),
  );
}

// ── Token helpers ─────────────────────────────────────────────────────────────

function signAccessToken(userId: string, isDemo = false): string {
  return jwt.sign(
    { sub: userId, type: 'access', demo: isDemo },
    process.env.JWT_SECRET as string,
    { expiresIn: '15m', jwtid: uuidv4() },
  );
}

/**
 * One sign-in session (audit NB-079): `fam` names it and stays the same
 * through every rotation, `auth_time` is when the person signed in. A sign-in
 * starts a new session; a refresh carries the old one on.
 */
interface RefreshSession { family: string; authTime: number }

/** A session lasts at most this long after sign-in, however often it is refreshed (Proposed, DECISIONS 2026-12-20). */
export const SESSION_ABSOLUTE_LIFETIME_SECONDS = 30 * 24 * 60 * 60;
/** A refresh token used again within this window is a lost answer or a race, not theft. */
const REFRESH_REUSE_GRACE_SECONDS = 60;

function signRefreshToken(userId: string, isDemo = false, session?: RefreshSession): string {
  const now = Math.floor(Date.now() / 1000);
  const authTime = session?.authTime ?? now;
  // Never outlive the absolute lifetime.
  const maxSeconds = Math.max(60, authTime + SESSION_ABSOLUTE_LIFETIME_SECONDS - now);
  const configured = process.env.JWT_REFRESH_EXPIRES_IN ?? '7d';
  return jwt.sign(
    { sub: userId, type: 'refresh', demo: isDemo, fam: session?.family ?? uuidv4(), auth_time: authTime },
    process.env.JWT_SECRET as string,
    { expiresIn: Math.min(maxSeconds, durationSeconds(configured)), jwtid: uuidv4() },
  );
}

/** '7d', '12h', '30m', '45s' or a number of seconds. */
function durationSeconds(value: string): number {
  const m = /^(\d+)\s*([smhd]?)$/.exec(value.trim());
  if (!m) return 7 * 24 * 60 * 60;
  const n = Number(m[1]);
  return n * ({ s: 1, m: 60, h: 3600, d: 86400, '': 1 } as Record<string, number>)[m[2]];
}

function refreshCookieSameSite(): 'lax' | 'none' {
  // Local frontend/backend ports are different origins but still same-site.
  // Lax is accepted by modern browsers on localhost without Secure. Production
  // frontend/backend hosts are cross-site and require Secure + SameSite=None.
  return process.env.NODE_ENV === 'production' ? 'none' : 'lax';
}

function signToken(userId: string, res: Response, isDemo = false, session?: RefreshSession): string {
  const accessToken = signAccessToken(userId, isDemo);
  const refreshToken = signRefreshToken(userId, isDemo, session);
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie('refresh_token', refreshToken, {
    httpOnly: true,
    // Production frontend/backend hosts are cross-site; local ports are same-site.
    secure: isProd,
    sameSite: refreshCookieSameSite(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/auth',
  });
  return accessToken;
}

// ── New Google accounts: signup token (decision 2026-12-09, part 1) ──────────
const GOOGLE_SIGNUP_TOKEN_TYPE = 'google_signup';
const GOOGLE_SIGNUP_AUDIENCE = 'nodbusiness-google-signup';
const GOOGLE_SIGNUP_TOKEN_TTL = '15m';

// ── Two-factor sign-in (audit F-017) ─────────────────────────────────────────
const MFA_TOKEN_TTL = '5m';
const MFA_MAX_FAILURES = 5;
const MFA_LOCK_SECONDS = 15 * 60;

/**
 * When the person has two-factor sign-in on, answer with a short-lived,
 * single-use challenge instead of a session and return true. The session is
 * issued by POST /api/auth/mfa/verify once a code is checked.
 */
async function respondWithMfaChallenge(userId: string, res: Response): Promise<boolean> {
  if (getCurrentDatabaseEnvironment() !== 'real') return false;
  if (!(await isMfaEnabled(userId))) return false;
  const mfaToken = jwt.sign({ sub: userId, type: 'mfa' }, tokenKey('mfa'), { expiresIn: MFA_TOKEN_TTL, jwtid: uuidv4() });
  res.json({ mfa_required: true, mfa_token: mfaToken, methods: ['totp', 'recovery_code'] });
  return true;
}

/** Return true only when the refresh cookie belongs to a current real account.
 * Track 1's shared demo login must not be mistaken for a user's own session. */
async function hasRealRefreshSession(req: Request): Promise<boolean> {
  const refreshToken = (req.cookies as Record<string, string | undefined> | undefined)?.refresh_token;
  if (!refreshToken) return false;

  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(refreshToken, process.env.JWT_SECRET as string) as jwt.JwtPayload;
  } catch {
    return false;
  }
  if (payload.type !== 'refresh' || payload.demo === true || typeof payload.sub !== 'string') return false;

  try {
    // Track 2 requests are in the demo DB context; validate the retained
    // refresh session against the real users table before offering a return.
    const result = await runWithDatabaseEnvironment({ environment: 'real' }, () =>
      pool.query<{ is_demo: boolean; is_seed: boolean; is_banned: boolean }>(
        'SELECT is_demo, is_seed, is_banned FROM users WHERE id = $1',
        [payload.sub],
      ),
    );
    const user = result.rows[0];
    return Boolean(user && !user.is_demo && !user.is_seed && !user.is_banned);
  } catch {
    return false;
  }
}

// Revocations live in Postgres (lib/authSecurityStore.ts) so logout still
// works when Redis is unavailable; Redis keeps a copy for the access-token check.
async function revokeToken(jti: string, expiresAt: number): Promise<void> {
  await revokeTokenId(jti, expiresAt);
}

async function isRevoked(jti: string | undefined, userId?: string | undefined, iat?: number | undefined, isDemo = false, family?: string): Promise<boolean> {
  if (!jti && !userId) return false;
  if (isDemo) return false;
  try {
    return await isTokenRevoked(jti, userId, iat, family);
  } catch (err) {
    // Fail closed: if revocation cannot be checked, do not issue new tokens.
    logger.error({ err: (err as Error).message }, 'auth: revocation check failed');
    return true;
  }
}

// ── Minimum age and Terms acceptance (decision 2026-12-09, part 1) ───────────
// The date of birth is checked here and dropped: only the birth year, the time
// of the check and the Terms version are stored. It is never logged.

/** Key of the short refusal hold for one email or Google account (hashed, no address stored). */
function ageRefusalKey(kind: 'email' | 'google', identity: string): string {
  return `age_refused:${kind}:${crypto.createHash('sha256').update(identity.toLowerCase()).digest('hex')}`;
}

function refuseUnderAge(res: Response): void {
  res.status(422).json({ error: UNDER_AGE_MESSAGE, code: 'AGE_REQUIREMENT' });
}

/**
 * Validates `date_of_birth` and `accepted_terms_version` from a signup or
 * confirmation body. Sends the error response and returns null when they do
 * not pass; under 18 also starts the optional refusal hold for `holdKey`
 * (`AGE_REFUSAL_HOLD_SECONDS`, off by default).
 */
async function checkAgeAndTerms(
  body: { date_of_birth?: unknown; accepted_terms_version?: unknown },
  res: Response,
  holdKey: string | null,
): Promise<{ birthYear: number } | null> {
  const age = checkDateOfBirth(body.date_of_birth);
  if (!age.ok && age.reason !== 'under_age') {
    apiError.validationError(res, AGE_MESSAGES[age.reason], [{ field: 'date_of_birth', message: AGE_MESSAGES[age.reason] }]);
    return null;
  }
  const holdSeconds = ageRefusalHoldSeconds();
  if (!age.ok) {
    if (holdKey && holdSeconds) await setValue(holdKey, 1, holdSeconds).catch((err) => logger.warn({ err: (err as Error).message }, 'auth: age refusal hold not stored'));
    refuseUnderAge(res);
    return null;
  }
  if (holdKey && holdSeconds && (await getValue(holdKey)) !== null) {
    refuseUnderAge(res);
    return null;
  }
  const terms = checkTermsAcceptance(body.accepted_terms_version);
  if (!terms.ok) {
    const message = terms.reason === 'missing' ? AGE_MESSAGES.termsMissing : AGE_MESSAGES.termsOutdated;
    res.status(422).json({
      error: message,
      code: terms.reason === 'missing' ? 'TERMS_NOT_ACCEPTED' : 'TERMS_VERSION_OUTDATED',
      current_terms_version: TERMS_VERSION,
    });
    return null;
  }
  return { birthYear: age.birthYear };
}

/** A ban for being under 18 still lets the person sign in to see it, take their data and delete the account. */
function blocksSignIn(row: { is_banned?: boolean; ban_reason?: string | null } | undefined): boolean {
  return Boolean(row?.is_banned) && row?.ban_reason !== UNDER_AGE_BAN_REASON;
}

// ── POST /api/auth/register ───────────────────────────────────────────────────

router.post('/register', async (req: Request, res: Response) => {
  if (process.env.ADMIN_ONLY_MODE === 'true') {
    res.status(404).json({ error: 'Not found' });
    return;
  }

  const { email, password, full_name } = req.body as {
    email?: string; password?: string; full_name?: string;
  };
  if (!email || !password) {
    apiError.validationError(res, 'Email and password are required');
    return;
  }
  {
    const problem = newPasswordProblem(password, { email });
    if (problem) { apiError.validationError(res, problem); return; }
  }
  if (full_name && full_name.length > 100) {
    apiError.validationError(res, 'Name must be at most 100 characters');
    return;
  }

  try {
    const normalizedEmail = email.trim().toLowerCase();
    const accepted = await checkAgeAndTerms(req.body as Record<string, unknown>, res, ageRefusalKey('email', normalizedEmail));
    if (!accepted) return;
    const existing = await pool.query<{ id: string; is_verified: boolean; is_banned: boolean }>(
      'SELECT id, is_verified, is_banned FROM users WHERE email = $1',
      [normalizedEmail],
    );

    if (existing.rows.length) {
      // An address that already has an account gets the same answer as a new
      // one, so sign-up cannot be used to find out who has an account (audit
      // NB-078; Proposed, DECISIONS 2026-12-20). The owner is emailed instead,
      // at most once an hour, and nothing about the account changes.
      if (existing.rows[0].is_banned || existing.rows[0].is_verified) {
        await bcrypt.hash(password, 12); // same work as a new sign-up
        try {
          const sent = await incrementCounter(`register_notice:${normalizedEmail}`, 60 * 60);
          if (sent === 1) await sendCustomEmail(normalizedEmail, 'Someone tried to create a Nodbusiness account with your email', ACCOUNT_EXISTS_NOTICE_HTML);
        } catch (err) {
          logger.warn({ err: (err as Error).message }, 'Register: account-exists notice not sent');
        }
        res.status(201).json({ message: REGISTER_ACCEPTED_MESSAGE });
        return;
      }
      if (!existing.rows[0].is_verified) {
        // Nobody has proven they own this inbox yet, so the latest registration
        // wins: replace the password (and name) along with the OTP. Otherwise an
        // attacker who pre-registers the victim's email keeps a working password
        // after the victim verifies.
        const passwordHash = await bcrypt.hash(password, 12);
        const otp = generateOtp();
        const otpHash = hashOtp(otp);
        const otpExpires = new Date(Date.now() + 15 * 60 * 1000);
        await pool.query(
          `UPDATE users SET password_hash = $1, full_name = $2, otp_code = $3, otp_expires = $4,
                  birth_year = $6, age_confirmed_at = NOW(), terms_version_accepted = $7, terms_accepted_at = NOW()
            WHERE id = $5 AND is_verified = FALSE`,
          [passwordHash, full_name ?? null, otpHash, otpExpires, existing.rows[0].id, accepted.birthYear, TERMS_VERSION],
        );
        try {
          await sendOtpEmail(normalizedEmail, otp);
        } catch (err) {
          logger.error({ err: (err as Error).message }, 'OTP email resend failed');
          res.status(503).json({ error: 'We could not send a verification email. Please try again shortly.', code: 'OTP_DELIVERY_FAILED' });
          return;
        }
        res.status(201).json({ message: REGISTER_ACCEPTED_MESSAGE });
        return;
      }
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const otp = generateOtp();
    const otpHash = hashOtp(otp);
    const otpExpires = new Date(Date.now() + 15 * 60 * 1000);

    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, full_name, otp_code, otp_expires, is_demo,
                          birth_year, age_confirmed_at, terms_version_accepted, terms_accepted_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), $8, NOW()) RETURNING id`,
      [normalizedEmail, passwordHash, full_name ?? null, otpHash, otpExpires, getCurrentDatabaseEnvironment() === 'demo',
        accepted.birthYear, TERMS_VERSION],
    );

    try {
      await sendOtpEmail(normalizedEmail, otp);
    } catch (err) {
      logger.error({ err: (err as Error).message }, 'OTP email delivery failed');
      res.status(503).json({ error: 'We could not send a verification email. Please try again shortly.', code: 'OTP_DELIVERY_FAILED' });
      return;
    }

    res.status(201).json({ message: REGISTER_ACCEPTED_MESSAGE });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Register error');
    apiError.serverError(res, 'Registration failed');
  }
});

// ── POST /api/auth/verify-otp ─────────────────────────────────────────────────

// Per-email OTP attempt counter — max 10 wrong guesses before the code is
// invalidated and a new one must be requested. Prevents brute-forcing the
// 900,000-value space within the 15-minute OTP window.
const OTP_ATTEMPT_MAX = 10;
const OTP_ATTEMPT_TTL = 15 * 60; // matches OTP expiry
const OTP_REFUSED = 'This code is not valid or has expired. Check it, or request a new code.';

router.post('/verify-otp', async (req: Request, res: Response) => {
  const { email, otpCode } = req.body as { email?: string; otpCode?: string };
  if (!email || !otpCode) {
    apiError.validationError(res, 'Email and code are required');
    return;
  }

  try {
    const { rows } = await pool.query<{
      id: string; otp_code: string | null; otp_expires: Date | null;
      is_demo: boolean; is_seed: boolean; onboarding_mode: 'demo' | 'real' | null;
    }>('SELECT id, otp_code, otp_expires, is_demo, is_seed FROM users WHERE email = $1', [email.toLowerCase()]);

    // Unknown address, no code, expired code and wrong code all get the same
    // answer, and attempts are counted for every address, so the answers do
    // not show whether an account exists (NB-375).
    const user: (typeof rows)[number] | null = rows[0] ?? null;
    const trackAttempts = !(user?.is_demo || user?.is_seed);
    const attemptKey = `otp_attempts:${email.toLowerCase()}`;
    if (trackAttempts) {
      // Counted in Postgres so the limit holds when Redis is unavailable.
      const attempts = await incrementCounter(attemptKey, OTP_ATTEMPT_TTL);
      if (attempts > OTP_ATTEMPT_MAX) {
        // Invalidate the OTP so the user must request a fresh code
        if (user) await pool.query('UPDATE users SET otp_code = NULL, otp_expires = NULL WHERE id = $1', [user.id]);
        await clearValue(attemptKey);
        apiError.validationError(res, 'Too many failed attempts. Please request a new verification code.');
        return;
      }
    }
    const usable = Boolean(user?.otp_code && user.otp_expires && new Date() <= new Date(user.otp_expires));
    // The comparison runs either way, so timing does not tell the cases apart.
    const matches = verifyOtp(otpCode, usable ? user!.otp_code! : hashOtp(crypto.randomUUID()));
    if (!user || !usable || !matches) {
      apiError.validationError(res, OTP_REFUSED);
      return;
    }

    // Correct OTP — clear the attempt counter
    if (trackAttempts) await clearValue(attemptKey).catch(() => undefined);

    const { rows: banCheck } = await pool.query<{ is_banned: boolean; is_demo: boolean; is_seed: boolean }>(
      'SELECT is_banned, is_demo, is_seed FROM users WHERE id = $1',
      [user.id],
    );
    if (banCheck[0]?.is_banned) {
      res.status(403).json({ error: 'Account suspended. Contact support.' });
      return;
    }

    await pool.query(
      'UPDATE users SET is_verified = TRUE, otp_code = NULL, otp_expires = NULL WHERE id = $1',
      [user.id],
    );

    const isDemoEnvironment = getCurrentDatabaseEnvironment() === 'demo';
    if (isDemoEnvironment) {
      const session = await establishDemoAccountSession(user.id, res);
      res.json({ access_token: signDemoAccessToken(user.id, session.sessionId), is_demo: true, onboarding_mode: 'demo' });
      return;
    }
    const isDemo = Boolean(banCheck[0]?.is_demo || banCheck[0]?.is_seed);
    if (isDemo) {
      res.status(403).json({ error: 'This legacy Demo identity is not linked to a Real account. Sign in to Real and switch to Demo.', code: 'LEGACY_DEMO_ACCOUNT' });
      return;
    }
    if (await respondWithMfaChallenge(user.id, res)) return;
    res.json({ access_token: signToken(user.id, res), is_demo: false });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Verify OTP error');
    apiError.serverError(res, 'Verification failed');
  }
});

// ── POST /api/auth/resend-otp ─────────────────────────────────────────────────

router.post('/resend-otp', async (req: Request, res: Response) => {
  const { email } = req.body as { email?: string };
  if (!email) {
    apiError.validationError(res, 'Email is required');
    return;
  }

  // Always return 200 — prevents email enumeration (same pattern as /forgot-password)
  res.json({ message: 'If an account exists, a new verification code has been sent.' });

  try {
    const { rows } = await pool.query<{ id: string; is_banned: boolean }>(
      'SELECT id, is_banned FROM users WHERE email = $1',
      [email.toLowerCase()],
    );
    if (!rows.length) return;
    if (rows[0].is_banned) return;

    const otp = generateOtp();
    const otpHash = hashOtp(otp);
    const otpExpires = new Date(Date.now() + 15 * 60 * 1000);

    await pool.query(
      'UPDATE users SET otp_code = $1, otp_expires = $2 WHERE id = $3',
      [otpHash, otpExpires, rows[0].id],
    );

    await sendOtpEmail(email, otp).catch((err) =>
      logger.error({ err: (err as Error).message }, 'OTP email resend failed'),
    );
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Resend OTP error');
  }
});

// ── POST /api/auth/login ──────────────────────────────────────────────────────

router.post('/demo', async (req: Request, res: Response) => {
  // A Real refresh session must be explicitly logged out before an isolated
  // anonymous Demo identity can be started in the same browser.
  if (await hasRealRefreshSession(req)) {
    res.status(409).json({
      error: 'Log out of your Real account before starting Demo practice.',
      code: 'REAL_SESSION_MUST_LOG_OUT',
    });
    return;
  }
  if (req.demoSession) {
    res.json({
      access_token: signDemoAccessToken(req.demoSession.userId, req.demoSession.id),
      demo: true,
      anonymous: req.demoSession.isAnonymous,
      expires_at: req.demoSession.expiresAt.toISOString(),
    });
    return;
  }
  if (process.env.DEMO_ENABLED !== 'true' || !process.env.DEMO_DATABASE_URL || !isDemoSessionSecretValid()) {
    res.status(503).json({ error: 'Demo practice is not configured yet.', code: 'DEMO_CONFIGURATION_INVALID' });
    return;
  }

  const userId = uuidv4();
  const sessionId = uuidv4();
  const email = `visitor-${userId}@demo.nodbusiness.invalid`;
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  try {
    await runWithDatabaseEnvironment({ environment: 'demo', demoSessionId: sessionId, demoUserId: userId }, async () => {
      const db = await pool.connect();
      try {
        await db.query('BEGIN');
        await db.query(
          `INSERT INTO users (id, email, full_name, role, provider, is_verified, is_demo, is_seed)
           VALUES ($1, $2, 'Demo Visitor', 'user', 'local', TRUE, TRUE, FALSE)`,
          [userId, email],
        );
        await db.query(
          `INSERT INTO user_profiles (user_id, display_name, profile_type)
           VALUES ($1, 'Demo Visitor', 'personal')`,
          [userId],
        );
        await db.query(
          `INSERT INTO demo_sessions (id, user_id, expires_at, is_anonymous)
           VALUES ($1, $2, $3, TRUE)`,
          [sessionId, userId, expiresAt],
        );
        await db.query('COMMIT');
      } catch (error) {
        await db.query('ROLLBACK').catch(() => undefined);
        throw error;
      } finally {
        db.release();
      }
    });
    setDemoSessionCookie(res, signDemoSessionCookie(sessionId, userId, expiresAt), expiresAt);
    res.json({
      access_token: signDemoAccessToken(userId, sessionId),
      demo: true,
      anonymous: true,
      expires_at: expiresAt.toISOString(),
    });
  } catch (error) {
    logger.error({ err: (error as Error).message, requestId: req.requestId }, 'Anonymous Demo session creation failed');
    res.status(503).json({ error: 'Could not start Demo practice. Please try again shortly.', code: 'DEMO_UNAVAILABLE' });
  }
});

router.post('/demo/exit', async (req: Request, res: Response) => {
  if (!req.demoSession) {
    const returnToReal = await hasRealRefreshSession(req);
    clearDemoSessionCookie(res);
    clearDemoTrack1Cookie(res);
    res.json({ success: true, return_to_real: returnToReal });
    return;
  }
  try {
    await pool.query("UPDATE demo_sessions SET status = 'ended', ended_at = NOW() WHERE id = $1 AND status = 'active'", [req.demoSession.id]);
    const returnToReal = await hasRealRefreshSession(req);
    clearDemoSessionCookie(res);
    clearDemoTrack1Cookie(res);
    res.json({ success: true, return_to_real: returnToReal });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Demo exit failed');
    res.status(503).json({ error: 'Could not end demo session', code: 'DEMO_UNAVAILABLE' });
  }
});

router.post('/demo/reset', async (req: Request, res: Response) => {
  if (!req.demoSession) { res.status(401).json({ error: 'An active demo session is required' }); return; }
  try {
    await pool.query("UPDATE demo_sessions SET status='ended', ended_at=NOW() WHERE id=$1 AND status='active'", [req.demoSession.id]);
    const session = await establishDemoAccountSession(req.demoSession.userId, res, req.demoSession.isAnonymous);
    setDemoSessionCookie(res, signDemoSessionCookie(session.sessionId, req.demoSession.userId, session.expiresAt), session.expiresAt);
    res.json({
      access_token: signDemoAccessToken(req.demoSession.userId, session.sessionId),
      demo: true,
      expires_at: session.expiresAt.toISOString(),
    });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Demo reset failed');
    res.status(503).json({ error: 'Could not reset demo session', code: 'DEMO_UNAVAILABLE' });
  }
});

/** Retired: Real accounts must log out before starting a separate Demo session. */
router.post('/workspace', requireAuth, (_req: Request, res: Response) => {
  res.status(410).json({
    error: 'Demo practice is a separate anonymous session. Log out of your account before starting Demo.',
    code: 'SEPARATE_DEMO_SESSION_REQUIRED',
  });
});
router.post('/onboarding-mode', (_req: Request, res: Response) => {
  res.status(410).json({ error: 'Real accounts and Demo practice are separate. Log out before starting Demo.', code: 'SEPARATE_DEMO_SESSION_REQUIRED' });
});

const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_TTL_SECONDS = 15 * 60; // 15 minutes
/**
 * Wrong passwords for one address from all networks before it is locked
 * everywhere (and its owner is emailed). Five wrong passwords lock the
 * address only for the network they came from, so a stranger cannot lock
 * someone out of their own account (NB-375, DECISIONS 2026-12-19).
 */
const ACCOUNT_LOCKOUT_THRESHOLD = 20;
/** Sent to the owner when the everywhere lock starts; holds no link or personal data. */
const REGISTER_ACCEPTED_MESSAGE = 'Check your email. If the address can be used, we sent a 6-digit verification code. If it already has an account, we sent a note on how to sign in.';
const ACCOUNT_EXISTS_NOTICE_HTML = `
  <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#fff;">
    <h1 style="color:#d97706;font-size:24px;margin:0 0 16px;">Nodbusiness</h1>
    <p>Someone tried to create a new Nodbusiness account with this email address. You already have an account, so nothing was changed.</p>
    <p>If this was you, sign in instead, or reset your password from the sign-in page if you have forgotten it.
       If it was not you, you can ignore this email.</p>
  </div>`;
const LOCKOUT_ALERT_HTML = `
  <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#fff;">
    <h1 style="color:#d97706;font-size:24px;margin:0 0 16px;">Nodbusiness</h1>
    <p>Someone tried to sign in to your account with a wrong password many times, from more than one network.
       Sign-in with a password is paused for 15 minutes.</p>
    <p>If this was you, wait and try again, or reset your password from the sign-in page.
       If it was not you, reset your password from the sign-in page.</p>
  </div>`;
/** Network part of a lockout key: a hash, so no IP address is stored. */
const networkKey = (req: Request) => crypto.createHash('sha256').update(String(req.ip ?? 'unknown')).digest('hex').slice(0, 16);

// ── Sign in with an emailed code, no password (new-user audit NU-18) ─────────
// POST /api/auth/login-code        { email }        → always { sent: true }
// POST /api/auth/login-code/verify { email, code }  → same result as /login
// Only verified, active Real accounts get a code. The answer never says
// whether the email has an account. A code lasts 10 minutes and 5 wrong tries
// cancel it; the account lockout and two-step sign-in still apply.
//
// Brute force across codes (audit NB-042): asking for a new code resets only
// the per-code count. Wrong codes are also counted per email address for an
// hour, across codes; the 10th locks the address for 15 minutes like failed
// passwords do (same lockout key, so password sign-in is locked too), and each
// further wrong code in that hour locks it again. At most 5 codes are emailed
// per address per hour; further requests get the same { sent: true } answer
// without an email. Unknown addresses are counted the same way, so neither
// the answers nor the lockout reveal whether an account exists.
const LOGIN_CODE_TTL_SECONDS = 10 * 60;
const LOGIN_CODE_ATTEMPT_MAX = 5;
const LOGIN_CODE_WINDOW_SECONDS = 60 * 60;
const LOGIN_CODE_FAILURES_PER_HOUR = 10;
const LOGIN_CODES_PER_HOUR = 5;

/** Counts a wrong sign-in code for this address; locks it at the hourly limit. */
async function recordLoginCodeFailure(email: string, userId: string | null): Promise<void> {
  const failures = await incrementCounter(`login_code_failures:${email}`, LOGIN_CODE_WINDOW_SECONDS);
  if (failures < LOGIN_CODE_FAILURES_PER_HOUR) return;
  await setValue(`lockout:${email}`, 1, LOCKOUT_TTL_SECONDS);
  if (userId) {
    // The code being guessed is cancelled as well.
    await pool.query('UPDATE users SET otp_code = NULL, otp_expires = NULL WHERE id = $1', [userId]);
  }
  if (failures === LOGIN_CODE_FAILURES_PER_HOUR) {
    logger.warn({ userId }, 'Sign-in codes locked after repeated wrong codes');
    if (userId) {
      try { await sendPasswordResetEmail(email, 'lockout-alert'); } catch { /* best-effort alert */ }
    }
  }
}

router.post('/login-code', async (req: Request, res: Response) => {
  const email = String((req.body as { email?: unknown })?.email ?? '').trim().toLowerCase();
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    apiError.validationError(res, 'Enter a valid email address.');
    return;
  }
  try {
    const { rows } = await pool.query<{ id: string; is_verified: boolean; is_banned: boolean; ban_reason: string | null; is_demo: boolean; is_seed: boolean }>(
      'SELECT id, is_verified, is_banned, ban_reason, is_demo, is_seed FROM users WHERE email = $1', [email],
    );
    const user = rows[0];
    const locked = user ? (await getValue(`lockout:${email}`)) !== null : false;
    if (user && user.is_verified && !blocksSignIn(user) && !user.is_demo && !user.is_seed && !locked) {
      const issued = await incrementCounter(`login_code_issued:${email}`, LOGIN_CODE_WINDOW_SECONDS);
      if (issued > LOGIN_CODES_PER_HOUR) {
        if (issued === LOGIN_CODES_PER_HOUR + 1) logger.warn({ userId: user.id }, 'Sign-in code requests over the hourly limit; no more codes sent this hour');
        res.json({ sent: true });
        return;
      }
      const code = generateOtp();
      await pool.query('UPDATE users SET otp_code = $1, otp_expires = $2 WHERE id = $3',
        [hashOtp(code), new Date(Date.now() + LOGIN_CODE_TTL_SECONDS * 1000), user.id]);
      await clearValue(`login_code_attempts:${email}`).catch(() => undefined);
      try { await sendOtpEmail(email, code); } catch (err) {
        logger.error({ err: (err as Error).message, userId: user.id }, 'login code email failed');
      }
    }
    res.json({ sent: true });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'login code request failed');
    apiError.serverError(res, 'Could not send a sign-in code');
  }
});

router.post('/login-code/verify', async (req: Request, res: Response) => {
  const body = req.body as { email?: unknown; code?: unknown };
  const email = String(body?.email ?? '').trim().toLowerCase();
  const code = String(body?.code ?? '').trim();
  if (!email || !/^\d{6}$/.test(code)) {
    apiError.validationError(res, 'Enter the 6-digit code from the email.');
    return;
  }
  try {
    const { rows } = await pool.query<{
      id: string; otp_code: string | null; otp_expires: Date | null; is_verified: boolean; is_banned: boolean;
      ban_reason: string | null; is_demo: boolean; is_seed: boolean; role: string; onboarding_mode: 'demo' | 'real' | null;
    }>('SELECT id, otp_code, otp_expires, is_verified, is_banned, ban_reason, is_demo, is_seed, role, onboarding_mode FROM users WHERE email = $1', [email]);
    const user = rows[0];
    const invalid = () => { res.status(401).json({ error: 'That code is wrong or has expired. Request a new one.', code: 'INVALID_LOGIN_CODE' }); };
    // Checked before the account, so a locked address answers the same
    // whether or not it has an account.
    if ((await getValue(`lockout:${email}`)) !== null) {
      res.status(429).json({ error: 'Too many failed attempts. Please try again in 15 minutes.' });
      return;
    }
    if (!user || !user.is_verified || blocksSignIn(user) || user.is_demo || user.is_seed) {
      await recordLoginCodeFailure(email, null);
      invalid();
      return;
    }
    if (!user.otp_expires || new Date() > new Date(user.otp_expires) || !verifyOtp(code, user.otp_code)) {
      const attempts = await incrementCounter(`login_code_attempts:${email}`, LOGIN_CODE_TTL_SECONDS).catch(() => 0);
      if (attempts >= LOGIN_CODE_ATTEMPT_MAX) {
        await pool.query('UPDATE users SET otp_code = NULL, otp_expires = NULL WHERE id = $1', [user.id]);
        await clearValue(`login_code_attempts:${email}`).catch(() => undefined);
      }
      await recordLoginCodeFailure(email, user.id);
      invalid();
      return;
    }
    await pool.query('UPDATE users SET otp_code = NULL, otp_expires = NULL WHERE id = $1', [user.id]);
    await clearValue(`login_code_attempts:${email}`).catch(() => undefined);
    await clearValue(`login_code_failures:${email}`).catch(() => undefined);
    if (process.env.ADMIN_ONLY_MODE === 'true' && user.role !== 'admin') { res.status(404).json({ error: 'Not found' }); return; }
    if (getCurrentDatabaseEnvironment() === 'demo') {
      const session = await establishDemoAccountSession(user.id, res);
      res.json({ access_token: signDemoAccessToken(user.id, session.sessionId), onboarding_mode: 'demo', is_demo: true });
      return;
    }
    if (await respondWithMfaChallenge(user.id, res)) return;
    const token = signToken(user.id, res);
    res.json({ access_token: token, onboarding_mode: user.onboarding_mode ?? null, is_demo: false });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'login code verify failed');
    apiError.serverError(res, 'Sign-in failed');
  }
});

router.post('/login', async (req: Request, res: Response) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    apiError.validationError(res, 'Email and password are required');
    return;
  }

  try {
    const { rows } = await pool.query<{
      id: string; email: string; password_hash: string | null;
      is_verified: boolean; role: string; is_banned: boolean; ban_reason: string | null;
      is_demo: boolean; is_seed: boolean; onboarding_mode: 'demo' | 'real' | null;
    }>(
      'SELECT id, email, password_hash, is_verified, role, is_banned, ban_reason, is_demo, is_seed, onboarding_mode FROM users WHERE email = $1',
      [email.toLowerCase()],
    );
    const user: (typeof rows)[number] | null = rows[0] ?? null;

    // ── Lockout (NB-375) ─────────────────────────────────────────────────
    // State lives in Postgres so it holds when Redis is unavailable. Unknown
    // addresses are counted and locked exactly like accounts, so neither the
    // 401 nor the 429 shows whether an account exists. Five wrong passwords
    // lock the address for this network; twenty from anywhere lock it
    // everywhere (the same key the emailed sign-in code uses).
    const address = email.toLowerCase();
    const trackLogin = !(user?.is_demo || user?.is_seed);
    const net = networkKey(req);
    const accountLockKey = `lockout:${address}`;
    const networkLockKey = `lockout:${address}:${net}`;
    const accountFailedKey = `failed_login:${address}`;
    const networkFailedKey = `failed_login:${address}:${net}`;

    if (trackLogin && ((await getValue(accountLockKey)) !== null || (await getValue(networkLockKey)) !== null)) {
      res.status(429).json({ error: 'Too many failed attempts. Please try again in 15 minutes.' });
      return;
    }

    const match = user?.password_hash
      ? await bcrypt.compare(password, user.password_hash)
      : (await bcrypt.compare(password, DUMMY_BCRYPT_HASH), false);
    if (!match) {
      if (trackLogin) {
        try {
          const fromHere = await incrementCounter(networkFailedKey, LOCKOUT_TTL_SECONDS);
          const everywhere = await incrementCounter(accountFailedKey, LOCKOUT_TTL_SECONDS);
          if (fromHere >= LOCKOUT_THRESHOLD) {
            await setValue(networkLockKey, 1, LOCKOUT_TTL_SECONDS);
            await clearValue(networkFailedKey);
          }
          if (everywhere >= ACCOUNT_LOCKOUT_THRESHOLD) {
            await setValue(accountLockKey, 1, LOCKOUT_TTL_SECONDS);
            await clearValue(accountFailedKey);
            if (user) {
              logger.warn({ userId: user.id }, 'Account locked after repeated failed sign-ins from several networks');
              try { await sendCustomEmail(user.email, 'Sign-in to your Nodbusiness account was paused', LOCKOUT_ALERT_HTML); } catch { /* best-effort alert */ }
            }
          }
        } catch (err) {
          logger.error({ err: (err as Error).message }, 'auth: failed-login counter could not be updated');
        }
      }
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }
    if (!user) { res.status(401).json({ error: 'Invalid email or password' }); return; }
    // Only someone with the right password learns that the account is suspended.
    if (blocksSignIn(user)) {
      res.status(403).json({ error: 'Account suspended. Contact support.' });
      return;
    }

    // ── Successful login — clear failed attempts ─────────────────────────
    if (trackLogin) {
      await clearValue(networkFailedKey).catch(() => undefined);
      await clearValue(accountFailedKey).catch(() => undefined);
    }

    if (!user.is_verified) {
      const otp = generateOtp();
      const otpHash = hashOtp(otp);
      const otpExpires = new Date(Date.now() + 15 * 60 * 1000);
      await pool.query(
        'UPDATE users SET otp_code = $1, otp_expires = $2 WHERE id = $3',
        [otpHash, otpExpires, user.id],
      );
      try {
        await sendOtpEmail(user.email, otp);
      } catch (err) {
        logger.error({ err: (err as Error).message, userId: user.id }, 'OTP email delivery failed during login');
        res.status(503).json({ error: 'We could not send a verification email. Please try again shortly.', code: 'OTP_DELIVERY_FAILED' });
        return;
      }
      res.status(403).json({
        error: 'Please verify your email before logging in. A new verification code has been sent.',
        code: 'email_not_verified',
        pendingVerification: true,
      });
      return;
    }

    if (process.env.ADMIN_ONLY_MODE === 'true' && user.role !== 'admin') {
      res.status(404).json({ error: 'Not found' });
      return;
    }

    if (getCurrentDatabaseEnvironment() === 'demo') {
      const session = await establishDemoAccountSession(user.id, res);
      res.json({ access_token: signDemoAccessToken(user.id, session.sessionId), onboarding_mode: 'demo', is_demo: true });
      return;
    }
    if (user.is_demo || user.is_seed) {
      res.status(403).json({ error: 'This legacy Demo identity is not linked to a Real account. Sign in to Real and switch to Demo.', code: 'LEGACY_DEMO_ACCOUNT' });
      return;
    }
    if (await respondWithMfaChallenge(user.id, res)) return;
    const token = signToken(user.id, res);
    res.json({ access_token: token, onboarding_mode: user.onboarding_mode ?? null, is_demo: false });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Login error');
    apiError.serverError(res, 'Login failed');
  }
});

// ── POST /api/auth/mfa/verify — second step of sign-in (audit F-017) ─────────
// Body: { mfa_token, code } where code is a 6-digit authenticator code or a
// recovery code. The challenge works once; 5 wrong codes lock it for 15 minutes.
router.post('/mfa/verify', async (req: Request, res: Response) => {
  const { mfa_token, code } = req.body as { mfa_token?: unknown; code?: unknown };
  if (typeof mfa_token !== 'string' || typeof code !== 'string' || !code.trim() || code.length > 64) {
    apiError.validationError(res, 'mfa_token and code are required');
    return;
  }
  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(mfa_token, tokenKey('mfa')) as jwt.JwtPayload;
  } catch {
    res.status(401).json({ error: 'This sign-in step has expired. Sign in again.', code: 'MFA_CHALLENGE_EXPIRED' });
    return;
  }
  if (payload.type !== 'mfa' || typeof payload.sub !== 'string' || typeof payload.jti !== 'string') {
    res.status(401).json({ error: 'This sign-in step has expired. Sign in again.', code: 'MFA_CHALLENGE_EXPIRED' });
    return;
  }
  const userId = payload.sub;
  const usedKey = `mfa_used:${payload.jti}`;
  const failedKey = `mfa_failed:${userId}`;
  const lockKey = `mfa_lock:${userId}`;
  try {
    if ((await getValue(usedKey)) !== null) {
      res.status(401).json({ error: 'This sign-in step has expired. Sign in again.', code: 'MFA_CHALLENGE_EXPIRED' });
      return;
    }
    if ((await getValue(lockKey)) !== null) {
      res.status(429).json({ error: 'Too many wrong codes. Try again in 15 minutes.', code: 'MFA_LOCKED' });
      return;
    }
    const matched = await checkSecondFactor(userId, code, { allowRecovery: true, requireEnabled: true });
    if (!matched) {
      const failures = await incrementCounter(failedKey, MFA_LOCK_SECONDS);
      if (failures >= MFA_MAX_FAILURES) {
        await setValue(lockKey, 1, MFA_LOCK_SECONDS);
        await clearValue(failedKey);
        logger.warn({ userId }, 'Two-factor sign-in locked after repeated wrong codes');
      }
      res.status(401).json({ error: 'That code is not correct.', code: 'MFA_CODE_INVALID' });
      return;
    }
    await setValue(usedKey, 1, 10 * 60);
    await clearValue(failedKey).catch(() => undefined);

    const { rows } = await pool.query<{ is_banned: boolean; ban_reason: string | null; is_demo: boolean; is_seed: boolean; onboarding_mode: 'demo' | 'real' | null }>(
      'SELECT is_banned, ban_reason, is_demo, is_seed, onboarding_mode FROM users WHERE id = $1', [userId],
    );
    const user = rows[0];
    if (!user || blocksSignIn(user) || user.is_demo || user.is_seed) {
      res.status(403).json({ error: 'Account unavailable. Contact support.' });
      return;
    }
    if (matched === 'recovery') logger.info({ userId }, 'Signed in with a recovery code');
    const token = signToken(userId, res);
    res.json({ access_token: token, onboarding_mode: user.onboarding_mode ?? null, is_demo: false, used_recovery_code: matched === 'recovery' });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'MFA verify error');
    apiError.serverError(res, 'Sign-in failed');
  }
});

// ── Step-up: confirm it is you before money moves (audit NB-315, NB-575) ─────
// GET  /api/auth/step-up             → { method }  which proof this account gives
// POST /api/auth/step-up/email-code  → { sent: true }  (email_code accounts only)
// POST /api/auth/step-up { password } | { code } → { step_up_token, expires_in }
// The strongest factor the person has is required: an authenticator or
// recovery code when two-step sign-in is on, else the password, else a code
// emailed to them (accounts that only use Google). Five wrong answers lock
// step-up for 15 minutes. See lib/stepUp.ts.
const STEP_UP_MAX_FAILURES = 5;
const STEP_UP_LOCK_SECONDS = 15 * 60;
const STEP_UP_CODE_TTL_SECONDS = 10 * 60;
const STEP_UP_CODES_PER_WINDOW = 3;

async function stepUpMethod(userId: string): Promise<{ method: StepUpMethod; email: string; passwordHash: string | null } | null> {
  const { rows } = await pool.query<{ email: string; password_hash: string | null }>(
    'SELECT email, password_hash FROM users WHERE id = $1', [userId],
  );
  if (!rows[0]) return null;
  const method: StepUpMethod = (await isMfaEnabled(userId)) ? 'totp' : rows[0].password_hash ? 'password' : 'email_code';
  return { method, email: rows[0].email, passwordHash: rows[0].password_hash };
}

router.get('/step-up', requireAuth, async (req: Request, res: Response) => {
  try {
    const found = await stepUpMethod(req.user!.id);
    if (!found) { res.status(401).json({ error: 'User not found', code: 'USER_NOT_FOUND' }); return; }
    res.set('Cache-Control', 'no-store');
    res.json({ method: found.method, expires_in: STEP_UP_TTL_SECONDS });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'step-up method lookup failed');
    apiError.serverError(res, 'Could not start the confirmation');
  }
});

router.post('/step-up/email-code', requireAuth, async (req: Request, res: Response) => {
  const userId = req.user!.id;
  try {
    const found = await stepUpMethod(userId);
    if (!found) { res.status(401).json({ error: 'User not found', code: 'USER_NOT_FOUND' }); return; }
    if (found.method !== 'email_code') {
      res.status(409).json({ error: 'Confirm with your password or authenticator code instead.', code: 'STEP_UP_METHOD_MISMATCH', method: found.method });
      return;
    }
    if ((await incrementCounter(`step_up_codes:${userId}`, STEP_UP_LOCK_SECONDS)) > STEP_UP_CODES_PER_WINDOW) {
      res.status(429).json({ error: 'Too many codes requested. Try again in 15 minutes.', code: 'RATE_LIMITED' });
      return;
    }
    const code = generateOtp();
    // The same column the emailed sign-in code uses: both prove the person reads this inbox.
    await pool.query('UPDATE users SET otp_code = $1, otp_expires = $2 WHERE id = $3',
      [hashOtp(code), new Date(Date.now() + STEP_UP_CODE_TTL_SECONDS * 1000), userId]);
    await sendOtpEmail(found.email, code);
    res.json({ sent: true, expires_in: STEP_UP_CODE_TTL_SECONDS });
  } catch (err) {
    logger.error({ err: (err as Error).message, userId }, 'step-up code could not be sent');
    res.status(503).json({ error: 'We could not send the code. Try again shortly.', code: 'OTP_DELIVERY_FAILED' });
  }
});

router.post('/step-up', requireAuth, async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const { password, code } = req.body as { password?: unknown; code?: unknown };
  const lockKey = `step_up_lock:${userId}`;
  const failedKey = `step_up_failed:${userId}`;
  try {
    if ((await getValue(lockKey)) !== null) {
      res.status(429).json({ error: 'Too many wrong answers. Try again in 15 minutes.', code: 'STEP_UP_LOCKED' });
      return;
    }
    const found = await stepUpMethod(userId);
    if (!found) { res.status(401).json({ error: 'User not found', code: 'USER_NOT_FOUND' }); return; }

    let ok = false;
    if (found.method === 'totp') {
      ok = typeof code === 'string' && code.trim().length > 0 && code.length <= 64
        && (await checkSecondFactor(userId, code, { allowRecovery: true, requireEnabled: true })) !== null;
    } else if (found.method === 'password') {
      ok = typeof password === 'string' && password.length > 0 && password.length <= 1024
        && await bcrypt.compare(password, found.passwordHash as string);
    } else if (typeof code === 'string' && /^\d{6}$/.test(code.trim())) {
      const { rows } = await pool.query<{ ok: boolean }>(
        `UPDATE users SET otp_code = NULL, otp_expires = NULL
          WHERE id = $1 AND otp_code IS NOT NULL AND otp_expires > NOW() AND otp_code = $2
          RETURNING TRUE AS ok`, [userId, hashOtp(code.trim())],
      );
      ok = rows.length > 0;
    }

    if (!ok) {
      const failures = await incrementCounter(failedKey, STEP_UP_LOCK_SECONDS);
      if (failures >= STEP_UP_MAX_FAILURES) {
        await setValue(lockKey, 1, STEP_UP_LOCK_SECONDS);
        await clearValue(failedKey);
        logger.warn({ userId }, 'Step-up locked after repeated wrong answers');
      }
      res.status(401).json({ error: found.method === 'password' ? 'That password is not correct.' : 'That code is not correct.', code: 'STEP_UP_INVALID', method: found.method });
      return;
    }
    await clearValue(failedKey).catch(() => undefined);
    res.set('Cache-Control', 'no-store');
    res.json({ step_up_token: signStepUpToken(userId, found.method), expires_in: STEP_UP_TTL_SECONDS });
  } catch (err) {
    logger.error({ err: (err as Error).message, userId }, 'step-up check failed');
    apiError.serverError(res, 'Could not confirm it is you');
  }
});

// ── POST /api/auth/google/nonce ───────────────────────────────────────────────
// Google sign-in nonce (audit NB-330). The app asks for one before opening the
// Google window; Google copies it into the ID token; POST /google accepts a
// token only when its nonce is one this server issued in the last 10 minutes
// and not used before. A token from a sign-in this server did not start, or a
// token replayed after use, is refused. Only a hash of the nonce is stored.
const GOOGLE_NONCE_TTL_SECONDS = 10 * 60;
const googleNonceKey = (nonce: string) => `google_nonce:${crypto.createHash('sha256').update(nonce).digest('hex')}`;
/** GOOGLE_NONCE_REQUIRED=false accepts tokens without a nonce, for an app version deployed before this check. */
const googleNonceRequired = () => process.env.GOOGLE_NONCE_REQUIRED !== 'false';

router.post('/google/nonce', async (_req: Request, res: Response) => {
  try {
    const nonce = crypto.randomBytes(32).toString('base64url');
    await setValue(googleNonceKey(nonce), 1, GOOGLE_NONCE_TTL_SECONDS);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ nonce, expires_in: GOOGLE_NONCE_TTL_SECONDS });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'google nonce could not be stored');
    apiError.serverError(res, 'Google sign-in is temporarily unavailable. Please try again in a moment.');
  }
});

// ── POST /api/auth/google ─────────────────────────────────────────────────────

router.post('/google', async (req: Request, res: Response) => {
  const { id_token, nonce } = req.body as { id_token?: string; nonce?: unknown };
  if (!id_token) {
    apiError.validationError(res, 'id_token is required');
    return;
  }

  if (!process.env.GOOGLE_CLIENT_ID) {
    logger.error('GOOGLE_CLIENT_ID env var not set — Google OAuth disabled');
    res.status(503).json({ error: 'Google sign-in is not configured. Please use email/password.' });
    return;
  }

  let payload;
  try {
    const ticket = await getGoogleClient().verifyIdToken({
      idToken: id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch (err) {
    const msg = (err as Error).message ?? '';
    // Classify the error so the frontend can show an actionable message:
    //   - Audience mismatch / invalid token → 401 (misconfiguration, client can retry after fix)
    //   - Network failure reaching Google → 503 (transient, client should retry)
    //   - Anything else → 401 (default safe response)
    const isNetworkError =
      msg.includes('ENOTFOUND') ||
      msg.includes('ECONNREFUSED') ||
      msg.includes('ETIMEDOUT') ||
      msg.includes('network') ||
      msg.includes('fetch');
    const isAudienceMismatch =
      msg.includes('audience') ||
      msg.includes('client_id') ||
      msg.includes('aud');

    if (isNetworkError) {
      logger.error({ err: msg }, 'Google ID token verification failed — network error reaching Google');
      res.status(503).json({
        error: 'Google sign-in is temporarily unavailable. Please try again in a moment.',
      });
    } else if (isAudienceMismatch) {
      logger.error({ err: msg }, 'Google ID token audience mismatch — NEXT_PUBLIC_GOOGLE_CLIENT_ID and GOOGLE_CLIENT_ID are different');
      res.status(401).json({
        error: 'Google sign-in could not be verified. Ensure the frontend and backend use the same Google OAuth client ID.',
      });
    } else {
      logger.warn({ err: msg }, 'Google ID token verification failed');
      res.status(401).json({
        error: 'Google sign-in could not be verified. Ensure the frontend and backend use the same Google OAuth client ID.',
      });
    }
    return;
  }

  if (!payload) {
    res.status(401).json({ error: 'Google sign-in could not be verified.' });
    return;
  }

  // The token must carry the nonce the app sent, issued here and unused (NB-330).
  const sentNonce = typeof nonce === 'string' && nonce.length <= 128 ? nonce : null;
  if (sentNonce || googleNonceRequired()) {
    const bound = Boolean(sentNonce && payload.nonce === sentNonce) && await takeValue(googleNonceKey(sentNonce!));
    if (!bound) {
      logger.warn({ hasNonce: Boolean(payload.nonce), sentNonce: Boolean(sentNonce) }, 'Google ID token refused: nonce missing, different or already used');
      res.status(401).json({ error: 'Google sign-in could not be verified. Please try again.', code: 'GOOGLE_NONCE_INVALID' });
      return;
    }
  }

  try {
    const { sub: googleId, email, name, email_verified: emailVerified } = payload;
    if (!email) {
      res.status(401).json({ error: 'Google account has no email' });
      return;
    }
    if (emailVerified !== true) {
      res.status(401).json({ error: 'Google has not verified this email address.' });
      return;
    }

    let user = (await pool.query<{ id: string }>(
      'SELECT id FROM users WHERE provider = $1 AND provider_id = $2',
      ['google', googleId],
    )).rows[0];

    if (!user) {
      const existing = (await pool.query<{ id: string; is_verified: boolean }>(
        'SELECT id, is_verified FROM users WHERE email = $1',
        [email.toLowerCase()],
      )).rows[0];

      if (existing?.is_verified) {
        await pool.query(
          'UPDATE users SET provider = $1, provider_id = $2 WHERE id = $3',
          ['google', googleId, existing.id],
        );
        user = existing;
      } else if (existing) {
        // An unverified local account was created by someone who never proved
        // they own this inbox. Drop its password and pending OTP so a
        // pre-registered attacker credential cannot survive the Google link.
        // Its age and Terms answers were that registrant's too, so the owner
        // confirms their own at the next step (AGE_CONFIRMATION_REQUIRED).
        await pool.query(
          `UPDATE users SET provider = $1, provider_id = $2, is_verified = TRUE,
                  password_hash = NULL, otp_code = NULL, otp_expires = NULL,
                  full_name = COALESCE($3, full_name),
                  birth_year = NULL, age_confirmed_at = NULL,
                  terms_version_accepted = NULL, terms_accepted_at = NULL
           WHERE id = $4`,
          ['google', googleId, name ?? null, existing.id],
        );
        user = existing;
      } else if (getCurrentDatabaseEnvironment() === 'demo') {
        const { rows } = await pool.query<{ id: string }>(
          `INSERT INTO users (email, full_name, provider, provider_id, is_verified, is_demo)
           VALUES ($1, $2, 'google', $3, TRUE, TRUE) RETURNING id`,
          [email.toLowerCase(), name ?? null, googleId],
        );
        user = rows[0];
      } else {
        // A new person: no account is created until they give a date of
        // birth showing they are 18 or older and accept the Terms
        // (POST /google/complete with this short-lived signup token).
        if (process.env.ADMIN_ONLY_MODE === 'true') {
          res.status(404).json({ error: 'Not found' });
          return;
        }
        const signupToken = jwt.sign(
          { sub: googleId, email: email.toLowerCase(), name: name ?? null, type: GOOGLE_SIGNUP_TOKEN_TYPE },
          tokenKey('google_signup'),
          { expiresIn: GOOGLE_SIGNUP_TOKEN_TTL, audience: GOOGLE_SIGNUP_AUDIENCE, jwtid: uuidv4() },
        );
        res.json({ signup_required: true, signup_token: signupToken, email: email.toLowerCase(), name: name ?? null, terms_version: TERMS_VERSION });
        return;
      }
    }

    if (process.env.ADMIN_ONLY_MODE === 'true') {
      const { rows: roleCheck } = await pool.query<{ role: string }>(
        'SELECT role FROM users WHERE id = $1',
        [user.id],
      );
      if (!roleCheck.length || roleCheck[0].role !== 'admin') {
        res.status(404).json({ error: 'Not found' });
        return;
      }
    }

    const { rows: banCheck } = await pool.query<{ is_banned: boolean; ban_reason: string | null; is_demo: boolean; is_seed: boolean }>(
      'SELECT is_banned, ban_reason, is_demo, is_seed FROM users WHERE id = $1',
      [user.id],
    );
    if (blocksSignIn(banCheck[0])) {
      res.status(403).json({ error: 'Account suspended. Contact support.' });
      return;
    }
    if (getCurrentDatabaseEnvironment() === 'demo') {
      const session = await establishDemoAccountSession(user.id, res);
      res.json({ access_token: signDemoAccessToken(user.id, session.sessionId), onboarding_mode: 'demo', is_demo: true });
      return;
    }
    if (banCheck[0]?.is_demo || banCheck[0]?.is_seed) {
      res.status(403).json({ error: 'This legacy Demo identity is not linked to a Real account. Sign in to Real and switch to Demo.', code: 'LEGACY_DEMO_ACCOUNT' });
      return;
    }

    if (await respondWithMfaChallenge(user.id, res)) return;
    const token = signToken(user.id, res);
    const mode = (await pool.query<{ onboarding_mode: 'demo' | 'real' | null }>(
      'SELECT onboarding_mode FROM users WHERE id = $1', [user.id],
    )).rows[0]?.onboarding_mode ?? null;
    res.json({ access_token: token, onboarding_mode: mode, is_demo: false });
  } catch (err) {
    logger.error({ err: (err as Error).message, stack: (err as Error).stack?.split('\n').slice(0,3).join(' | ') }, 'Google auth error — DB or unexpected failure');
    apiError.serverError(res, 'Google sign-in is temporarily unavailable. Please try again.');
  }
});

// ── POST /api/auth/google/complete — finish a new Google sign-up ─────────────
// Body: { signup_token, date_of_birth: 'YYYY-MM-DD', accepted_terms_version }.
// The token comes from POST /google for a Google account with no Nodbusiness
// account yet. Under 18: 422 AGE_REQUIREMENT and no account is created.

router.post('/google/complete', async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as { signup_token?: unknown; date_of_birth?: unknown; accepted_terms_version?: unknown };
  if (typeof body.signup_token !== 'string' || !body.signup_token) {
    apiError.validationError(res, 'signup_token is required');
    return;
  }
  if (getCurrentDatabaseEnvironment() === 'demo' || process.env.ADMIN_ONLY_MODE === 'true') {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  const expired = () => {
    res.status(401).json({ error: 'This sign-up step has expired. Continue with Google again.', code: 'SIGNUP_TOKEN_EXPIRED' });
  };
  let claims: jwt.JwtPayload;
  try {
    claims = jwt.verify(body.signup_token, tokenKey('google_signup'), { audience: GOOGLE_SIGNUP_AUDIENCE }) as jwt.JwtPayload;
  } catch {
    expired();
    return;
  }
  if (claims.type !== GOOGLE_SIGNUP_TOKEN_TYPE || typeof claims.sub !== 'string' || typeof claims.email !== 'string') {
    expired();
    return;
  }
  const googleId = claims.sub;
  const email = claims.email.toLowerCase();
  const name = typeof claims.name === 'string' ? claims.name : null;

  try {
    const accepted = await checkAgeAndTerms(body, res, ageRefusalKey('google', googleId));
    if (!accepted) return;

    // A second click, or an account made for this email or Google account in
    // the meantime, never creates a duplicate: the person signs in instead.
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO users (email, full_name, provider, provider_id, is_verified, is_demo,
                          birth_year, age_confirmed_at, terms_version_accepted, terms_accepted_at)
       SELECT $1, $2, 'google', $3, TRUE, FALSE, $4, NOW(), $5, NOW()
        WHERE NOT EXISTS (SELECT 1 FROM users WHERE provider = 'google' AND provider_id = $3)
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [email, name, googleId, accepted.birthYear, TERMS_VERSION],
    );
    if (!rows.length) {
      res.status(409).json({ error: 'An account for this Google address already exists. Continue with Google to sign in.', code: 'ACCOUNT_EXISTS' });
      return;
    }
    const token = signToken(rows[0].id, res);
    res.status(201).json({ access_token: token, onboarding_mode: null, is_demo: false });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Google sign-up completion failed');
    apiError.serverError(res, 'Google sign-up is temporarily unavailable. Please try again.');
  }
});

// ── POST /api/auth/confirm-age — accounts made before the age check ─────────
// Body: { date_of_birth: 'YYYY-MM-DD', accepted_terms_version }. Allowed while
// the API answers everything else with 403 AGE_CONFIRMATION_REQUIRED.
// 18 or older: the birth year, the time and the Terms version are stored.
// Under 18: the account is restricted (banned with ban_reason
// 'under_minimum_age'): the person can still see that, download their data
// and delete the account, and gets 403 AGE_RESTRICTED everywhere else.

router.post('/confirm-age', requireAuth, async (req: Request, res: Response) => {
  const userId = req.user!.id;
  if (req.demoSession || req.user!.is_demo) {
    res.json({ confirmed: true });
    return;
  }
  const body = (req.body ?? {}) as { date_of_birth?: unknown; accepted_terms_version?: unknown };
  const age = checkDateOfBirth(body.date_of_birth);
  if (!age.ok && age.reason !== 'under_age') {
    apiError.validationError(res, AGE_MESSAGES[age.reason], [{ field: 'date_of_birth', message: AGE_MESSAGES[age.reason] }]);
    return;
  }
  try {
    if (!age.ok) {
      // Only an account that has not confirmed an adult age can be restricted here.
      const { rowCount } = await pool.query(
        `UPDATE users SET is_banned = TRUE, ban_reason = $2
          WHERE id = $1 AND age_confirmed_at IS NULL AND is_banned = FALSE`,
        [userId, UNDER_AGE_BAN_REASON],
      );
      if (rowCount) {
        await invalidateUserCache(userId);
        forceDisconnectUser(userId);
        logger.info({ userId }, 'account restricted: date of birth under the minimum age');
        res.status(403).json({ error: UNDER_AGE_MESSAGE, code: 'AGE_RESTRICTED' });
        return;
      }
    } else {
      const terms = checkTermsAcceptance(body.accepted_terms_version);
      if (!terms.ok) {
        const message = terms.reason === 'missing' ? AGE_MESSAGES.termsMissing : AGE_MESSAGES.termsOutdated;
        res.status(422).json({
          error: message,
          code: terms.reason === 'missing' ? 'TERMS_NOT_ACCEPTED' : 'TERMS_VERSION_OUTDATED',
          current_terms_version: TERMS_VERSION,
        });
        return;
      }
      const { rowCount } = await pool.query(
        `UPDATE users SET birth_year = $2, age_confirmed_at = NOW(), terms_version_accepted = $3, terms_accepted_at = NOW()
          WHERE id = $1 AND age_confirmed_at IS NULL AND is_banned = FALSE`,
        [userId, age.birthYear, TERMS_VERSION],
      );
      if (rowCount) {
        await invalidateUserCache(userId);
        evictSocketUser(userId);
        res.json({ confirmed: true });
        return;
      }
    }
    // Nothing changed: the account was already confirmed (its first answer
    // stands) or already restricted (no second try with another date).
    const { rows } = await pool.query<{ is_banned: boolean }>('SELECT is_banned FROM users WHERE id = $1', [userId]);
    if (rows[0]?.is_banned) {
      res.status(403).json({ error: UNDER_AGE_MESSAGE, code: 'AGE_RESTRICTED' });
      return;
    }
    res.json({ confirmed: true });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Age confirmation failed');
    apiError.serverError(res, 'Could not confirm your age. Please try again.');
  }
});

// ── GET /api/auth/me ──────────────────────────────────────────────────────────

router.get('/me', requireAuth, async (req: Request, res: Response) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.email,
              COALESCE(NULLIF(TRIM(u.full_name), ''), up.display_name) AS full_name,
              u.role, u.is_verified, u.is_demo, u.onboarding_mode, u.created_at,
              up.avatar_url, up.cover_url,
              -- Minimum age (decision 2026-12-09): the web app shows the
              -- confirm-your-age screen or the restricted screen from these.
              (u.age_confirmed_at IS NULL AND NOT (u.is_demo OR u.is_seed) AND NOT u.is_banned) AS needs_age_confirmation,
              (u.is_banned AND u.ban_reason IS NOT DISTINCT FROM '${UNDER_AGE_BAN_REASON}') AS age_restricted,
              -- The wallet only pays out old balances now (audit F-047); menus show it only then.
              EXISTS (SELECT 1 FROM wallets w WHERE w.user_id = u.id AND w.balance > 0) AS has_wallet_balance,
              -- A real business record, not the older profile flag: the menu says My business or Start a business.
              EXISTS (SELECT 1 FROM businesses b WHERE b.owner_id = u.id) AS has_business
       FROM users u
       LEFT JOIN LATERAL (
         SELECT display_name, avatar_url, cover_url FROM user_profiles
         WHERE user_id = u.id
         ORDER BY updated_at DESC NULLS LAST, created_at DESC
         LIMIT 1
       ) up ON TRUE
       WHERE u.id = $1`,
      [req.user!.id],
    );
    if (!rows.length) {
      apiError.notFound(res, 'User not found');
      return;
    }
    if (process.env.ADMIN_ONLY_MODE === 'true' && rows[0].role !== 'admin') {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.json({
      ...rows[0],
      // The HttpOnly cookie is intentionally invisible to the browser. Expose
      // only the active environment state needed to render the correct UI.
      demo_track: req.demoSession ? 2 : (rows[0].is_demo ? 1 : null),
      demo_session_active: Boolean(req.demoSession),
      demo_session_anonymous: Boolean(req.demoSession?.isAnonymous),
      demo_expires_at: req.demoSession?.expiresAt.toISOString() ?? null,
      demo_workspace_available: process.env.DEMO_ENABLED === 'true' && Boolean(process.env.DEMO_DATABASE_URL) && isDemoSessionSecretValid(),
    });
  } catch (err) {
    logger.error({ err }, 'Me error');
    apiError.serverError(res, 'Failed to fetch user');
  }
});

// ── GET /api/auth/me/export — "Download my data" ─────────────────────────────

router.get('/me/export', requireAuth, async (req: Request, res: Response) => {
  try {
    const data = await exportAccountData(req.user!.id);
    res.setHeader('Content-Disposition', `attachment; filename="nodbusiness-data-${new Date().toISOString().slice(0, 10)}.json"`);
    res.json(data);
  } catch (err) {
    logger.error({ err }, 'Account export error');
    apiError.serverError(res, 'Failed to export account data');
  }
});

// ── DELETE /api/auth/me — "Delete my account" (anonymize) ────────────────────

router.delete('/me', requireAuth, async (req: Request, res: Response) => {
  const { password, confirm } = (req.body ?? {}) as { password?: string; confirm?: string };
  if (confirm !== 'DELETE') { apiError.validationError(res, 'Type DELETE to confirm account deletion'); return; }
  if (req.demoSession || req.user!.is_demo) { res.status(403).json({ error: 'Demo accounts are removed automatically when the session ends.' }); return; }
  const userId = req.user!.id;
  let fileRefs: string[] = [];
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query<{ password_hash: string | null; role: string }>(
      'SELECT password_hash, role FROM users WHERE id = $1 FOR UPDATE', [userId],
    );
    if (!rows.length) { await client.query('ROLLBACK'); apiError.notFound(res, 'User not found'); return; }
    // Accounts with a password must re-enter it; Google-only accounts confirm by typing DELETE.
    if (rows[0].password_hash && !(typeof password === 'string' && await bcrypt.compare(password, rows[0].password_hash))) {
      // 422 like change-password: a 401 would make the client treat the session as expired.
      await client.query('ROLLBACK'); apiError.validationError(res, 'Incorrect password'); return;
    }
    if (rows[0].role === 'admin') {
      const { rows: admins } = await client.query("SELECT COUNT(*)::int AS n FROM users WHERE role = 'admin' AND deleted_at IS NULL");
      if ((admins[0]?.n ?? 0) <= 1) { await client.query('ROLLBACK'); res.status(409).json({ error: 'The last admin account cannot be deleted.' }); return; }
    }
    const block = await deletionBlocker(userId, client);
    if (block) { await client.query('ROLLBACK'); res.status(409).json({ error: block.message, code: block.code }); return; }
    fileRefs = (await anonymizeAccount(client, userId)) ?? [];
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    logger.error({ err }, 'Account deletion error');
    apiError.serverError(res, 'Failed to delete account');
    return;
  } finally {
    client.release();
  }

  // The row is now banned with ban_reason='account_deleted', which the auth
  // middleware rejects; also drop caches, sessions and sockets right away.
  await invalidateUserCache(userId);
  await revokeAllSessions(userId).catch((err) => logger.error({ err: (err as Error).message }, 'auth: revoke-all failed'));
  forceDisconnectUser(userId);
  // Files go only after the database change committed, so a refused or failed
  // deletion never loses them. Failures are logged; the account stays deleted.
  // Only files this person uploaded; a URL they merely referenced stays (NB-576).
  const files = await deleteStoredFiles(fileRefs, { ownerId: userId });
  // Also every verification upload, submitted or not (NB-472).
  const idFiles = await deleteVerificationFolder(userId);
  files.deleted += idFiles.deleted; files.failed += idFiles.failed;
  if (files.failed) logger.warn({ userId, ...files }, 'account deletion: some stored files could not be deleted');
  res.clearCookie('refresh_token', {
    httpOnly: true,
    path: '/api/auth',
    secure: process.env.NODE_ENV === 'production',
    sameSite: refreshCookieSameSite(),
  });
  res.json({ success: true });
});

// ── POST /api/auth/forgot-password ───────────────────────────────────────────

router.post('/forgot-password', async (req: Request, res: Response) => {
  // Always 200 — prevents user enumeration
  res.json({ message: 'If an account exists, a reset link has been sent.' });

  const { email } = req.body as { email?: string };
  if (!email) return;

  try {
    const { rows } = await pool.query<{ id: string }>(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()],
    );
    if (!rows.length) return;

    const token = uuidv4();
    // Store only a hash — same rationale as OTP hashing: a DB reader must not
    // be able to mint valid reset links. The plaintext token exists solely
    // inside the emailed link.
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000);

    await pool.query(
      'UPDATE users SET reset_token = $1, reset_expires = $2 WHERE id = $3',
      [tokenHash, expires, rows[0].id],
    );
    const accountMode = getCurrentDatabaseEnvironment();
    await sendPasswordResetEmail(email, token, accountMode).catch((err: Error) =>
      logger.error({ err }, 'Reset email failed'),
    );
  } catch (err) {
    logger.error({ err }, 'Forgot password error');
  }
});

// ── POST /api/auth/reset-password ────────────────────────────────────────────

router.post('/reset-password', async (req: Request, res: Response) => {
  const { token, password } = req.body as { token?: string; password?: string };
  if (!token || !password) {
    apiError.validationError(res, 'Token and new password are required');
    return;
  }
  {
    const problem = newPasswordProblem(password);
    if (problem) { apiError.validationError(res, problem); return; }
  }

  try {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const { rows } = await pool.query<{ id: string; reset_expires: Date }>(
      'SELECT id, reset_expires FROM users WHERE reset_token = $1',
      [tokenHash],
    );
    if (!rows.length) {
      apiError.validationError(res, 'Invalid or expired reset link');
      return;
    }
    if (new Date() > new Date(rows[0].reset_expires)) {
      apiError.validationError(res, 'Reset link has expired');
      return;
    }
    // Prevent banned users from resetting password
    const { rows: banCheck } = await pool.query<{ is_banned: boolean; is_demo: boolean; is_seed: boolean }>(
      'SELECT is_banned, is_demo, is_seed FROM users WHERE id = $1',
      [rows[0].id],
    );
    if (banCheck[0]?.is_banned) {
      res.status(403).json({ error: 'Account suspended. Contact support.' });
      return;
    }
    const hash = await bcrypt.hash(password, 12);
    await pool.query(
      'UPDATE users SET password_hash = $1, reset_token = NULL, reset_expires = NULL WHERE id = $2',
      [hash, rows[0].id],
    );
    const isDemo = Boolean(banCheck[0]?.is_demo || banCheck[0]?.is_seed);
    if (!isDemo) await revokeAllSessions(rows[0].id).catch((err) => logger.error({ err: (err as Error).message }, 'auth: revoke-all failed'));
    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    logger.error({ err }, 'Reset password error');
    apiError.serverError(res, 'Failed to reset password');
  }
});

// ── PUT /api/auth/update-name (audit F-004) ─────────────────────────────────
// users.full_name is what /api/auth/me returns first, so the account name must
// change with the profile display name. 1–100 characters, no control characters.
router.put('/update-name', requireAuth, async (req: Request, res: Response) => {
  const raw = (req.body as { full_name?: unknown }).full_name;
  const name = typeof raw === 'string' ? raw.normalize('NFC').trim().replace(/\s+/g, ' ') : '';
  if (!name || name.length > 100 || /[\u0000-\u001f\u007f]/.test(name)) {
    apiError.validationError(res, 'Name must be 1 to 100 characters');
    return;
  }
  try {
    const { rows } = await pool.query<{ full_name: string }>(
      'UPDATE users SET full_name = $2 WHERE id = $1 RETURNING full_name', [req.user!.id, name],
    );
    if (!rows.length) { apiError.notFound(res, 'User not found'); return; }
    await invalidateUserCache(req.user!.id);
    res.json({ full_name: rows[0].full_name });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Update name error');
    apiError.serverError(res, 'Could not update your name');
  }
});

// ── PUT /api/auth/change-password ────────────────────────────────────────────

router.put('/change-password', requireAuth, async (req: Request, res: Response) => {
  const { current_password, new_password } = req.body as {
    current_password?: string; new_password?: string;
  };
  if (!current_password || !new_password) {
    apiError.validationError(res, 'Both current and new password are required');
    return;
  }
  {
    const problem = newPasswordProblem(new_password, { email: req.user?.email });
    if (problem) { apiError.validationError(res, problem); return; }
  }

  try {
    const { rows } = await pool.query<{ password_hash: string | null }>(
      'SELECT password_hash FROM users WHERE id = $1',
      [req.user!.id],
    );
    if (!rows[0]?.password_hash) {
      apiError.validationError(res, 'Cannot change password for OAuth accounts');
      return;
    }
    const match = await bcrypt.compare(current_password, rows[0].password_hash);
    if (!match) {
      apiError.validationError(res, 'Current password is incorrect');
      return;
    }
    const hash = await bcrypt.hash(new_password, 12);
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, req.user!.id]);
    await revokeAllSessions(req.user!.id).catch((err) => logger.error({ err: (err as Error).message }, 'auth: revoke-all failed'));
    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    logger.error({ err }, 'Change password error');
    apiError.serverError(res, 'Failed to change password');
  }
});

// ── POST /api/auth/refresh ────────────────────────────────────────────────────

router.post('/refresh', async (req: Request, res: Response) => {
  if (req.demoSession) {
    res.json({ access_token: signDemoAccessToken(req.demoSession.userId, req.demoSession.id), demo: true });
    return;
  }
  const demoTrack1Token = (req.cookies as Record<string, string | undefined> | undefined)?.demo_track1;
  if (demoTrack1Token) {
    try {
      const demoUserId = verifyDemoTrack1Cookie(demoTrack1Token);
      if (process.env.DEMO_ENABLED !== 'true') {
        const { rows } = await pool.query<{ id: string; is_banned: boolean; is_demo: boolean; is_seed: boolean }>(
          'SELECT id, is_banned, is_demo, is_seed FROM users WHERE id = $1',
          [demoUserId],
        );
        if (rows[0] && !rows[0].is_banned && rows[0].is_demo && !rows[0].is_seed) {
          res.json({ access_token: signAccessToken(rows[0].id, true), demo: true, track: 1 });
          return;
        }
      }
    } catch { /* stale selector: clear it and try the real refresh session */ }
    clearDemoTrack1Cookie(res);
  }
  const refreshToken = (req.cookies as Record<string, string | undefined>)?.refresh_token;
  if (!refreshToken) {
    res.status(401).json({ error: 'No refresh token' });
    return;
  }

  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(refreshToken, process.env.JWT_SECRET as string) as jwt.JwtPayload;
  } catch {
    res.status(401).json({ error: 'Invalid or expired refresh token' });
    return;
  }

  if (payload.type !== 'refresh') {
    res.status(401).json({ error: 'Invalid token type' });
    return;
  }

  // The user lookup and the revocation check are independent: run them
  // together rather than one after the other (Sentry N+1, EMPIRE-X-BACKEND-5).
  // Demo-flagged tokens never need the revocation check.
  const [{ rows }, revoked] = await Promise.all([
    pool.query<{ id: string; is_banned: boolean; ban_reason: string | null; is_demo: boolean; is_seed: boolean }>(
      'SELECT id, is_banned, ban_reason, is_demo, is_seed FROM users WHERE id = $1',
      [payload.sub],
    ),
    // The token's own id is checked below, atomically, to catch reuse.
    payload.demo === true ? Promise.resolve(false) : isRevoked(undefined, payload.sub as string, payload.iat, false, typeof payload.fam === 'string' ? payload.fam : undefined),
  ]);
  if (!rows.length) {
    res.status(401).json({ error: 'User not found' });
    return;
  }
  if (blocksSignIn(rows[0])) {
    res.status(403).json({ error: 'Your account has been suspended. Contact support.' });
    return;
  }

  const demoAccount = Boolean(rows[0].is_demo || rows[0].is_seed);
  if (payload.demo === true) {
    // Reject access tokens minted by the retired shared-demo environment.
    if (process.env.DEMO_ENABLED === 'true' || !demoAccount) {
      res.status(401).json({ error: 'Legacy demo credentials are no longer valid. Start a new demo session.', code: 'DEMO_SESSION_REQUIRED' });
      return;
    }
    const accessToken = signToken(payload.sub as string, res, true);
    res.json({ access_token: accessToken, demo: true });
    return;
  }

  if (demoAccount) {
    res.status(401).json({ error: 'Legacy demo credentials are no longer valid. Start a new demo session.', code: 'DEMO_SESSION_REQUIRED' });
    return;
  }

  if (revoked) {
    res.status(401).json({ error: 'Token has been revoked' });
    return;
  }

  // Tokens from before sessions had a family carry their issue time instead.
  const session: RefreshSession = {
    family: typeof payload.fam === 'string' ? payload.fam : uuidv4(),
    authTime: typeof payload.auth_time === 'number' ? payload.auth_time : (payload.iat as number),
  };
  const nowUnix = Math.floor(Date.now() / 1000);
  if (nowUnix - session.authTime > SESSION_ABSOLUTE_LIFETIME_SECONDS) {
    res.status(401).json({ error: 'Your session has ended. Please sign in again.', code: 'SESSION_EXPIRED' });
    return;
  }

  // Rotation (audit NB-079): each refresh token works once, checked and marked
  // in one statement. A token used again later than a lost-answer retry means
  // a copy of it exists elsewhere, so every token of that sign-in is revoked.
  let firstUse: number | null;
  try {
    firstUse = await useTokenIdOnce(payload.jti as string, payload.exp as number);
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'auth: refresh rotation failed');
    res.status(503).json({ error: 'Please try again shortly.' });
    return;
  }
  if (firstUse !== null) {
    if (nowUnix - firstUse > REFRESH_REUSE_GRACE_SECONDS && typeof payload.fam === 'string') {
      await revokeSessionFamily(payload.fam, SESSION_ABSOLUTE_LIFETIME_SECONDS)
        .catch((err) => logger.error({ err: (err as Error).message }, 'auth: session revoke failed'));
      logger.warn({ userId: payload.sub }, 'auth: refresh token reused; session revoked');
      await auditLog({
        actor_id: payload.sub as string, action: 'auth.refresh_token_reused', entity_type: 'user', entity_id: payload.sub as string,
        metadata: { first_used_at: firstUse }, ip_address: req.ip ?? null, user_agent: req.get('user-agent') ?? null,
      }).catch(() => undefined);
    }
    res.status(401).json({ error: 'Token has been revoked' });
    return;
  }

  const accessToken = signToken(payload.sub as string, res, false, session);
  res.json({ access_token: accessToken });
});

// ── POST /api/auth/logout ─────────────────────────────────────────────────────

router.post('/logout', async (req: Request, res: Response) => {
  if (req.demoSession) {
    await pool.query("UPDATE demo_sessions SET status = 'ended', ended_at = NOW() WHERE id = $1 AND status = 'active'", [req.demoSession.id]);
    clearDemoSessionCookie(res);
    clearDemoTrack1Cookie(res);
    res.clearCookie('refresh_token', {
      httpOnly: true,
      path: '/api/auth',
      secure: process.env.NODE_ENV === 'production',
      sameSite: refreshCookieSameSite(),
    });
    res.json({ success: true, demo_ended: true });
    return;
  }
  const refreshToken = (req.cookies as Record<string, string | undefined>)?.refresh_token;
  if (refreshToken) {
    try {
      const payload = jwt.verify(refreshToken, process.env.JWT_SECRET as string) as jwt.JwtPayload;
      if (payload.jti) {
        const { rows } = await pool.query<{ is_demo: boolean; is_seed: boolean }>(
          'SELECT is_demo, is_seed FROM users WHERE id = $1', [payload.sub],
        );
        if (!(payload.demo === true || rows[0]?.is_demo || rows[0]?.is_seed)) {
          await revokeToken(payload.jti, payload.exp as number);
        }
      }
    } catch { /* already expired */ }
  }
  res.clearCookie('refresh_token', {
    httpOnly: true,
    path: '/api/auth',
    secure: process.env.NODE_ENV === 'production',
    sameSite: refreshCookieSameSite(),
  });
  clearDemoTrack1Cookie(res);
  res.json({ success: true });
});

// ── POST /api/auth/logout-all ─────────────────────────────────────────────────

router.post('/logout-all', requireAuth, async (req: Request, res: Response) => {
  const refreshToken = (req.cookies as Record<string, string | undefined>)?.refresh_token;
  if (refreshToken) {
    try {
      const payload = jwt.verify(refreshToken, process.env.JWT_SECRET as string) as jwt.JwtPayload;
      if (payload.jti) await revokeToken(payload.jti, payload.exp as number);
    } catch { /* ignore */ }
  }

  await revokeAllSessions(req.user!.id).catch((err) => logger.error({ err: (err as Error).message }, 'auth: revoke-all failed'));

  res.clearCookie('refresh_token', {
    httpOnly: true,
    path: '/api/auth',
    secure: process.env.NODE_ENV === 'production',
    sameSite: refreshCookieSameSite(),
  });
  clearDemoTrack1Cookie(res);
  res.json({ success: true });
});

module.exports = router;
