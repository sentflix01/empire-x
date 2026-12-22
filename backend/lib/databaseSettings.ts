/**
 * lib/databaseSettings.ts — are the settings db/pool.ts asks for really in force?
 * (audit NB-311)
 *
 * The pool asks for a 10-second statement timeout and a search_path when it
 * connects. A transaction pooler (Supabase port 6543) can drop those requests;
 * the timeout then has to be set on the database role instead
 * (docs/operations/DEPLOYMENT.md, "Statement timeout"). This reads what a normal
 * query really gets, warns once at start-up and shows it to admins in System Health.
 */
import type { Pool } from 'pg';
import logger from './logger';

export const MAX_STATEMENT_TIMEOUT_MS = 60_000;
let statementTimeout = 'not checked';

export const statementTimeoutStatus = (): string => statementTimeout;

export async function checkDatabaseSettings(pool: Pick<Pool, 'query'>, schema = process.env.DATABASE_SCHEMA ?? 'public'): Promise<string[]> {
  const warnings: string[] = [];
  try {
    const { rows: [row] } = await pool.query(
      "SELECT (SELECT setting::int FROM pg_settings WHERE name = 'statement_timeout') AS ms, current_setting('statement_timeout') AS shown, current_schema() AS schema",
    );
    const ms = Number(row.ms);
    statementTimeout = ms === 0 ? 'none' : String(row.shown);
    if (ms === 0 || ms > MAX_STATEMENT_TIMEOUT_MS) {
      warnings.push(`Database statement timeout is ${statementTimeout}, not the 10 seconds this server asks for: one slow query can hold a connection. Set it on the database role (docs/operations/DEPLOYMENT.md, "Statement timeout").`);
    }
    if (row.schema !== schema) warnings.push(`Database schema in use is ${row.schema ?? 'none'}, expected ${schema}: the pooler ignored search_path.`);
  } catch (err) {
    statementTimeout = 'not checked';
    logger.warn({ err: (err as Error).message }, 'Could not check the database settings');
  }
  warnings.forEach((w) => logger.warn(w));
  return warnings;
}
