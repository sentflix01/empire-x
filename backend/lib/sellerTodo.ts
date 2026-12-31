/**
 * lib/sellerTodo.ts — the orders that wait for the seller, as SQL conditions
 * on `orders o` (DECISIONS 2026-12-23, "My business").
 *
 * My business counts them (services/businessOverview.ts) and Orders lists them
 * (GET /api/orders?todo=…). Both use this one definition, so a count always
 * opens exactly the orders it counted.
 */
export const SELLER_TODO_SQL = {
  /** The buyer says they paid; only the seller can check it. */
  payments: "o.status = 'payment_reported'",
  /** The seller must give a price, accept or decline. */
  requests: "o.status = 'requested'",
  /** Paid or accepted, not finished. Bookings are attended, not sent; a paid gift card, class place or school place is finished, and a membership completes when its time ends. */
  to_complete: `(o.status IN ('paid','confirmed','processing')
    AND COALESCE(o.product_type, 'product') NOT IN ('appointment','gift','enrolment','admission','membership'))`,
  /** Visits still to come. An unpaid one whose hold has run out is not a booking any more. */
  bookings: `(o.product_type = 'appointment' AND o.starts_at >= NOW()
    AND o.status IN ('requested','awaiting_payment','payment_reported','paid','confirmed')
    AND NOT (o.status IN ('requested','awaiting_payment') AND o.payment_expires_at IS NOT NULL AND o.payment_expires_at < NOW()))`,
} as const;

/** What needs an answer now, once per order: the number on the My business button. A booking still to come is information, not a task. */
export const SELLER_URGENT_SQL = `(${SELLER_TODO_SQL.payments} OR ${SELLER_TODO_SQL.requests} OR ${SELLER_TODO_SQL.to_complete})`;

/** ?todo=waiting on GET /api/orders: exactly the orders that number counts (the Orders entry of the quick actions menu). */
export const WAITING_TODO = 'waiting';

export type SellerTodo = keyof typeof SELLER_TODO_SQL;
export const SELLER_TODOS = Object.keys(SELLER_TODO_SQL) as SellerTodo[];

export function isSellerTodo(value: unknown): value is SellerTodo {
  return typeof value === 'string' && (SELLER_TODOS as string[]).includes(value);
}

/** The business an order belongs to; an old order without one belongs to its product's business (joined as `p`). */
export const ORDER_BUSINESS_SQL = 'COALESCE(o.business_id, p.business_id)';
