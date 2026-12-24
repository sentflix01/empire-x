/**
 * middleware/auth.ts — JWT authentication middleware
 *
 * - requireAuth:          verifies Bearer JWT, checks Redis revocation, attaches req.user
 * - optionalAuth:         same but does not reject on missing/invalid token
 *
 * Minimum age (decision 2026-12-09 "App batch", part 1): a real account with
 * no confirmed age gets 403 AGE_CONFIRMATION_REQUIRED from requireAuth except
 * on the few routes in AGE_PENDING_ALLOWED, and is a guest to optionalAuth.
 * An account restricted as under 18 gets 403 AGE_RESTRICTED except on
 * AGE_RESTRICTED_ALLOWED (see its data, export it, delete it).
 *
 * Status codes: 401 only for problems with the token or account (missing,
 * invalid, expired, revoked, user not found); 403 for a banned account; 503
 * AUTH_UNAVAILABLE when the user lookup itself fails (e.g. Postgres down), so
 * the web app does not mistake an outage for an ended session.
 * - requireAdmin:         enforces role === 'admin' after requireAuth
 * - invalidateUserCache:  evict a user from the 60s Redis cache (call on ban/unban/role-change)
 *
 * Performance: getCachedUser() uses a two-layer cache:
 *   1. In-process Map (30s TTL) — zero Redis commands for repeat requests within the same pod
 *   2. Redis (60s TTL) — shared across pods, eliminates DB queries
 * At 10K req/s this eliminates the vast majority of Redis + DB round-trips for auth.
 *
 * Similarly, isTokenRevoked() uses an in-process negative cache (10s TTL) so
 * the "is this token revoked?" Redis round-trip only happens at most once per
 * 10 seconds per unique JTI, not on every single request.
 */
import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import pool, { getCurrentDatabaseContext } from '../db/pool';
import { DEMO_SESSION_AUDIENCE } from './demoEnvironment';
import { getRedis, withoutRedis } from '../lib/redis';
import logger from '../lib/logger';
import type { AuthUser } from '../lib/types';
import { adminMfaRequired } from '../lib/adminMfa';
import { isTokenRevoked as storeIsTokenRevoked } from '../lib/authSecurityStore';
import type { Redis as RedisClient } from 'ioredis';

const USER_CACHE_TTL = 60;         // Redis TTL in seconds
const USER_LOCAL_TTL = 30_000;     // In-process TTL in ms (30s)
const REVOKE_LOCAL_TTL = 10_000;   // In-process negative-cache TTL in ms (10s)

/** ban_reason set when a person's date of birth shows they are under 18. */
export const UNDER_AGE_BAN_REASON = 'under_minimum_age';

// ── In-process caches (per pod, no Redis commands) ────────────────────────────

interface LocalEntry<T> { value: T; expiresAt: number; }

// user cache: userId → AuthUser
const localUserCache = new Map<string, LocalEntry<AuthUser | null>>();
// revocation negative cache: jti → boolean (false = not revoked, confirmed within last 10s)
const localRevocationCache = new Map<string, LocalEntry<boolean>>();

function localGet<T>(map: Map<string, LocalEntry<T>>, key: string): T | undefined {
  const entry = map.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) { map.delete(key); return undefined; }
  return entry.value;
}

function localSet<T>(map: Map<string, LocalEntry<T>>, key: string, value: T, ttlMs: number): void {
  map.set(key, { value, expiresAt: Date.now() + ttlMs });
  // Evict if the map grows too large (safety cap at 5 000 entries)
  if (map.size > 5_000) {
    const firstKey = map.keys().next().value;
    if (firstKey !== undefined) map.delete(firstKey);
  }
}

// ── User cache ────────────────────────────────────────────────────────────────

