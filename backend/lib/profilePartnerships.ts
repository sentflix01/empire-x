/**
 * lib/profilePartnerships.ts — partner attribution and the profile owner's
 * commission for an order (moved from routes/profilePartnerships.ts, audit
 * NB-052, so the order routes no longer import another route file).
 */
import pool from '../db/pool';
import logger from './logger';

/** The highest commission rate a partnership may set. */
export const RATE_MAX = 0.5;

export type Attribution = { partnershipId: string; profileOwnerId: string; rate: number } | null;

export async function resolvePartnerAttribution(
  shareCode: unknown, productId: string, buyerId: string,
): Promise<Attribution> {
  if (shareCode === undefined || shareCode === null || shareCode === '') return null;
  if (typeof shareCode !== 'string' || !/^[a-f0-9]{16}$/i.test(shareCode)) {
    throw new Error('Invalid partnership link');
  }
  const { rows } = await pool.query(
    `SELECT p.id,p.profile_owner_id,p.commission_rate
       FROM profile_partnerships p
       JOIN profile_partnership_products pp ON pp.partnership_id=p.id
      WHERE p.share_code=$1 AND pp.product_id=$2 AND p.status='active'
        AND p.starts_at<=NOW() AND p.ends_at>NOW()`,
    [shareCode, productId],
  );
  if (!rows.length) throw new Error('This partnership link is expired or does not include this item');
  if (rows[0].profile_owner_id === buyerId) throw new Error('You cannot earn commission on your own purchase');
  return {
    partnershipId: String(rows[0].id),
    profileOwnerId: String(rows[0].profile_owner_id),
    rate: Number(rows[0].commission_rate),
  };
}

export async function recordProfileOwnerCommission(order: Record<string, unknown>): Promise<void> {
  if (!order.profile_partnership_id || !order.profile_owner_id || !order.profile_commission_rate) return;
  const fallbackSubtotal = Number(order.amount_subtotal);
  const fallbackDiscount = Number(order.amount_discount) || 0;
  const gross = Math.max(0, Number(order.profile_eligible_subtotal ?? (Number.isFinite(fallbackSubtotal) ? fallbackSubtotal - fallbackDiscount : order.total_price)) || 0);
  const rate = Number(order.profile_commission_rate);
  if (!gross || !Number.isFinite(rate) || rate <= 0 || rate > RATE_MAX) return;
  const amount = Math.round((gross * rate + Number.EPSILON) * 100) / 100;
  await pool.query(
    `INSERT INTO profile_owner_commissions
       (partnership_id,order_id,profile_owner_id,business_owner_id,eligible_gross,rate,amount,currency)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (order_id) DO NOTHING`,
    [order.profile_partnership_id, order.id, order.profile_owner_id, order.seller_id, gross, rate, amount, order.currency || 'ETB'],
  );
}
