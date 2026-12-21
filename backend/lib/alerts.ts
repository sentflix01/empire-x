/**
 * lib/alerts.ts — Threshold evaluator making docs/operations/MONITORING.md real.
 *
 * Pure evaluate(inputs) is unit-tested; assembleInputs(pool) gathers live
 * values (error rate, payment success, backup freshness, redis reachability).
 * dispatchAlerts() pages every admin (Telegram, email fallback) about SEV1
 * alerts at most once per key per ALERT_REPEAT_MINUTES, and about a stale
 * (> 50 h) or missing backup at most once a day (DECISIONS 2026-12-09,
 * decision 10). notifyAllAdmins() is also used for urgent child-safety
 * reports (lib/moderation.ts). runAlertChecks() does all three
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
/** A 15-minute (or hourly) job counts as late after this long without a finished run. */
export const JOB_LATE_MINUTES = 120;
export const JOB_LATE_SEV2_MINUTES = 360;
/** The jobs that run every 15 minutes or hourly (lib/inProcessJobs.ts FREQUENT_JOBS, without this one). */
const WATCHED_JOBS = ['subscription-lifecycle', 'direct-order-expiry', 'stories-cleanup', 'auth-state-cleanup', 'business-deletions', 'appointment-reminders', 'email-outbox'];

export interface AlertInput {
  errorsLastHour: number;
  paymentAttempts24h: number;
  paymentFailures24h: number;
  lastBackupAt: string | Date | null;
  redisConfigured: boolean;
  /** 15-minute jobs whose last finished run is older than JOB_LATE_MINUTES (NB-069). */
  lateJobs?: Array<{ name: string; minutes: number }>;
  /** Emails that failed every try in the last 24 hours (lib/emailOutbox.ts, NB-086). */
  emailsFailed24h?: number;
  /** Jobs whose last run, finished in the last 25 hours, failed (NB-351). */
  failedJobs?: Array<{ name: string }>;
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

  const failedEmails = i.emailsFailed24h ?? 0;
  if (failedEmails > 0) {
    out.push({ key: 'email_outbox_failed', severity: failedEmails >= 10 ? 'SEV2' : 'SEV3',
      message: `${failedEmails} email${failedEmails === 1 ? '' : 's'} could not be sent after every retry in the last 24h — check the mail provider (email_outbox)` });
  }

  const late = i.lateJobs ?? [];
  if (late.length) {
    const worst = Math.max(...late.map((j) => j.minutes));
    const list = late.map((j) => `${j.name} (${Math.round(j.minutes / 60)}h)`).join(', ');
    out.push({ key: 'jobs_late', severity: worst >= JOB_LATE_SEV2_MINUTES ? 'SEV2' : 'SEV3', message: `Scheduled jobs not run recently: ${list}` });
  }

  const failed = i.failedJobs ?? [];
  if (failed.length) {
    out.push({ key: 'jobs_failed', severity: 'SEV3',
      message: `Scheduled jobs whose last run failed: ${failed.map((j) => j.name).join(', ')} — the scheduled-jobs workflow log names the reason` });
  }
  return out;
}

/** Errors captured in the last hour, every occurrence counted (audit NB-304). */
export async function errorsLastHour(pool: import('pg').Pool): Promise<number> {
  try {
    const r = await pool.query(`SELECT COALESCE(SUM(n), 0)::int AS n FROM error_counts_minute WHERE minute > NOW() - INTERVAL '1 hour'`);
    // Minutes older than 7 days are not needed by any alert.
    await pool.query(`DELETE FROM error_counts_minute WHERE minute < NOW() - INTERVAL '7 days'`).catch(() => undefined);
    return r.rows[0]?.n ?? 0;
  } catch (e) {
    // Before migrate123: fall back to counting the fingerprints seen this hour.
    if ((e as { code?: string }).code !== '42P01') throw e;
    const r = await pool.query(`SELECT COUNT(*)::int AS n FROM error_events WHERE last_seen_at > NOW() - INTERVAL '1 hour'`);
    return r.rows[0]?.n ?? 0;
  }
}