async function getCachedUser(userId: string, demoAccount = false): Promise<AuthUser | null> {
  const context = getCurrentDatabaseContext();
  const cacheKey = `${context.environment}:${context.demoSessionId ?? ''}:${userId}`;
  // 1. In-process cache (no Redis round-trip)
  const localHit = localGet(localUserCache, cacheKey);
  if (localHit !== undefined) return localHit;

  const redis = demoAccount || context.environment === 'demo' ? null : getRedis();

  // 2. Redis cache
  if (redis && !redis.isNoOp) {
    try {
      const cached = await (redis as RedisClient).get(`user:${userId}`);
      if (cached) {
        const user = JSON.parse(cached) as AuthUser;
        localSet(localUserCache, cacheKey, user, USER_LOCAL_TTL);
        return user;
      }
    } catch (err) {
      logger.warn({ err: (err as Error).message, userId }, 'auth: Redis user cache read failed');
    }
  }

  // 3. Database
  const { rows } = await pool.query<AuthUser>(
    `SELECT id, email, role, is_banned, (is_demo OR is_seed) AS is_demo,
            EXISTS (SELECT 1 FROM user_mfa m WHERE m.user_id = users.id AND m.enabled_at IS NOT NULL) AS mfa_enabled,
            (age_confirmed_at IS NULL AND NOT (is_demo OR is_seed)) AS needs_age_confirmation,
            (is_banned AND ban_reason IS NOT DISTINCT FROM '${UNDER_AGE_BAN_REASON}') AS age_restricted
       FROM users WHERE id = $1`,
    [userId],
  );
  const user = rows[0] ?? null;

  localSet(localUserCache, cacheKey, user, USER_LOCAL_TTL);

  if (user && !user.is_demo && redis && !redis.isNoOp) {
    (redis as RedisClient)
      .setex(`user:${userId}`, USER_CACHE_TTL, JSON.stringify(user))
      .catch((err: Error) =>
        logger.warn({ err: err.message, userId }, 'auth: Redis user cache write failed'),
      );
  }

  return user;
}

export async function invalidateUserCache(userId: string): Promise<void> {
  const context = getCurrentDatabaseContext();
  // Always evict from in-process cache immediately
  localUserCache.delete(`${context.environment}:${context.demoSessionId ?? ''}:${userId}`);

  if (context.environment === 'demo') return;

  const redis = getRedis();
  if (redis.isNoOp) return;
  try {
    await (redis as RedisClient).del(`user:${userId}`);
    logger.debug({ userId }, 'auth: user cache evicted');
  } catch (err) {
    logger.warn({ err: (err as Error).message, userId }, 'auth: user cache eviction failed');
  }
}

// ── JWT revocation check ──────────────────────────────────────────────────────

async function isTokenRevoked(
  jti: string | undefined,
  userId: string | undefined,
  iat: number | undefined,
): Promise<boolean> {
  // In-process negative cache: if we confirmed this JTI is NOT revoked within
  // the last 10s, skip the Redis round-trip entirely.
  if (jti) {
    const localResult = localGet(localRevocationCache, jti);
    if (localResult !== undefined) return localResult; // cached answer (true or false)
  }

  const redis = getRedis();
  if (redis.isNoOp) return revokedInPostgres(jti, userId, iat);
  try {
    if (jti) {
      const revoked = await (redis as RedisClient).get(`revoked:${jti}`);
      if (revoked === '1') {
        localSet(localRevocationCache, jti, true, REVOKE_LOCAL_TTL);
        return true;
      }
    }
    if (userId && iat !== undefined) {
      const revokeBefore = await (redis as RedisClient).get(`revoke_before:${userId}`);
      if (revokeBefore && iat < parseInt(revokeBefore, 10)) {
        if (jti) localSet(localRevocationCache, jti, true, REVOKE_LOCAL_TTL);
        return true;
      }
    }
    // Not revoked — cache the negative result so we skip Redis for the next 10s
    if (jti) localSet(localRevocationCache, jti, false, REVOKE_LOCAL_TTL);
    return false;
  } catch {
    // Redis failed: Postgres holds every revocation, so ask it instead of
    // letting a revoked token through (audit F-018).
    return revokedInPostgres(jti, userId, iat);
  }
}

/**
 * Revocation check against Postgres (lib/authSecurityStore), used when Redis is
 * absent or failing. Answers are cached in-process like the Redis path. If
 * Postgres also fails, the request is let through and logged: the database
 * being down fails the request anyway.
 */
async function revokedInPostgres(jti: string | undefined, userId: string | undefined, iat: number | undefined): Promise<boolean> {
  try {
    const revoked = await storeIsTokenRevoked(jti, userId, iat);
    if (jti) localSet(localRevocationCache, jti, revoked, REVOKE_LOCAL_TTL);
    return revoked;
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'auth: revocation check failed in Redis and Postgres; allowing request');
    return false;
  }
}

// ── Minimum-age gate (decision 2026-12-09 "App batch", part 1) ───────────────

