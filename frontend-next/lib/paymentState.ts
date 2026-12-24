/**
 * What the payment return page may say (audit NB-320): "paid" only when every
 * order of the payment has a status that means the money was received.
 */
export type PaymentState = 'loading' | 'paid' | 'pending' | 'not_paid' | 'not_found' | 'no_reference' | 'error';

/** Order statuses that mean the money was received. */
export const PAID_STATUSES = new Set(['paid', 'confirmed', 'processing', 'shipped', 'delivered', 'completed']);

/** Order statuses that mean the payment will not complete. */
export const NOT_PAID_STATUSES = new Set(['cancelled', 'expired', 'failed', 'refunded']);

export function paymentStateFor(statuses: Array<string | null | undefined>): PaymentState {
  const known = statuses.filter((s): s is string => typeof s === 'string' && s.length > 0);
  if (!known.length) return 'not_found';
  if (known.every((s) => PAID_STATUSES.has(s))) return 'paid';
  if (known.some((s) => NOT_PAID_STATUSES.has(s))) return 'not_paid';
  return 'pending';
}
