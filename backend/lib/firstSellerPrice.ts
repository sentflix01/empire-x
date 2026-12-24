/**
 * lib/firstSellerPrice.ts — Who still pays the prices from before 23 Dec 2026.
 *
 * A business that paid in ETB at the old price keeps it for 12 months. The
 * proof is its own paid receipt, so nothing has to be stored or migrated: no
 * payment at the new price, monthly or yearly, is as low as the old monthly
 * price times its months. USD card subscriptions keep their price in Stripe.
 */
import pool from '../db/pool';
import { FIRST_SELLER_ETB, FIRST_SELLER_UNTIL } from './subscriptionPlans';

export async function hasFirstSellerPrice(businessId: string, now: Date = new Date()): Promise<boolean> {
  if (now >= FIRST_SELLER_UNTIL) return false;
  const { rowCount } = await pool.query(
    `SELECT 1 FROM subscription_payments
      WHERE business_id = $1 AND status = 'paid' AND currency = 'ETB' AND kind IN ('new', 'renewal') AND months > 0
        AND (tier = 'normal'
          OR (tier = 'premium' AND amount <= months * $2::numeric)
          OR (tier = 'pro' AND amount <= months * $3::numeric))
      LIMIT 1`,
    [businessId, FIRST_SELLER_ETB.premium, FIRST_SELLER_ETB.pro],
  );
  return Boolean(rowCount);
}
