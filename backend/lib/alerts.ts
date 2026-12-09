/**
 * lib/alerts.ts — Threshold evaluator making docs/operations/MONITORING.md real.
 *
 * Pure evaluate(inputs) is unit-tested; assembleInputs(pool) gathers live
 * values (error rate, payment success, backup freshness, redis reachability).
 * dispatchAlerts() pages SEV1 alerts to the first admin on Telegram, at most
 * once per alert key per ALERT_REPEAT_MINUTES. runAlertChecks() does all three
 * and runs every 15 minutes from the scheduled-jobs workflow (job
 * `alert-checks`, audit NB-055), so alerts no longer depend on an admin
 * opening the DevOps page; the DevOps health summary uses the same dispatch.
 */
import { getRedis } from './redis';
import type { Redis as RedisClient } from 'ioredis';
import logger from './logger';
import { recordEvent } from './telemetry';

/** The same alert is sent again only after this long while it stays active. */
export const ALERT_REPEAT_MINUTES = 60;

export interface AlertInput {
  errorsLastHour: number;
  paymentAttempts24h: number;
  paymentFailures24h: number;
  lastBackupAt: string | Date | null;
  redisConfigured: boolean;
}
export interface Alert { key: string; severity: 'SEV1'|'SEV2'|'SEV3'; message: string }

export function evaluate(i: AlertInput): Alert[] {
  const out: Alert[] = [];
  if (i.errorsLastHour >= 100) out.push({ key: 'error_spike', severity: 'SEV1', message: `${i.errorsLastHour} errors in the last hour — platform-wide incident suspected` });
  else if (i.errorsLastHour >= 50) out.push({ key: 'error_spike', severity: 'SEV2', message: `${i.errorsLastHour} errors in the last hour (threshold 50)` });

  if (i.paymentAttempts24h >= 10) {
    const rate = 1 - i.paymentFailures24h / i.paymentAttempts24h;
    if (rate < 0.9) out.push({ key: 'payment_success', severity: 'SEV1', message: `Payment success ${(rate*100).toFixed(1)}% over 24h (<90%)` });
    else if (rate < 0.95) out.push({ key: 'payment_success', severity: 'SEV2', message: `Payment success ${(rate*100).toFixed(1)}% over 24h (<95% target)` });
  }

  if (i.lastBackupAt) {
    const ageH = (Date.now() - new Date(i.lastBackupAt).getTime()) / 3_600_000;
    if (ageH > 50) out.push({ key: 'backup_stale', severity: 'SEV2', message: `Last successful backup ${ageH.toFixed(0)}h ago (>50h)` });
    else if (ageH > 26) out.push({ key: 'backup_stale', severity: 'SEV3', message: `Last successful backup ${ageH.toFixed(0)}h ago (>26h)` });
  } else {
    out.push({ key: 'backup_missing', severity: 'SEV2', message: 'No successful database backup recorded yet' });
  }

  if (!i.redisConfigured) out.push({ key: 'redis_down', severity: 'SEV3', message: 'Redis unavailable — revocation/rate-limit paths failing open' });
  return out;
}

export async function assembleInputs(pool: import('pg').Pool): Promise<AlertInput> {
  const err = await pool.query(`SELECT COUNT(*)::int AS n FROM error_events WHERE last_seen_at > NOW() - INTERVAL '1 hour'`);
  const pay = await pool.query(
    `SELECT COUNT(*) FILTER (WHERE payload->>'outcome'='paid')::int AS paid,
            COUNT(*) FILTER (WHERE payload->>'outcome'<>'paid')::int AS failed
     FROM telemetry_events
     WHERE type='payment_result' AND created_at > NOW() - INTERVAL '24 hours'`,
  ).catch(() => ({ rows: [{ paid: 0, failed: 0 }] }));
  const bak = await pool.query(`SELECT value FROM app_settings WHERE key='last_database_backup'`).catch(() => ({ rows: [] }));
  const lastBackup = bak.rows[0]?.value?.status === 'ok' ? bak.rows[0]?.value?.at ?? null : null;

  let redisOk = false;
  const redis = getRedis();
  if (!redis.isNoOp) {
    try { await (redis as RedisClient).ping(); redisOk = true; } catch { redisOk = false; }
  }
  return {
    errorsLastHour: err.rows[0]?.n ?? 0,
    paymentAttempts24h: (pay.rows[0]?.paid ?? 0) + (pay.rows[0]?.failed ?? 0),
    paymentFailures24h: pay.rows[0]?.failed ?? 0,
    lastBackupAt: lastBackup,
    redisConfigured: redisOk,
  };
}

type Notify = (userId: string, message: string) => Promise<void>;

async function telegramNotify(userId: string, message: string): Promise<void> {
  const { notifyUser } = await import('../routes/telegram');
  await notifyUser(userId, message);
}

/**
 * Sends each SEV1 alert to the first admin, unless the same alert key was sent
 * within ALERT_REPEAT_MINUTES. The claim is one app_settings row per key
 * (`alert_dispatch:<key>`), taken with a single conditional upsert, so
 * concurrent callers (the 15-minute job and an admin on the DevOps page)
 * never both send. Returns the alerts that were sent.
 */
export async function dispatchAlerts(pool: import('pg').Pool, alerts: Alert[], notify: Notify = telegramNotify): Promise<Alert[]> {
  const sent: Alert[] = [];
  for (const a of alerts.filter((x) => x.severity === 'SEV1')) {
    const claim = await pool.query(
      `INSERT INTO app_settings (key, value) VALUES ($1, $2::jsonb)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
         WHERE app_settings.updated_at < NOW() - make_interval(mins => $3)
       RETURNING key`,
      [`alert_dispatch:${a.key}`, JSON.stringify({ severity: a.severity, message: a.message, at: new Date().toISOString() }), ALERT_REPEAT_MINUTES],
    );
    if (!claim.rows.length) continue;
    sent.push(a);
    logger.error({ alert: a.key, severity: a.severity }, `ALERT ${a.severity}: ${a.message}`);
    // Telemetry must never stop the page from going out.
    try { recordEvent('alert_dispatched', { key: a.key, severity: a.severity, message: a.message }, { level: 'critical' }); }
    catch { /* best-effort */ }
    try {
      const admin = await pool.query(`SELECT id FROM users WHERE role='admin' ORDER BY created_at LIMIT 1`);
      if (admin.rows[0]) {
        await notify(String(admin.rows[0].id), `🚨 <b>${a.severity} ALERT — Nodbusiness</b>\n${a.message}\n\nConsole: /admin/devops → System Health`);
      }
    } catch (err) {
      logger.warn({ err: (err as Error).message, alert: a.key }, 'alert: Telegram dispatch failed');
    }
  }
  return sent;
}

/** Evaluate thresholds and dispatch; the `alert-checks` scheduled job. */
export async function runAlertChecks(pool: import('pg').Pool, notify?: Notify): Promise<{ alerts: Array<Pick<Alert, 'key' | 'severity'>>; dispatched: string[] }> {
  const alerts = evaluate(await assembleInputs(pool));
  const sent = await dispatchAlerts(pool, alerts, notify);
  return { alerts: alerts.map(({ key, severity }) => ({ key, severity })), dispatched: sent.map((a) => a.key) };
}
