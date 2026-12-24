/**
 * services/directOrderRecords.ts — what a direct order looks like to the people
 * in it: the columns they may see, the seller's payment details, and the hash
 * that stands for a guest's order link (NB-051; moved from routes/directOrders.ts).
 */
import crypto from 'crypto';
import pool from '../db/pool';

export const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

/** Public payment details for an order: business identity, active accounts, and the pickup address (post-order only). */
export async function sellerPaymentDetails(businessId: string | null): Promise<Record<string, unknown>> {
  if (!businessId) return { business: null, payment_accounts: [] };
  const { rows: biz } = await pool.query(
    `SELECT id, business_name, business_logo_url, business_contact_phone, business_contact_email, business_address,
            public_contact_fields, pickup_address
       FROM businesses WHERE id=$1`,
    [businessId],
  );
  const { rows: accounts } = await pool.query(
    `SELECT id, method, provider_name, account_name, account_number, instructions FROM business_payment_accounts
      WHERE business_id=$1 AND is_active=TRUE ORDER BY sort_order, created_at`,
    [businessId],
  );
  const b = biz[0] as Record<string, unknown> | undefined;
  if (!b) return { business: null, payment_accounts: accounts };
  const visible = new Set(Array.isArray(b.public_contact_fields) ? (b.public_contact_fields as string[]) : []);
  return {
    business: {
      id: b.id, business_name: b.business_name, business_logo_url: b.business_logo_url ?? null,
      business_contact_phone: visible.has('business_contact_phone') ? b.business_contact_phone : null,
      business_contact_email: visible.has('business_contact_email') ? b.business_contact_email : null,
      business_address: visible.has('business_address') ? b.business_address : null,
      // Shared with the buyer only because they have an order (decision §2.3).
      pickup_address: b.pickup_address ?? null,
    },
    payment_accounts: accounts,
  };
}

export const PUBLIC_ORDER_COLUMNS = `id, product_id, product_title, listed_price_text, quantity, unit_price, total_price, currency, status, buyer_name,
  delivery_address, notes, payment_reference, receipt_key IS NOT NULL AS has_receipt, payment_reported_at,
  payment_confirmed_at, payment_expires_at, created_at, updated_at, business_id, seller_id, buyer_id, buyer_email,
  room_type_id, to_char(check_in, 'YYYY-MM-DD') AS check_in, to_char(check_out, 'YYYY-MM-DD') AS check_out, nights, guests, rooms,
  subtotal, discount_amount, coupon_code, delivery_method, delivery_zone_name, delivery_fee, variant_label, item_count,
  product_type, appointment_service_id, starts_at, ends_at, party_size, no_show, deposit_amount, ready_at, event_date, guest_count, tour_departure_id, meeting_mode, budget_text, to_char(needed_by, 'YYYY-MM-DD') AS needed_by,
  class_id, waitlisted, learner_name, learner_age, to_char(learner_birth_date, 'YYYY-MM-DD') AS learner_birth_date, start_term, guardian_consent_at, series_id, transport_details, job_details, amount::float8 AS amount, unit, deliveries,
  (SELECT st.display_name FROM appointment_staff st WHERE st.id = staff_id) AS staff_name,
  gift_offer_id, gift_recipient_name`;

export function publicOrder(row: Record<string, unknown>): Record<string, unknown> {
  const { buyer_email: _email, buyer_id: _buyer, seller_id: _seller, ...rest } = row;
  return rest;
}
