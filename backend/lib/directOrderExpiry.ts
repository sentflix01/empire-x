/**
 * lib/directOrderExpiry.ts — Schedules expiry of unconfirmed direct-payment
 * orders (7-day window) for the Real database and, when enabled, the Demo one.
 * Runs where the subscription lifecycle runs: production, or when
 * DIRECT_ORDER_EXPIRY_ENABLED=true.
 */
import logger from './logger';
import { runWithDatabaseEnvironment } from '../db/pool';
import { expireStaleDirectOrders } from '../routes/directOrders';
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
  setInterval(() => { void runDirectOrderExpiry(); void runAppointmentReminders(); }, INTERVAL_MS).unref();
  setTimeout(() => { void runDirectOrderExpiry(); void runAppointmentReminders(); }, 20_000).unref();
}
