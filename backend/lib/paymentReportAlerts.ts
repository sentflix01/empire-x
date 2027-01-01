/**
 * lib/paymentReportAlerts.ts — makes sure the seller hears that a buyer says
 * they paid (DECISIONS 2026-12-22). Buyers pay sellers directly and only the
 * seller can confirm the money, so an unseen report ended with a paid order
 * closing after its window. The in-app notice stays where it was
 * (routes/directOrders.ts); this adds push and email:
 *
 * - when a payment is first reported, and again after "payment not received";
 * - once in the last day before the order closes;
 * - when an order closes although the buyer had reported a payment.
 *
 * Nothing here changes an order's status. Every message says to check the
 * account first, because a report is only the buyer's word. The emails are in the
 * seller's language (lib/sellerEmails.ts); the push and the in-app notice are in English.
 */
import pool from '../db/pool';
import logger from './logger';
import { getPrimaryFrontendUrl } from './frontendUrl';
import { BOOKING_TIME_ZONE } from './roomAvailability';
import type { Email, EmailLanguage } from './emailText';
import { memberEmail } from './memberEmail';
import { paymentReminderEmail, paymentReportedEmail, reportedOrderClosedEmail } from './sellerEmails';
import { sendCustomEmail } from '../utils/mailer';
import { sendPushToUser } from '../routes/push';
import { emitNotification } from '../socket';

export const PAYMENT_REMINDER_HOURS = 24;

type OrderRow = Record<string, unknown>;

const closingTime = (order: OrderRow) => new Date(String(order.payment_expires_at)).toLocaleString('en-GB', {
  timeZone: BOOKING_TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
});

async function pushAndEmail(order: OrderRow, title: string, body: string, write: (lang: EmailLanguage, p: { order: OrderRow; url: string }) => Email): Promise<void> {
  const sellerId = String(order.seller_id);
  try {
    const member = await memberEmail(sellerId);
    const email = member && write(member.lang, { order, url: `${getPrimaryFrontendUrl()}/orders` });
    const sent = await Promise.allSettled([
      sendPushToUser(sellerId, title, body, '/orders'),
      member && email ? sendCustomEmail(member.to, email.subject, email.html) : undefined,
    ]);
    for (const s of sent) if (s.status === 'rejected') throw s.reason;
  } catch (err) {
    logger.warn({ err: (err as Error).message, orderId: order.id }, 'payment report alert was not delivered');
  }
}

/** The buyer says they paid. `order` is the row after the report. */
export async function alertPaymentReported(order: OrderRow): Promise<void> {
  await pushAndEmail(order, `Payment reported: ${String(order.product_title)}`,
    `${String(order.buyer_name || 'The buyer')} says they paid. Check your account, then confirm.`, paymentReportedEmail);
}

/** The order closed although the buyer had reported a payment. */
export async function alertReportedOrderClosed(order: OrderRow): Promise<void> {
  await pushAndEmail(order, `Order closed, payment not confirmed: ${String(order.product_title)}`,
    `${String(order.buyer_name || 'The buyer')} said they paid, but it was not confirmed in time.`, reportedOrderClosedEmail);
}

/**
 * Reminds sellers about reported payments whose order closes within a day;
 * returns how many. Each order is claimed with one UPDATE … RETURNING, so
 * overlapping runs send one reminder.
 */
export async function remindUnconfirmedPayments(): Promise<number> {
  const { rows } = await pool.query<OrderRow>(
    `UPDATE orders SET payment_reminder_sent_at = NOW()
      WHERE payment_provider = 'direct' AND status = 'payment_reported' AND payment_reminder_sent_at IS NULL
        AND payment_expires_at > NOW() AND payment_expires_at <= NOW() + make_interval(hours => $1)
      RETURNING id, seller_id, product_title, product_type, total_price, currency, buyer_name, payment_reference, payment_expires_at`,
    [PAYMENT_REMINDER_HOURS],
  );
  for (const order of rows) {
    const title = `Order closes soon, payment not confirmed: ${String(order.product_title)}`;
    const body = `${String(order.buyer_name || 'The buyer')} says they paid. Check your account and answer before ${closingTime(order)} (Addis Ababa time).`;
    try {
      const { rows: [n] } = await pool.query(
        `INSERT INTO notifications (user_id, type, title, body, link, is_read) VALUES ($1,'order',$2,$3,'/orders',false) RETURNING *`,
        [order.seller_id, title, body],
      );
      if (n) emitNotification(String(order.seller_id), n as Record<string, unknown>);
    } catch (err) { logger.warn({ err: (err as Error).message, orderId: order.id }, 'payment reminder notification failed'); }
    await pushAndEmail(order, title, body, paymentReminderEmail);
  }
  return rows.length;
}