/**
 * Requests a signed-in person may still make before confirming their age:
 * read their account (GET /me), confirm, download their data, delete the
 * account and sign out. Everything else answers 403 AGE_CONFIRMATION_REQUIRED.
 * Refresh and logout do not use requireAuth, so they are never gated.
 */
const AGE_PENDING_ALLOWED = new Set([
  'GET /api/auth/me',
  'POST /api/auth/confirm-age',
  'GET /api/auth/me/export',
  'GET /api/auth/me/deletion-summary',
  'DELETE /api/auth/me',
  'POST /api/auth/logout-all',
]);

/**
 * A person whose date of birth showed they are under 18 is restricted
 * (banned with UNDER_AGE_BAN_REASON). They may still see that state, take
 * their data and delete the account; nothing else.
 */
const AGE_RESTRICTED_ALLOWED = new Set([
  'GET /api/auth/me',
  'GET /api/auth/me/export',
  'GET /api/auth/me/deletion-summary',
  'DELETE /api/auth/me',
  'POST /api/auth/logout-all',
]);

function requestKey(req: Request): string {
  const path = (req.originalUrl || req.url || '').split('?')[0].replace(/\/+$/, '') || '/';
  return `${req.method.toUpperCase()} ${path}`;
}

/** True when a signed-in person may make this request before confirming their age. */
export function allowedBeforeAgeConfirmation(req: Request): boolean {
  return AGE_PENDING_ALLOWED.has(requestKey(req));
}

/** True when an age-restricted person may make this request. */
export function allowedWhileAgeRestricted(req: Request): boolean {
  return AGE_RESTRICTED_ALLOWED.has(requestKey(req));
}

// ── Middleware ────────────────────────────────────────────────────────────────

/**
 * Verify a Bearer JWT and enforce that it is an ACCESS token.
 *
 * Security: refresh tokens carry type='refresh' and live for 7 days. They are
 * only ever sent by browsers inside the HttpOnly /api/auth cookie. Accepting
 * them as Bearer credentials would turn a leaked refresh cookie into a
 * week-long session, defeating the 15-minute access-token design.
 */
function verifyAccessToken(
  token: string,
  demoSession?: { id: string; userId: string },
): jwt.JwtPayload {
  let payload: jwt.JwtPayload;
  if (demoSession) {
    const secret = process.env.DEMO_SESSION_SECRET;
    if (!secret || secret === process.env.JWT_SECRET) throw new jwt.JsonWebTokenError('invalid demo secret');
    payload = jwt.verify(token, secret, { audience: DEMO_SESSION_AUDIENCE }) as jwt.JwtPayload;
    if (payload.environment !== 'demo' || payload.sid !== demoSession.id || payload.sub !== demoSession.userId) {
      throw new jwt.JsonWebTokenError('demo token does not match the active demo session');
    }
  } else {
    payload = jwt.verify(token, process.env.JWT_SECRET as string) as jwt.JwtPayload;
    if (payload.environment === 'demo') throw new jwt.JsonWebTokenError('demo token requires an active demo session');
  }
  if (payload.type !== 'access') {
    throw new jwt.JsonWebTokenError('invalid token type');
  }
  return payload;
}

/**
 * Auth failures use the documented error shape (audit F-007):
 * { error, code, request_id }. The message text is unchanged.
 */
function authError(res: Response, status: 401 | 403 | 503, code: string, message: string): void {
  const body: Record<string, unknown> = { error: message, code };
  const requestId = (res.req as Request & { requestId?: string } | undefined)?.requestId;
  if (requestId) body.request_id = requestId;
  res.status(status).json(body);
}

/**
 * True for a problem with the token itself (bad signature, malformed, wrong
 * type, expired, not yet valid). TokenExpiredError and NotBeforeError are
 * subclasses of JsonWebTokenError.
 */
function isTokenError(err: unknown): boolean {
  return err instanceof jwt.JsonWebTokenError;
}

/**
 * Anything else that fails while authenticating (Postgres out of connections,
 * a dropped connection, ...) is our fault, not the caller's: answer 503 so the
 * web app retries instead of treating it as an ended session and signing the
 * person out with a 401.
 */
