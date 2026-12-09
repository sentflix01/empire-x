/**
 * lib/health.ts — liveness, readiness and status endpoints (audit NB-049).
 *
 *   GET /livez   process is up and serving HTTP. No database or Redis call,
 *                so a database blip does not make Render restart a healthy
 *                instance. Render's healthCheckPath.
 *   GET /readyz  can serve traffic: database answers SELECT 1 and, when
 *                REDIS_URL is set, Redis is connected. 503 otherwise.
 *   GET /health  backward-compatible status (uptime monitors, CI, smoke test,
 *                admin dashboards). Anyone sees status, version and the
 *                database/Redis state; the AI, email and storage providers are
 *                shown only to admins.
 */
import type { Request, Response, RequestHandler } from 'express';

interface QueryablePool { query(sql: string): Promise<unknown> }
interface RedisLike { isNoOp?: boolean; status?: string }

export interface HealthDeps {
  pool: QueryablePool;
  getRedis: () => RedisLike;
  version: string;
  /** Provider names, shown to admins only. */
  providerDetails: () => Record<string, string>;
  /** Whether the caller is a signed-in admin (req.user set by optionalAuth). */
  isAdmin: (req: Request) => boolean;
  /** Database check time limit; a hung connection must not hang the probe. */
  databaseTimeoutMs?: number;
}

function redisStatus(redis: RedisLike): 'not configured' | 'connected' | string {
  // Connection status only — avoids a live Redis command on every ping
  // (1,440 commands a day from the keep-alive pings alone).
  if (redis.isNoOp) return 'not configured';
  const status = redis.status;
  return status === 'ready' || status === 'connect' ? 'connected' : status ?? 'unknown';
}

async function databaseStatus(pool: QueryablePool, timeoutMs: number): Promise<'connected' | 'error'> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      pool.query('SELECT 1'),
      new Promise((_resolve, reject) => { timer = setTimeout(() => reject(new Error('database check timed out')), timeoutMs); }),
    ]);
    return 'connected';
  } catch {
    return 'error';
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function livez(_req: Request, res: Response): void {
  res.set('Cache-Control', 'no-store');
  res.json({ status: 'ok' });
}

export function buildReadyz(deps: HealthDeps): RequestHandler {
  return async (_req, res) => {
    const database = await databaseStatus(deps.pool, deps.databaseTimeoutMs ?? 3000);
    const redis = redisStatus(deps.getRedis());
    const ready = database === 'connected' && (redis === 'connected' || redis === 'not configured');
    res.set('Cache-Control', 'no-store');
    res.status(ready ? 200 : 503).json({
      status: ready ? 'ok' : 'unavailable',
      checks: { database, redis },
    });
  };
}

export function buildHealth(deps: HealthDeps): RequestHandler {
  return async (req, res) => {
    const database = await databaseStatus(deps.pool, deps.databaseTimeoutMs ?? 3000);
    const ok = database === 'connected';
    res.set('Cache-Control', 'no-store');
    res.status(ok ? 200 : 503).json({
      status: ok ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      version: deps.version,
      services: {
        database,
        redis: redisStatus(deps.getRedis()),
        ...(deps.isAdmin(req) ? deps.providerDetails() : {}),
      },
    });
  };
}