export async function assembleInputs(pool: import('pg').Pool): Promise<AlertInput> {
  const errors = await errorsLastHour(pool);
  const pay = await pool.query(
    `SELECT COUNT(*) FILTER (WHERE payload->>'outcome'='paid')::int AS paid,
            COUNT(*) FILTER (WHERE payload->>'outcome'<>'paid')::int AS failed
     FROM telemetry_events
     WHERE type='payment_result' AND created_at > NOW() - INTERVAL '24 hours'`,
  ).catch(() => ({ rows: [{ paid: 0, failed: 0 }] }));
  const bak = await pool.query(`SELECT value FROM app_settings WHERE key='last_database_backup'`).catch(() => ({ rows: [] }));
  const lastBackup = bak.rows[0]?.value?.status === 'ok' ? bak.rows[0]?.value?.at ?? null : null;

  // Only jobs that have run at least once: a new database has no rows yet.
  const jobs = await pool.query<{ name: string; minutes: number }>(
    `SELECT name, (EXTRACT(EPOCH FROM NOW() - last_finished_at) / 60)::int AS minutes
       FROM job_leases WHERE name = ANY($1::text[]) AND last_finished_at < NOW() - make_interval(mins => $2)
      ORDER BY name`, [WATCHED_JOBS, JOB_LATE_MINUTES],
  ).catch(() => ({ rows: [] as Array<{ name: string; minutes: number }> }));

  // Any job, daily ones included, whose latest run failed in the last 25 h.
  const failedJobs = await pool.query<{ name: string }>(
    `SELECT name FROM job_leases
      WHERE last_status = 'failed' AND last_finished_at > NOW() - INTERVAL '25 hours'
      ORDER BY name`,
  ).catch(() => ({ rows: [] as Array<{ name: string }> }));

  // Before migrate125 the table does not exist: no failed emails to report.
  const mail = await pool.query<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM email_outbox WHERE status = 'failed' AND created_at > NOW() - INTERVAL '24 hours'`,
  ).catch(() => ({ rows: [{ n: 0 }] }));

  let redisOk = false;
  const redis = getRedis();
  if (!redis.isNoOp) {
    try { await (redis as RedisClient).ping(); redisOk = true; } catch { redisOk = false; }
  }
  return {
    errorsLastHour: errors,
    paymentAttempts24h: (pay.rows[0]?.paid ?? 0) + (pay.rows[0]?.failed ?? 0),
    paymentFailures24h: pay.rows[0]?.failed ?? 0,
    lastBackupAt: lastBackup,
    redisConfigured: redisOk,
    lateJobs: jobs.rows,
    emailsFailed24h: mail.rows[0]?.n ?? 0,
    failedJobs: failedJobs.rows,
  };
}

/** How a message reaches one admin. Injected in tests. */
export interface AdminChannels {
  /** Sends to a Telegram chat; true when Telegram accepted it. */
  telegram: (chatId: string, text: string) => Promise<boolean>;
  /** Sends an email; throws when it cannot. */
  email: (to: string, subject: string, html: string) => Promise<void>;
}

const TELEGRAM_TIMEOUT_MS = 8000;

async function telegramSend(chatId: string, text: string): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
      signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function emailSend(to: string, subject: string, html: string): Promise<void> {
  const { sendCustomEmail } = await import('../utils/mailer');
  await sendCustomEmail(to, subject, html);
}

export const defaultChannels: AdminChannels = { telegram: telegramSend, email: emailSend };

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export interface AdminNotice { subject: string; text: string }
export interface AdminDelivery { admins: number; telegram: number; email: number; failed: number }

/**
 * Sends a notice to every active admin: on Telegram when the admin linked a
 * chat and kept notifications on, otherwise (or when Telegram fails) by
 * email. The text is plain; never put reported content or names in it.
 * Never throws.
 */
export async function notifyAllAdmins(pool: import('pg').Pool, notice: AdminNotice, channels: AdminChannels = defaultChannels): Promise<AdminDelivery> {
  const out: AdminDelivery = { admins: 0, telegram: 0, email: 0, failed: 0 };
  let admins: Array<{ id: string; email: string | null; telegram_chat_id: string | null; telegram_notifications: boolean | null }>;
  try {
    ({ rows: admins } = await pool.query(
      `SELECT id, email, telegram_chat_id, telegram_notifications FROM users
        WHERE role = 'admin' AND COALESCE(is_banned, FALSE) = FALSE AND deleted_at IS NULL
        ORDER BY created_at`,
    ));
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'alert: could not load admins');
    return out;
  }
  out.admins = admins.length;
  if (!admins.some((a) => a.telegram_chat_id && a.telegram_notifications)) {
    logger.warn('alert: no admin has Telegram linked; sending by email');
  }
  const html = `<p>${escapeHtml(notice.text).replace(/\n/g, '<br>')}</p>`;
  for (const admin of admins) {
    if (admin.telegram_chat_id && admin.telegram_notifications) {
      if (await channels.telegram(admin.telegram_chat_id, escapeHtml(notice.text)).catch(() => false)) { out.telegram += 1; continue; }
    }
    if (!admin.email || admin.email.endsWith('@deleted.invalid')) { out.failed += 1; continue; }
    try {
      await channels.email(admin.email, notice.subject, html);
      out.email += 1;
    } catch (err) {
      out.failed += 1;
      logger.warn({ err: (err as Error).message, adminId: admin.id }, 'alert: email fallback failed');
    }
  }
  return out;
}

/**
 * Takes the one-off claim row `alert_dispatch:<key>` unless it was taken
 * within `minutes`. A single conditional upsert, so concurrent callers never
 * both win. True when this caller should send.
 */
export async function claimAlert(pool: import('pg').Pool, key: string, minutes: number, value: Record<string, unknown>): Promise<boolean> {
  const claim = await pool.query(
    `INSERT INTO app_settings (key, value) VALUES ($1, $2::jsonb)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
       WHERE app_settings.updated_at < NOW() - make_interval(mins => $3)
     RETURNING key`,
    [`alert_dispatch:${key}`, JSON.stringify(value), minutes],
  );
  return claim.rows.length > 0;
}

/** Stale or missing backups page at most once a day (DECISIONS 2026-12-09, decision 10). */
export const DAILY_REPEAT_MINUTES = 24 * 60;
const DAILY_PAGED_SEV2 = new Set(['backup_stale', 'backup_missing']);

/** How often an alert may page admins, or null when it stays on the dashboard. */
export function pageRepeatMinutes(a: Alert): number | null {
  if (a.severity === 'SEV1') return ALERT_REPEAT_MINUTES;
  if (a.severity === 'SEV2' && DAILY_PAGED_SEV2.has(a.key)) return DAILY_REPEAT_MINUTES;
  return null;
}

/**
 * Pages every admin (Telegram, email fallback) about SEV1 alerts, at most
 * once per key per ALERT_REPEAT_MINUTES, and about a backup older than 50 h
 * or missing (SEV2), at most once a day. Other alerts stay on the DevOps
 * dashboard. The claim is one app_settings row per key
 * (`alert_dispatch:<key>`), so concurrent callers (the 15-minute job and an
 * admin on the DevOps page) never both send. Returns the alerts that were sent.
 */
export async function dispatchAlerts(pool: import('pg').Pool, alerts: Alert[], channels: AdminChannels = defaultChannels): Promise<Alert[]> {
  const sent: Alert[] = [];
  for (const a of alerts) {
    const minutes = pageRepeatMinutes(a);
    if (minutes === null) continue;
    if (!(await claimAlert(pool, a.key, minutes, { severity: a.severity, message: a.message, at: new Date().toISOString() }))) continue;
    sent.push(a);
    logger.error({ alert: a.key, severity: a.severity }, `ALERT ${a.severity}: ${a.message}`);
    // Telemetry must never stop the page from going out.
    try { recordEvent('alert_dispatched', { key: a.key, severity: a.severity, message: a.message }, { level: 'critical' }); }
    catch { /* best-effort */ }
    const delivery = await notifyAllAdmins(pool, {
      subject: `${a.severity} alert - Nodbusiness`,
      text: `${a.severity} ALERT - Nodbusiness\n${a.message}\n\nConsole: /admin/devops (System Health)`,
    }, channels);
    if (!delivery.telegram && !delivery.email) logger.warn({ alert: a.key, ...delivery }, 'alert: no admin could be reached');
  }
  return sent;
}

/** Evaluate thresholds and dispatch; the `alert-checks` scheduled job. */
export async function runAlertChecks(pool: import('pg').Pool, channels?: AdminChannels): Promise<{ alerts: Array<Pick<Alert, 'key' | 'severity'>>; dispatched: string[] }> {
  const alerts = evaluate(await assembleInputs(pool));
  const sent = await dispatchAlerts(pool, alerts, channels);
  return { alerts: alerts.map(({ key, severity }) => ({ key, severity })), dispatched: sent.map((a) => a.key) };
}
