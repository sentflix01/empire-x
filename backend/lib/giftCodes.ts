/**
 * lib/giftCodes.ts — gift card and package codes (Beauty & Personal Care audit
 * F-005, migrate106). Builder A (no-code owner).
 *
 * A buyer pays the business directly for a gift offer (a value, or N visits
 * of a service). When the owner confirms the payment, one code is issued for
 * the order and emailed to the buyer. Only the code's SHA-256 hash and its
 * last 4 characters are stored, the same as private order links; the owner
 * can re-send, which replaces the code. The owner redeems at the visit by
 * typing the code: the balance or visits go down in one guarded UPDATE, so a
 * code can never be overdrawn, even by two uses at once.
 */
import crypto from 'crypto';
import pool from '../db/pool';

type Queryable = { query: typeof pool.query };

/** No 0/O, 1/I/L: easy to read out at a counter. 12 characters ≈ 60 bits. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 12;

export function generateCode(): string {
  const bytes = crypto.randomBytes(CODE_LENGTH);
  const raw = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

/** Upper case without spaces or dashes, so "abcd efgh-jkmn" matches. */
export function normalizeCode(code: string): string {
  return String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function hashCode(code: string): string {
  return crypto.createHash('sha256').update(`gift:${normalizeCode(code)}`).digest('hex');
}

export interface GiftCodeView {
  id: string; kind: 'gift_card' | 'package'; name: string; code_last4: string; currency: string;
  initial_value: number | null; balance: number | null; initial_visits: number | null; visits_left: number | null;
  expires_at: string; expired: boolean; created_at: string;
}

const VIEW = `id, kind, name, code_last4, currency, initial_value::float8 AS initial_value, balance::float8 AS balance,
  initial_visits, visits_left, expires_at, (expires_at <= NOW()) AS expired, created_at`;

/**
 * Issues the code for a paid gift order (once: order_id is unique) and returns
 * the plain code, or null when the order already has one. The terms are the
 * ones saved on the order when it was placed (migrate139, DECISIONS 2026-12-25),
 * so an offer edited or withdrawn since does not change what the buyer paid for;
 * an older order without saved terms falls back to its offer.
 */
export async function issueGiftCode(db: Queryable, orderId: string): Promise<{ code: string; view: GiftCodeView } | null> {
  const code = generateCode();
  const { rows } = await db.query<GiftCodeView>(
    `INSERT INTO gift_codes (business_id, offer_id, order_id, kind, name, code_hash, code_last4,
                             initial_value, balance, initial_visits, visits_left, currency, expires_at)
     SELECT o.business_id, g.id, o.id, COALESCE(o.gift_kind, g.kind), COALESCE(o.product_title, g.name), $2, $3,
            t.value, t.value, t.visits, t.visits, COALESCE(o.currency, g.currency),
            NOW() + make_interval(days => COALESCE(o.gift_valid_days, g.valid_days))
       FROM orders o LEFT JOIN gift_offers g ON g.id = o.gift_offer_id
      CROSS JOIN LATERAL (SELECT CASE WHEN o.gift_kind IS NULL THEN g.value ELSE o.gift_value END AS value,
                                 CASE WHEN o.gift_kind IS NULL THEN g.visits ELSE o.gift_visits END AS visits) t
      WHERE o.id = $1 AND o.product_type = 'gift' AND (o.gift_kind IS NOT NULL OR g.id IS NOT NULL)
     ON CONFLICT (order_id) DO NOTHING
     RETURNING ${VIEW}`,
    [orderId, hashCode(code), normalizeCode(code).slice(-4)],
  );
  return rows.length ? { code, view: rows[0] } : null;
}

/** Replaces the code of a gift order (lost email); the old code stops working. */
export async function replaceGiftCode(db: Queryable, orderId: string): Promise<{ code: string; view: GiftCodeView } | null> {
  const code = generateCode();
  const { rows } = await db.query<GiftCodeView>(
    `UPDATE gift_codes SET code_hash=$2, code_last4=$3 WHERE order_id=$1 RETURNING ${VIEW}`,
    [orderId, hashCode(code), normalizeCode(code).slice(-4)],
  );
  return rows.length ? { code, view: rows[0] } : null;
}

/** The business's code, if any (owner lookup at the counter). */
export async function findGiftCode(db: Queryable, businessId: string, code: string): Promise<GiftCodeView | null> {
  if (normalizeCode(code).length !== CODE_LENGTH) return null;
  const { rows } = await db.query<GiftCodeView>(`SELECT ${VIEW} FROM gift_codes WHERE business_id=$1 AND code_hash=$2`, [businessId, hashCode(code)]);
  return rows[0] ?? null;
}

export type RedeemResult =
  | { ok: true; view: GiftCodeView; replayed?: boolean }
  | { ok: false; status: 404 | 409 | 422; error: string };

/**
 * Uses `amount` of a gift card or `visits` of a package. One UPDATE with the
 * guard in its WHERE clause: nothing is taken unless enough is left and the
 * code has not expired.
 */
export async function redeemGiftCode(
  db: Queryable, businessId: string, code: string, use: { amount?: number; visits?: number; note?: string | null; idempotencyKey?: string | null }, userId: string,
): Promise<RedeemResult> {
  const found = await findGiftCode(db, businessId, code);
  if (!found) return { ok: false, status: 404, error: 'No gift card or package with that code at this business' };
  // A retried request with the same key answers with the code as it is now and takes nothing again (QA pass 2 D-6).
  if (use.idempotencyKey) {
    const { rows: [done] } = await db.query('SELECT 1 FROM gift_redemptions WHERE gift_code_id=$1 AND idempotency_key=$2', [found.id, use.idempotencyKey]);
    if (done) return { ok: true, view: found, replayed: true };
  }
  if (found.expired) return { ok: false, status: 409, error: 'This code has expired' };
  const isCard = found.kind === 'gift_card';
  const amount = isCard ? Number(use.amount) : null;
  const visits = isCard ? null : Number(use.visits ?? 1);
  if (isCard && (!Number.isFinite(amount) || (amount as number) <= 0)) return { ok: false, status: 422, error: 'Enter the amount to take off the card' };
  if (!isCard && (!Number.isInteger(visits) || (visits as number) < 1)) return { ok: false, status: 422, error: 'Enter how many visits to use' };
  const rounded = amount === null ? null : Math.round(amount * 100) / 100;
  const { rows } = await db.query<GiftCodeView>(
    isCard
      ? `UPDATE gift_codes SET balance = balance - $2 WHERE id=$1 AND balance >= $2 AND expires_at > NOW() RETURNING ${VIEW}`
      : `UPDATE gift_codes SET visits_left = visits_left - $2 WHERE id=$1 AND visits_left >= $2 AND expires_at > NOW() RETURNING ${VIEW}`,
    [found.id, isCard ? rounded : visits],
  );
  if (!rows.length) {
    return { ok: false, status: 409, error: isCard ? `Only ${Number(found.balance ?? 0).toLocaleString('en-US')} ${found.currency} is left on this card` : `Only ${found.visits_left ?? 0} visit${found.visits_left === 1 ? '' : 's'} left in this package` };
  }
  await db.query(
    'INSERT INTO gift_redemptions (gift_code_id, amount, visits, note, redeemed_by, idempotency_key) VALUES ($1,$2,$3,$4,$5,$6)',
    [found.id, rounded, visits, use.note ? String(use.note).trim().slice(0, 200) : null, userId, use.idempotencyKey ?? null],
  );
  return { ok: true, view: rows[0] };
}
