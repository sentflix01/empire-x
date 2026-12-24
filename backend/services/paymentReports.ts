/**
 * services/paymentReports.ts — stores that a buyer says they paid a direct order.
 */
import pool from '../db/pool';
import { PAYMENT_REMINDER_HOURS } from '../lib/paymentReportAlerts';
import { PUBLIC_ORDER_COLUMNS } from './directOrderRecords';

export interface PaymentReport {
  order: Record<string, unknown>;
  /** False when the buyer only added a reference or receipt to an earlier report. */
  isNew: boolean;
}

/** Null when the order can no longer take a report (paid, cancelled or expired meanwhile). */
export async function recordPaymentReport(orderId: string, reference: string | null, receiptKey: string | null): Promise<PaymentReport | null> {
  const { rows } = await pool.query<Record<string, unknown>>(
    // `prev` tells a new report from an update to one; a report in the last day counts as the reminder, because its email gives the closing time.
    `WITH prev AS (SELECT id, status FROM orders WHERE id=$1 AND status IN ('awaiting_payment','payment_reported') FOR UPDATE),
     upd AS (UPDATE orders SET status='payment_reported', payment_reported_at=NOW(),
            payment_reference=COALESCE($2, payment_reference), receipt_key=COALESCE($3, receipt_key), updated_at=NOW(),
            payment_reminder_sent_at=CASE WHEN payment_expires_at <= NOW() + make_interval(hours => $4) THEN COALESCE(payment_reminder_sent_at, NOW()) ELSE payment_reminder_sent_at END
      WHERE id IN (SELECT id FROM prev) RETURNING ${PUBLIC_ORDER_COLUMNS})
     SELECT upd.*, prev.status AS prev_status FROM upd JOIN prev USING (id)`,
    [orderId, reference, receiptKey, PAYMENT_REMINDER_HOURS],
  );
  if (!rows.length) return null;
  const { prev_status: before, ...order } = rows[0];
  return { order, isNew: before === 'awaiting_payment' };
}
