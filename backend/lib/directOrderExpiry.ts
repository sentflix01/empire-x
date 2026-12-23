/**
 * lib/directOrderExpiry.ts — Schedules expiry of unconfirmed direct-payment
 * orders and pending cash-on-delivery orders (7-day window) for the Real database and, when enabled, the Demo one.
 * Runs where the subscription lifecycle runs: production, or when
 * DIRECT_ORDER_EXPIRY_ENABLED=true.
 */
import logger from './logger';
import { runExclusive } from './jobLease';
import { runWithDatabaseEnvironment } from '../db/pool';
import { expireStaleCodOrders, expireStaleDirectOrders } from '../services/orderExpiry';
import { sendAppointmentReminders } from './appointmentReminders';
import { remindUnconfirmedPayments } from './paymentReportAlerts';

const INTERVAL_MS = 15 * 60 * 1000;

/** One expiry pass over Real (and Demo when enabled), with reminders about reported payments that close within a day. Also run by POST /api/internal/jobs. */
export async function runDirectOrderExpiry(): Promise<void> {
  const environments: Array<'real' | 'demo'> = ['real'];
  if (process.env.DEMO_ENABLED === 'true' && process.env.DEMO_DATABASE_URL) environments.push('demo');
  for (const environment of environments) {
    try {
      const expired = await runWithDatabaseEnvironment({ environment }, () => expireStaleDirectOrders());
      if (expired) logger.info({ environment, expired }, 'Expired unconfirmed direct orders');
      // Pending cash-on-delivery orders hold stock too (audit NB-551).
      const expiredCod = await runWithDatabaseEnvironment({ environment }, () => expireStaleCodOrders());
      if (expiredCod) logger.info({ environment, expired: expiredCod }, 'Expired unconfirmed COD orders');
    } catch (err) {
      logger.error({ err: (err as Error).message, environment }, 'Direct order expiry tick failed');
    }
    // Apart from expiry, so a failure in one does not stop the other.
    try {
      const reminded = await runWithDatabaseEnvironment({ environment }, () => remindUnconfirmedPayments());
      if (reminded) logger.info({ environment, reminded }, 'Reminded sellers of unconfirmed payments');
    } catch (err) {
      logger.error({ err: (err as Error).message, environment }, 'Payment reminder tick failed');
    }
  }
}

/** Booking reminders (Health & Medical audit F-006), on the same 15-minute beat. Also POST /api/internal/jobs/appointment-reminders. */
export async function runAppointmentReminders(): Promise<void> {
  const environments: Array<'real' | 'demo'> = ['real'];
  if (process.env.DEMO_ENABLED === 'true' && process.env.DEMO_DATABASE_URL) environments.push('demo');
  for (const environment of environments) {
    try {
      const sent = await runWithDatabaseEnvironment({ environment }, () => sendAppointmentReminders());
      if (sent) logger.info({ environment, sent }, 'Sent appointment reminders');
    } catch (err) {
      logger.error({ err: (err as Error).message, environment }, 'Appointment reminder tick failed');
    }
  }
}

export function startDirectOrderExpiry(): void {
  const enabled = process.env.NODE_ENV === 'production' || process.env.DIRECT_ORDER_EXPIRY_ENABLED === 'true';
  if (!enabled) return;
  // One instance at a time, shared with POST /internal/jobs (audit NB-081).
  const tick = () => {
    void runExclusive('direct-order-expiry', 30 * 60, runDirectOrderExpiry);
    void runExclusive('appointment-reminders', 30 * 60, runAppointmentReminders);
  };
  setInterval(tick, INTERVAL_MS).unref();
  setTimeout(tick, 20_000).unref();
}
