/**
 * lib/authSecurityStore.ts — durable state for sign-in security controls.
 *
 * OTP attempt limits, login lockout and refresh-token revocation used to live
 * only in Redis, and silently stopped working whenever Redis was unavailable
 * (production /health has reported "connecting"). They now live in Postgres
 * (`auth_security_state`, migrate60), which is always there. These paths run a
 * few times per user session, so the extra query is cheap. Redis keeps a copy
 * of revocations so the per-request access-token check in middleware/auth.ts
 * stays fast.
 *
 * Every row expires; the `auth-state-cleanup` scheduled job deletes old rows.
 */
import pool from '../db/pool';
import logger from './logger';
import { getRedis } from './redis';
import type { Redis as RedisClient } from 'ioredis';

const SEVEN_DAYS = 7 * 24 * 60 * 60;

/** Adds one to a counter that resets after `ttlSeconds`; returns the new count. */
export async function incrementCounter(key: string, ttlSeconds: number): Promise<number> {
  const { rows } = await pool.query<{ count: string }>(
    `INSERT INTO auth_security_state (key, count, expires_at)
     VALUES ($1, 1, NOW() + make_interval(secs => $2))
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN auth_security_state.expires_at <= NOW() THEN 1 ELSE auth_security_state.count + 1 END,
       expires_at = CASE WHEN auth_security_state.expires_at <= NOW() THEN EXCLUDED.expires_at ELSE auth_security_state.expires_at END
     RETURNING count`,
    [key, ttlSeconds],
  );
  return Number(rows[0].count);
}

/** Stores `value` under `key` for `ttlSeconds`. */
export async function setValue(key: string, value: number, ttlSeconds: number): Promise<void> {
  await pool.query(
    `INSERT INTO auth_security_state (key, count, expires_at)
     VALUES ($1, $2, NOW() + make_interval(secs => $3))
     ON CONFLICT (key) DO UPDATE SET count = EXCLUDED.count, expires_at = EXCLUDED.expires_at`,
    [key, value, ttlSeconds],
  );
}

/** The value under `key`, or null when it is missing or expired. */
export async function getValue(key: string): Promise<number | null> {
  const { rows } = await pool.query<{ count: string }>(
    'SELECT count FROM auth_security_state WHERE key = $1 AND expires_at > NOW()',
    [key],
  );
  return rows.length ? Number(rows[0].count) : null;
}

/**
 * Removes `key` and says whether it was there and unexpired, in one statement,
 * so a single-use value (a sign-in nonce) cannot be used twice at once.
 */
export async function takeValue(key: string): Promise<boolean> {
  const { rows } = await pool.query<{ live: boolean }>(
    'DELETE FROM auth_security_state WHERE key = $1 RETURNING expires_at > NOW() AS live',
    [key],
  );
  return rows.length > 0 && rows[0].live === true;
}

export async function clearValue(key: string): Promise<void> {
  await pool.query('DELETE FROM auth_security_state WHERE key = $1', [key]);
}

/** Best-effort copy to Redis for the fast access-token check. */
async function mirrorToRedis(key: string, ttlSeconds: number, value: string): Promise<void> {
  const redis = getRedis();
  if (redis.isNoOp) return;
  try {
    await (redis as RedisClient).setex(key, ttlSeconds, value);
  } catch {
    logger.warn({ key: key.split(':')[0] }, 'auth: Redis copy of a revocation failed; Postgres still holds it');
  }
}

/** Revokes one refresh token until it would have expired anyway. */
export async function revokeTokenId(jti: string, expiresAtUnix: number): Promise<void> {
  const ttl = Math.max(1, Math.ceil(expiresAtUnix - Date.now() / 1000));
  await setValue(`revoked:${jti}`, 1, ttl);
  await mirrorToRedis(`revoked:${jti}`, ttl, '1');
}

/**
 * Marks a refresh token as used, in one statement, so two requests with the
 * same token cannot both rotate it (audit NB-079). Returns null for the first
 * use, else the unix time of the first use (or of its revocation at logout).
 */
export async function useTokenIdOnce(jti: string, expiresAtUnix: number): Promise<number | null> {
  const now = Math.floor(Date.now() / 1000);
  const ttl = Math.max(1, Math.ceil(expiresAtUnix - now));
  const { rows } = await pool.query<{ inserted: boolean; count: string }>(
    `INSERT INTO auth_security_state (key, count, expires_at)
     VALUES ($1, $2, NOW() + make_interval(secs => $3))
     ON CONFLICT (key) DO UPDATE SET key = auth_security_state.key
     RETURNING (xmax = 0) AS inserted, count`,
    [`revoked:${jti}`, now, ttl],
  );
  await mirrorToRedis(`revoked:${jti}`, ttl, '1');
  if (rows[0]?.inserted) return null;
  const first = Number(rows[0]?.count);
  // Logout stores 1, not a time: treat it as long ago.
  return Number.isFinite(first) && first > 1 ? first : 0;
}

/** Revokes one sign-in session (every token rotated from one sign-in). */
export async function revokeSessionFamily(family: string, ttlSeconds: number): Promise<void> {
  await setValue(`revoked_family:${family}`, 1, ttlSeconds);
}

/** Revokes every token issued to the user before now (logout-all, password change, deletion). */
export async function revokeAllSessions(userId: string): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  await setValue(`revoke_before:${userId}`, now, SEVEN_DAYS);
  await mirrorToRedis(`revoke_before:${userId}`, SEVEN_DAYS, String(now));
}

/**
 * True when the token was revoked by id or issued before a revoke-all.
 * One query for both keys: this runs on every token refresh, and two
 * back-to-back lookups on the same table showed up in Sentry as an N+1
 * (EMPIRE-X-BACKEND-5).
 */
export async function isTokenRevoked(jti: string | undefined, userId: string | undefined, issuedAtUnix: number | undefined, family?: string): Promise<boolean> {
  const revokedKey = jti ? `revoked:${jti}` : null;
  const beforeKey = userId && issuedAtUnix !== undefined ? `revoke_before:${userId}` : null;
  const familyKey = family ? `revoked_family:${family}` : null;
  const keys = [revokedKey, beforeKey, familyKey].filter((k): k is string => k !== null);
  if (!keys.length) return false;
  const { rows } = await pool.query<{ key: string; count: string }>(
    'SELECT key, count FROM auth_security_state WHERE key = ANY($1::text[]) AND expires_at > NOW()',
    [keys],
  );
  if (revokedKey && rows.some((r) => r.key === revokedKey)) return true;
  if (familyKey && rows.some((r) => r.key === familyKey)) return true;
  const before = beforeKey ? rows.find((r) => r.key === beforeKey) : undefined;
  return before !== undefined && issuedAtUnix! < Number(before.count);
}

/** Deletes expired rows; run by the auth-state-cleanup scheduled job. */
export async function deleteExpiredAuthState(): Promise<{ deleted: number }> {
  const { rowCount } = await pool.query('DELETE FROM auth_security_state WHERE expires_at <= NOW()');
  return { deleted: rowCount ?? 0 };
}
