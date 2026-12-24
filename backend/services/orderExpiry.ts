/**
 * services/orderExpiry.ts — closing orders nobody confirmed in time and giving
 * their stock back (TD-031, NB-051; moved from routes/directOrders.ts and
 * routes/orders.ts). Run every 15 minutes by lib/directOrderExpiry.ts.
 */
import pool from '../db/pool';
import logger from '../lib/logger';
import { ROOM_REQUEST_HOLD_HOURS } from '../lib/roomAvailability';
import { ENQUIRY_OPEN_DAYS } from '../lib/transport';
import { PUBLIC_ORDER_COLUMNS } from './directOrderRecords';
import { releaseOrderInventory } from './orderInventory';
import { alertReportedOrderClosed } from '../lib/paymentReportAlerts';
import { emailBuyer, escapeHtml, notifyUser } from './orderMessages';

/** A direct order waits this long for the seller to confirm the payment. */
export const PAYMENT_WINDOW_DAYS = 7;
/** A cash-on-delivery order waits this long for the seller to confirm it (NB-551). */
export const COD_HOLD_DAYS = 7;
/** Job applications that get no answer close after this many days. */
export const APPLICATION_OPEN_DAYS = 30;
/** School applications that get no answer close after this many days. */
export const ADMISSION_OPEN_DAYS = 60;

/** Expires direct orders not confirmed in time and releases their stock. */
export async function expireStaleDirectOrders(): Promise<number> {
  const { rows } = await pool.query(
    // `prev` keeps the status before the update, so the message can say what was missing.
    `WITH prev AS (
       SELECT id, status FROM orders
        WHERE payment_provider='direct' AND payment_expires_at < NOW()
          AND (status IN ('requested','awaiting_payment','payment_reported')
               -- A booking paid at the visit that was not marked attended or no-show a day after its time (Beauty audit F-004).
               OR (product_type='appointment' AND status='confirmed' AND deposit_amount IS NULL))
        FOR UPDATE),
     upd AS (UPDATE orders SET status='expired', updated_at=NOW() WHERE id IN (SELECT id FROM prev) RETURNING ${PUBLIC_ORDER_COLUMNS})
     SELECT upd.*, prev.status AS prev_status FROM upd JOIN prev USING (id)`,
  );
  if (!rows.length) return 0;
  await releaseOrderInventory(pool as never, rows.map((r) => String(r.id))).catch((err) => logger.error({ err }, 'release stock for expired orders failed'));
  for (const order of rows as Array<Record<string, unknown>>) {
    const buyerSaidPaid = order.prev_status === 'payment_reported';
    if (buyerSaidPaid) void alertReportedOrderClosed(order);
    if (order.product_type === 'appointment') {
      if (order.deposit_amount && new Date(String(order.starts_at)).getTime() > Date.now()) {
        // An unpaid deposit releases the time before the visit (Beauty audit F-004): tell both sides.
        void notifyUser(String(order.seller_id), `Deposit not paid: ${String(order.product_title)}`, 'No deposit was confirmed in time, so the time is free for others again.', '/orders');
        void notifyUser(order.buyer_id as string | null, `Booking released: ${String(order.product_title)}`, 'The deposit was not confirmed in time, so the time was released.', '/orders');
        void emailBuyer(order, `Booking released: ${String(order.product_title)}`,
          `<p>Your booking for ${escapeHtml(order.product_title)} was released because the business did not confirm a deposit in time. If you paid, contact the business with your payment reference; you can also book another time.</p>`);
        continue;
      }
      // A booking left unconfirmed a day after its time (Health & Medical audit F-003).
      void notifyUser(String(order.seller_id), `Booking closed: ${String(order.product_title)}`, 'It was not marked attended or paid within a day of its time.', '/orders');
      continue;
    }
    if (order.product_type === 'menu') {
      // A menu order not marked paid a few hours after its ready time (Food audit F-002; review 2026-11-29).
      void notifyUser(String(order.seller_id), `Order closed: ${String(order.product_title)}`, 'It was not marked paid within 6 hours of its ready time. If it was collected, you can still find it under closed orders.', '/orders');
      void notifyUser(order.buyer_id as string | null, `Order closed: ${String(order.product_title)}`, 'The business did not confirm this order in time.', '/orders');
      continue;
    }
    if (order.product_type === 'admission') {
      // A school application nobody answered closes quietly after ADMISSION_OPEN_DAYS (Education audit F-004).
      void notifyUser(String(order.seller_id), `Application closed: ${String(order.product_title)}`, `It got no answer within ${ADMISSION_OPEN_DAYS} days.`, '/orders');
      continue;
    }
    if (order.product_type === 'enrolment' && order.prev_status === 'requested') {
      // Education audit F-003: a waiting-list place lapses when the class starts; an unconfirmed enrolment frees its seat.
      if (order.waitlisted) {
        void notifyUser(order.buyer_id as string | null, `Waiting list closed: ${String(order.product_title)}`, 'The class has started and no place came free. Nothing was charged.', '/orders');
        void emailBuyer(order, `Waiting list closed: ${String(order.product_title)}`, `<p>${escapeHtml(String(order.product_title))} has started and no place came free. Nothing was charged.</p>`);
        continue;
      }
      void notifyUser(String(order.seller_id), `Enrolment closed: ${String(order.product_title)}`, order.class_id ? 'It was not confirmed in time, so the seat is free again.' : 'It was not confirmed in time.', '/orders');
      void notifyUser(order.buyer_id as string | null, `Enrolment closed: ${String(order.product_title)}`, 'The school did not confirm it in time. Nothing was charged.', '/orders');
      void emailBuyer(order, `Enrolment closed: ${String(order.product_title)}`, `<p>Your enrolment in ${escapeHtml(String(order.product_title))} was closed because the school did not confirm it in time. Nothing was charged; you can enrol again.</p>`);
      continue;
    }
    if (order.product_type === 'enquiry') {
      // A vehicle enquiry closes quietly after ENQUIRY_OPEN_DAYS (Transport audit F-005).
      void notifyUser(String(order.seller_id), `Enquiry closed: ${String(order.product_title)}`, `It got no answer within ${ENQUIRY_OPEN_DAYS} days.`, '/orders');
      continue;
    }
    if (order.product_type === 'application') {
      // An application nobody answered closes quietly after APPLICATION_OPEN_DAYS (Professional Services audit F-005).
      void notifyUser(String(order.seller_id), `Application closed: ${String(order.product_title)}`, `It got no answer within ${APPLICATION_OPEN_DAYS} days.`, '/orders');
      continue;
    }
    if (order.prev_status === 'requested' && ['room', 'rental', 'tour'].includes(String(order.product_type))) {
      // A room, rental or tour request the business did not answer within its hold (Hospitality review 2026-12-04).
      const what = order.product_type === 'tour' ? 'seats' : order.product_type === 'rental' ? (order.job_details ? 'machine' : 'vehicle') : 'room';
      void notifyUser(String(order.seller_id), `Request closed: ${String(order.product_title)}`, `It was not confirmed within ${ROOM_REQUEST_HOLD_HOURS} hours, so the ${what} ${what === 'seats' ? 'are' : 'is'} free again.`, '/orders');
      void notifyUser(order.buyer_id as string | null, `Request closed: ${String(order.product_title)}`, 'The business did not confirm in time. Nothing was charged.', '/orders');
      void emailBuyer(order, `Request closed: ${String(order.product_title)}`,
        `<p>Your request for ${escapeHtml(order.product_title)} was closed because the business did not confirm it within ${ROOM_REQUEST_HOLD_HOURS} hours. Nothing was charged; you can send a new request.</p>`);
      continue;
    }
    void notifyUser(order.buyer_id as string | null, `Order expired: ${String(order.product_title)}`, 'The payment was not confirmed in time.', '/orders');
    void notifyUser(String(order.seller_id), `Order expired: ${String(order.product_title)}`, order.unit_price === null ? 'The request got no price within 7 days.' : buyerSaidPaid ? 'The buyer said they paid, but the payment was not confirmed in time. Check your account.' : 'No payment was confirmed within 7 days.', '/orders');
    void emailBuyer(order, `Order expired: ${String(order.product_title)}`, `<p>Your order for ${escapeHtml(order.product_title)} expired because the payment was not confirmed within ${PAYMENT_WINDOW_DAYS} days.</p>${buyerSaidPaid ? '<p>You told us you paid. Please contact the seller with your payment reference. Nodbusiness does not hold the money.</p>' : ''}`);
  }
  return rows.length;
}

