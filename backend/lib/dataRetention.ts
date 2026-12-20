/**
 * lib/dataRetention.ts — the daily `data-retention` job (audits NB-089, NB-218).
 *
 * The retention schedule (docs/legal/PRIVACY_POLICY.md §9, accepted by the
 * owner in DECISIONS.md, 2026-12-09 Part G) keeps security and admin audit logs
 * and internal events for 1 year, and error reports for up to 90 days. Nothing
 * deleted them, so they grew without end. This job deletes rows past their
 * period, a batch at a time so no statement holds locks for long:
 *
 *   audit_logs        created_at   older than AUDIT_LOG_RETENTION_DAYS (365),
 *                                  except rows about an account under an
 *                                  active evidence hold (target_type 'user')
 *   telemetry_events  created_at   older than TELEMETRY_RETENTION_DAYS (365)
 *   error_events      last_seen_at older than ERROR_EVENT_RETENTION_DAYS (90)
 *   webhook_events    processed_at older than WEBHOOK_EVENT_RETENTION_DAYS (90);
 *                                  only payment-event ids for duplicate checks,
 *                                  and providers stop retrying after days
 *
 * Each run deletes at most RETENTION_MAX_ROUNDS x RETENTION_BATCH rows per
 * table; a backlog is cleared over several days. The run itself is
 * audit-logged when it deleted anything.
 */
import type { PoolClient } from 'pg';
import pool from '../db/pool';
import logger from './logger';
import { auditLog } from './auditLogger';

type Queryable = Pick<PoolClient, 'query'>;

export const AUDIT_LOG_RETENTION_DAYS = 365;
export const TELEMETRY_RETENTION_DAYS = 365;
export const ERROR_EVENT_RETENTION_DAYS = 90;
export const WEBHOOK_EVENT_RETENTION_DAYS = 90;
export const RETENTION_BATCH = 5000;
export const RETENTION_MAX_ROUNDS = 20;

export interface DataRetentionResult {
  audit_logs: number;
  telemetry_events: number;
  error_events: number;
  webhook_events: number;
}

interface Rule {
  table: keyof DataRetentionResult;
  /** WHERE clause; $1 is the number of days. Uses the alias t. */
  where: string;
  days: number;
}

const RULES: Rule[] = [
  {
    table: 'audit_logs',
    days: AUDIT_LOG_RETENTION_DAYS,
    where: `t.created_at < NOW() - make_interval(days => $1)
      AND NOT EXISTS (SELECT 1 FROM evidence_holds h
                       WHERE h.target_type = 'user' AND h.target_id::text = t.actor_id
                         AND h.released_at IS NULL AND h.hold_until > NOW())`,
  },
  { table: 'telemetry_events', days: TELEMETRY_RETENTION_DAYS, where: 't.created_at < NOW() - make_interval(days => $1)' },
  { table: 'error_events', days: ERROR_EVENT_RETENTION_DAYS, where: 't.last_seen_at < NOW() - make_interval(days => $1)' },
  { table: 'webhook_events', days: WEBHOOK_EVENT_RETENTION_DAYS, where: 't.processed_at < NOW() - make_interval(days => $1)' },
];

async function prune(db: Queryable, rule: Rule): Promise<number> {
  // ctid batches: no table here needs an id index for this, and each statement stays short.
  const sql = `DELETE FROM ${rule.table} WHERE ctid = ANY (ARRAY(
                 SELECT t.ctid FROM ${rule.table} t WHERE ${rule.where} LIMIT ${RETENTION_BATCH}))`;
  let total = 0;
  for (let round = 0; round < RETENTION_MAX_ROUNDS; round++) {
    const { rowCount } = await db.query(sql, [rule.days]);
    total += rowCount ?? 0;
    if ((rowCount ?? 0) < RETENTION_BATCH) break;
  }
  return total;
}

/** Daily job: deletes log rows past their retention period. A missing table is skipped. */
export async function runDataRetention(db: Queryable = pool): Promise<DataRetentionResult> {
  const result: DataRetentionResult = { audit_logs: 0, telemetry_events: 0, error_events: 0, webhook_events: 0 };
  for (const rule of RULES) {
    try {
      result[rule.table] = await prune(db, rule);
    } catch (err) {
      if ((err as { code?: string }).code === '42P01') continue; // table not created in this database
      throw err;
    }
  }
  const deleted = Object.values(result).reduce((a, b) => a + b, 0);
  if (deleted > 0) {
    logger.info({ ...result }, 'data retention: rows past their retention period deleted');
    await auditLog({
      actor_id: null, actor_email: null, action: 'data_retention.purge', entity_type: 'retention', entity_id: null,
      metadata: { ...result },
    });
  }
  return result;
}