function authUnavailable(res: Response, err: unknown, where: 'requireAuth' | 'optionalAuth'): void {
  const e = err as (Error & { code?: string }) | undefined;
  const requestId = (res.req as Request & { requestId?: string } | undefined)?.requestId;
  logger.error(
    { err: e?.message, name: e?.name, code: e?.code, request_id: requestId, where },
    'auth: user lookup failed; answering 503',
  );
  authError(res, 503, 'AUTH_UNAVAILABLE', 'Sign-in check is temporarily unavailable. Try again shortly.');
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  let user: AuthUser | null;
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      authError(res, 401, 'UNAUTHORIZED', 'Authentication required');
      return;
    }

    const payload = verifyAccessToken(header.slice(7), req.demoSession);
    const isDemo = payload.demo === true || Boolean(req.demoSession);

    if (!isDemo && await isTokenRevoked(payload.jti, payload.sub, payload.iat)) {
      authError(res, 401, 'TOKEN_REVOKED', 'Token has been revoked');
      return;
    }

    user = await getCachedUser(payload.sub as string, isDemo);
  } catch (err) {
    if ((err as Error)?.name === 'TokenExpiredError') {
      authError(res, 401, 'TOKEN_EXPIRED', 'Token expired');
      return;
    }
    if (isTokenError(err)) {
      authError(res, 401, 'INVALID_TOKEN', 'Invalid token');
      return;
    }
    authUnavailable(res, err, 'requireAuth');
    return;
  }

  if (!user) {
    authError(res, 401, 'USER_NOT_FOUND', 'User not found');
    return;
  }
  if (user.is_banned) {
    if (user.age_restricted) {
      if (!allowedWhileAgeRestricted(req)) {
        authError(res, 403, 'AGE_RESTRICTED', 'You need to be 18 or older to use Nodbusiness. You can still download your data or delete your account.');
        return;
      }
    } else {
      authError(res, 403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended. Contact support.');
      return;
    }
  } else if (user.needs_age_confirmation && !user.is_demo && !req.demoSession && !allowedBeforeAgeConfirmation(req)) {
    authError(res, 403, 'AGE_CONFIRMATION_REQUIRED', 'Confirm your date of birth to continue.');
    return;
  }

  // next() runs outside the try so an error thrown downstream is never
  // reported as an authentication failure.
  req.user = user;
  if (user.is_demo) withoutRedis(next);
  else next();
}

/**
 * Attaches req.user when a valid token is sent; continues as a guest when no
 * token, an invalid/expired/revoked token, or a banned user is presented.
 * An infrastructure failure answers 503 rather than silently downgrading a
 * signed-in person to a guest (decision 2026-11-12 in project-brain/DECISIONS.md).
 */
export async function optionalAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    if (req.demoSession) {
      withoutRedis(next);
      return;
    }
    req.user = null;
    withoutRedis(next);
    return;
  }

  let user: AuthUser | null = null;
  try {
    const payload = verifyAccessToken(header.slice(7), req.demoSession);
    const isDemo = payload.demo === true || Boolean(req.demoSession);
    if (isDemo || !(await isTokenRevoked(payload.jti, payload.sub, payload.iat))) {
      const found = await getCachedUser(payload.sub as string, isDemo);
      // Until the age is confirmed the person is treated as a guest here, so
      // optional-auth routes do not personalise for an unconfirmed account.
      const ageGated = Boolean(found?.needs_age_confirmation && !found.is_demo && !isDemo);
      user = found && !found.is_banned && !ageGated ? found : null;
    }
  } catch (err) {
    if (!isTokenError(err)) {
      authUnavailable(res, err, 'optionalAuth');
      return;
    }
    user = null;
  }

  req.user = user;
  if (!user || user.is_demo) withoutRedis(next);
  else next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    authError(res, 403, 'ADMIN_REQUIRED', 'Admin access required');
    return;
  }
  // Admins must use two-factor sign-in (audit F-017); they set it up in Settings.
  if (adminMfaRequired() && !req.user.mfa_enabled) {
    authError(res, 403, 'MFA_SETUP_REQUIRED', 'Turn on two-factor sign-in in Settings to use admin tools.');
    return;
  }
  next();
}

export { verifyAccessToken };

module.exports = {
  requireAuth, optionalAuth, requireAdmin, invalidateUserCache, verifyAccessToken,
  UNDER_AGE_BAN_REASON, allowedBeforeAgeConfirmation, allowedWhileAgeRestricted,
};
