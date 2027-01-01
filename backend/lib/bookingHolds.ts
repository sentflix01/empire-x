/**
 * Limits on free holds (QA pass 2 D-1, DECISIONS 2026-12-25; OWASP OAT-021 "Denial of Inventory").
 *
 * A booking that is not paid yet still holds its room, seat, class place or time. So that one person cannot
 * hold all of a business's capacity:
 * 1. One customer (the same email, phone or account) has at most HOLD_LIMITS.holds open unpaid bookings and
 *    HOLD_LIMITS.places places in them at one business. A larger group contacts the business.
 * 2. A guest who is not signed in confirms the booking by opening the link in the confirmation email. Until
 *    then it holds its place for UNCONFIRMED_HOLD_MINUTES only (`orders.unconfirmed_until`, read by
 *    HOLDS_ROOMS_SQL), and the business is told only once it is confirmed.
 */
import { amharic, type EmailLanguage } from './emailText';
import crypto from 'crypto';
import pool from '../db/pool';
import logger from './logger';

export const HOLD_LIMITS = { holds: 3, places: 10 } as const;
export const UNCONFIRMED_HOLD_MINUTES = 30;

type Db = { query: typeof pool.query };
export type Contact = { email: string | null; phone: string | null; buyerId: string | null };

export class HoldLimitError extends Error {
  constructor(readonly reason: 'holds' | 'places') { super(reason); }
}
export const holdLimitBody = (err: HoldLimitError) => ({
  error: err.reason === 'holds'
    ? `You already have ${HOLD_LIMITS.holds} open bookings with this business that are not paid yet. Finish or cancel one first, or contact the business.`
    : `Online bookings can hold at most ${HOLD_LIMITS.places} places at one business until they are paid. For a larger group, contact the business.`,
  code: 'HOLD_LIMIT',
  limits: HOLD_LIMITS,
});

/** The last 9 digits of a phone number, so 0911…, 911… and +251911… are the same person. */
export const phoneKey = (phone: string | null): string | null => {
  const digits = (phone ?? '').replace(/\D/g, '');
  return digits.length >= 7 ? digits.slice(-9) : null;
};

/**
 * Throws HoldLimitError when this booking of `places` places would take the customer over a limit at the
 * business. Call it inside the booking's transaction, after its own lock; the advisory locks make two
 * bookings by the same customer at once count one after the other.
 */
export async function checkContactHolds(db: Db, businessId: string, contact: Contact, places: number): Promise<void> {
  if (places > HOLD_LIMITS.places) throw new HoldLimitError('places');
  const email = contact.email?.toLowerCase() ?? null;
  const phone = phoneKey(contact.phone);
  const keys = [email && `hold:${businessId}:e:${email}`, phone && `hold:${businessId}:p:${phone}`, contact.buyerId && `hold:${businessId}:u:${contact.buyerId}`]
    .filter((k): k is string => !!k).sort();
  for (const key of keys) await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', [key]);
  const { rows: [open] } = await db.query(
    // A weekly series of appointments is one booking (its places counted once).
    `SELECT COUNT(*)::int AS holds, COALESCE(SUM(places), 0)::int AS places FROM (
       SELECT MAX(COALESCE(o.rooms, CASE WHEN o.tour_departure_id IS NOT NULL THEN o.guest_count END, o.party_size, o.quantity, 1)) AS places
       FROM orders o
      WHERE o.business_id = $1
        AND (lower(o.buyer_email) = $2 OR right(regexp_replace(COALESCE(o.buyer_phone, ''), '\\D', '', 'g'), 9) = $3 OR o.buyer_id = $4::uuid)
        AND (o.room_type_id IS NOT NULL OR o.tour_departure_id IS NOT NULL OR o.class_id IS NOT NULL OR o.appointment_service_id IS NOT NULL)
        AND o.payment_confirmed_at IS NULL AND NOT COALESCE(o.waitlisted, FALSE)
        AND o.status NOT IN ('cancelled','expired','refunded','payment_failed','completed')
        AND NOT (o.status IN ('requested','awaiting_payment','payment_reported') AND o.payment_expires_at IS NOT NULL AND o.payment_expires_at < NOW())
        AND NOT (o.unconfirmed_until IS NOT NULL AND o.unconfirmed_until < NOW())
        AND COALESCE(o.check_out, o.event_date, (o.starts_at AT TIME ZONE 'Africa/Addis_Ababa')::date, CURRENT_DATE) >= CURRENT_DATE
      GROUP BY COALESCE(o.series_id, o.id)) open_holds`,
    [businessId, email ?? '', phone ?? '', contact.buyerId],
  );
  if ((open?.holds ?? 0) >= HOLD_LIMITS.holds) throw new HoldLimitError('holds');
  if ((open?.places ?? 0) + places > HOLD_LIMITS.places) throw new HoldLimitError('places');
}

/** A new code for the emailed link of a guest's booking, and the values to store with the order. */
export function guestConfirmation(buyerId: string | null): { code: string | null; hash: string | null; until: Date | null } {
  if (buyerId) return { code: null, hash: null, until: null };
  const code = crypto.randomBytes(18).toString('base64url');
  return { code, hash: hashCode(code), until: new Date(Date.now() + UNCONFIRMED_HOLD_MINUTES * 60_000) };
}
export const hashCode = (code: string) => crypto.createHash('sha256').update(code).digest('hex');

/** The emailed link: the order page with the confirmation code (the page shown after booking has none). */
export const confirmLink = (link: string, code: string | null) => (code ? `${link}?confirm=${encodeURIComponent(code)}` : link);

/** The sentence a guest reads in the confirmation email. */
export const confirmSentence = (code: string | null, lang: EmailLanguage = 'en') => (!code ? '' : lang === 'am'
  ? amharic(`<p><strong>ቦታውን ለማረጋገጥ ከታች ያለውን ሊንክ በ${UNCONFIRMED_HOLD_MINUTES} ደቂቃ ውስጥ ይክፈቱ።</strong> እስኪከፍቱት ድረስ የሚያዝልዎት ለ${UNCONFIRMED_HOLD_MINUTES} ደቂቃ ብቻ ነው፤ ንግዱም አያየውም።</p>`)
  : `<p><strong>Open the link below within ${UNCONFIRMED_HOLD_MINUTES} minutes to confirm your booking.</strong> Until you do, it is held for ${UNCONFIRMED_HOLD_MINUTES} minutes only and the business does not see it.</p>`);

/**
 * Sends the guest's confirmation email. When it cannot be sent (no provider, the free allowance used up), the
 * booking is not held to the 30 minutes: the guest could never confirm it (fail open, logged).
 */
export async function sendConfirmationEmail(
  orderId: string, unconfirmed: boolean, send: () => Promise<void>, onConfirmed: () => void,
): Promise<void> {
  try {
    await send();
  } catch (err) {
    if (!unconfirmed) return;
    logger.warn({ err: (err as Error).message, orderId }, 'booking confirmation email failed: the booking is held without the email check');
    const { rowCount } = await pool.query('UPDATE orders SET unconfirmed_until = NULL, contact_code_hash = NULL WHERE id = $1 AND unconfirmed_until IS NOT NULL', [orderId])
      .catch(() => ({ rowCount: 0 }));
    if (rowCount) onConfirmed();
  }
}
