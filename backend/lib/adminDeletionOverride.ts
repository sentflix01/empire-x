/**
 * lib/adminDeletionOverride.ts — the narrow admin override for "delete user".
 *
 * Owner decision (DECISIONS 2026-12-09 App batch, decision 7): admin delete
 * keeps the open-orders and wallet block (`deletionBlocker`), but an admin may
 * override it with a written reason only when every open order of the user is
 * unpaid and the wallet is empty. The unpaid orders are cancelled and their
 * stock released in the same transaction as the anonymization.
 *
 * "Unpaid" is defined from the order status model (db/orderStatuses.js):
 *   - `requested`        a request to order; the seller has not set a price.
 *   - `awaiting_payment` a direct order the buyer has not reported paying (or
 *                        whose reported payment the seller marked not received).
 *   - `expired`          closed by the system with no payment ever reported
 *                        (`payment_reported_at IS NULL`). Already closed and its
 *                        stock already released, so it is left as it is.
 * Everything else that `deletionBlocker` counts as open still blocks: money may
 * be in flight or held by the other party (`pending` card/Chapa checkout,
 * `payment_reported`, `paid`, `confirmed`, `processing`, `shipped`,
 * `delivered`, `disputed`, returns, and `expired` after a reported payment).
 */
import type { PoolClient } from 'pg';
import { PAID_MEMBERSHIP_OF_BUYER_SQL } from './accountData';
import { changeReservationStateInTransaction } from '../services/orderInventory';

type Queryable = Pick<PoolClient, 'query'>;

/** Statuses the override cancels. */
export const OVERRIDE_CANCELLABLE_STATUSES = ['requested', 'awaiting_payment'] as const;
/** Orders `deletionBlocker` treats as settled (kept in step with lib/accountData.ts). */
const SETTLED_ORDER_STATUSES = ['completed', 'cancelled', 'refunded', 'payment_failed'];
/** Minimum length of the admin's written reason. */
export const OVERRIDE_REASON_MIN = 20;

export interface OpenOrder {
  id: string;
  status: string;
  role: 'buyer' | 'seller';
  buyer_id: string | null;
  seller_id: string | null;
  buyer_email: string | null;
  product_title: string | null;
  /** True when the override may proceed with this order (cancel it, or leave an unpaid expired order). */
  unpaid: boolean;
}

export interface OverridePlan {
  walletBalance: number;
  openOrders: OpenOrder[];
  /** The wallet is empty and every open order is unpaid. */
  overridable: boolean;
  /** Orders the override would cancel. */
  toCancel: OpenOrder[];
}

/** Locks and inspects the user's open orders and wallet inside the caller's transaction. */
export async function planDeletionOverride(db: Queryable, userId: string): Promise<OverridePlan> {
  const { rows: wallet } = await db.query<{ balance: string }>(
    'SELECT balance FROM wallets WHERE user_id = $1 FOR UPDATE', [userId],
  );
  const walletBalance = wallet[0] ? parseFloat(wallet[0].balance) : 0;
  const { rows } = await db.query<{
    id: string; status: string; buyer_id: string | null; seller_id: string | null;
    buyer_email: string | null; product_title: string | null; payment_reported_at: Date | null;
  }>(
    `SELECT id, status, buyer_id, seller_id, buyer_email, product_title, payment_reported_at
       FROM orders
      WHERE (buyer_id = $1 OR seller_id = $1) AND status <> ALL($2::text[]) AND NOT ${PAID_MEMBERSHIP_OF_BUYER_SQL}
      ORDER BY created_at
      FOR UPDATE`,
    [userId, SETTLED_ORDER_STATUSES],
  );
  const openOrders: OpenOrder[] = rows.map((o) => ({
    id: o.id,
    status: o.status,
    role: o.seller_id === userId ? 'seller' : 'buyer',
    buyer_id: o.buyer_id,
    seller_id: o.seller_id,
    buyer_email: o.buyer_email,
    product_title: o.product_title,
    unpaid: (OVERRIDE_CANCELLABLE_STATUSES as readonly string[]).includes(o.status)
      || (o.status === 'expired' && o.payment_reported_at === null),
  }));
  const toCancel = openOrders.filter((o) => (OVERRIDE_CANCELLABLE_STATUSES as readonly string[]).includes(o.status));
  return {
    walletBalance,
    openOrders,
    overridable: walletBalance === 0 && openOrders.every((o) => o.unpaid),
    toCancel,
  };
}

/**
 * Cancels the plan's unpaid orders and releases their reserved stock, inside
 * the caller's transaction (rows already locked by planDeletionOverride).
 * Leaves an in-app notice for the other party when they have an account.
 * Returns the cancelled order ids.
 */
export async function cancelUnpaidOrdersForOverride(db: PoolClient, userId: string, plan: OverridePlan): Promise<string[]> {
  if (!plan.toCancel.length) return [];
  const { rows } = await db.query<{ id: string }>(
    `UPDATE orders SET status = 'cancelled', updated_at = NOW()
      WHERE id = ANY($1::uuid[]) AND status = ANY($2::text[])
      RETURNING id`,
    [plan.toCancel.map((o) => o.id), OVERRIDE_CANCELLABLE_STATUSES],
  );
  const ids = rows.map((r) => r.id);
  await changeReservationStateInTransaction(db, ids, 'released');
  for (const order of plan.toCancel) {
    if (!ids.includes(order.id)) continue;
    const other = order.role === 'seller' ? order.buyer_id : order.seller_id;
    if (!other || other === userId) continue;
    await db.query(
      `INSERT INTO notifications (user_id, type, title, body, link, is_read) VALUES ($1, 'order', $2, $3, '/orders', false)`,
      [other, `Order cancelled: ${order.product_title ?? 'order'}`,
        'This order was cancelled because the other account was closed. Nothing was paid on it.'],
    );
  }
  return ids;
}