/**
 * Expires pending COD orders the seller did not confirm in COD_HOLD_DAYS and
 * gives their stock back (audit NB-551). Orders made before payment_expires_at
 * was set use created_at. Run with direct-order expiry (lib/directOrderExpiry.ts).
 */
export async function expireStaleCodOrders(): Promise<number> {
  const { rows } = await pool.query<{ id: string; buyer_id: string | null; seller_id: string; product_title: string }>(
    `UPDATE orders SET status = 'expired', updated_at = NOW()
      WHERE payment_provider = 'cod' AND status = 'pending'
        AND COALESCE(payment_expires_at, created_at + make_interval(days => $1)) < NOW()
      RETURNING id, buyer_id, seller_id, product_title`, [COD_HOLD_DAYS],
  );
  if (!rows.length) return 0;
  await releaseOrderInventory(pool as never, rows.map((r) => r.id)).catch((err) => logger.error({ err }, 'release stock for expired COD orders failed'));
  for (const order of rows) {
    const body = `The order for ${order.product_title} was not confirmed within ${COD_HOLD_DAYS} days, so it was closed.`;
    const targets = [order.seller_id, order.buyer_id].filter((id): id is string => Boolean(id));
    for (const userId of targets) {
      pool.query(`INSERT INTO notifications (user_id,type,title,body,link,is_read) VALUES ($1,'order','Order closed',$2,'/orders',false)`, [userId, body])
        .catch(() => undefined);
    }
  }
  return rows.length;
}
