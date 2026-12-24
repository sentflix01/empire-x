/**
 * One account at a time may use up a plan limit (websites, products). The
 * limit is counted first and the row is written after, so two requests sent
 * together could both pass (audit 23 Dec 2026).
 *
 * The lock is a Postgres transaction-level advisory lock, so it holds across
 * servers and works behind a transaction pooler. The work inside uses other
 * connections, so only a few locks are open at once on each server: otherwise
 * waiting requests could hold every connection of the pool.
 */
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import pool from '../db/pool';
import logger from './logger';

const MAX_OPEN = 2; // The pool has 5 connections by default (db/pool.ts).
let open = 0;
const waiting: Array<() => void> = [];

async function enter(): Promise<void> {
  if (open < MAX_OPEN) { open++; return; }
  await new Promise<void>((resolve) => waiting.push(resolve)); // the slot is handed over
}
function leave(): void {
  const next = waiting.shift();
  if (next) next(); else open--;
}

export async function withPlanLock<T>(ownerId: string, work: () => Promise<T>): Promise<T> {
  await enter();
  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SET LOCAL lock_timeout = '10s'`);
      await client.query(`SELECT pg_advisory_xact_lock(hashtextextended('plan:' || $1::text, 0))`, [ownerId]);
      return await work();
    } finally {
      await client.query('ROLLBACK').catch(() => undefined); // only releases the lock
      client.release();
    }
  } finally { leave(); }
}

/** Runs a route under the signed-in account's plan lock when `needed` says the request can use up a limit. */
export function planLocked(needed: (req: Request) => boolean, handler: (req: Request, res: Response) => Promise<void>): RequestHandler {
  return async (req: Request, res: Response, _next: NextFunction) => {
    if (!needed(req)) { await handler(req, res); return; }
    try {
      await withPlanLock(req.user!.id, () => handler(req, res));
    } catch (err) {
      logger.error({ err: (err as Error).message }, 'Plan lock failed');
      if (!res.headersSent) res.status(503).json({ error: 'busy', message: 'Another change is still being saved. Please try again.' });
    }
  };
}
