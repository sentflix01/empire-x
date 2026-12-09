/**
 * lib/idempotencyKey.ts — the optional `Idempotency-Key` header on order creation (audit NB-047).
 *
 * A buyer on a flaky mobile network may send the same "place order" request
 * twice (double tap, client retry after a token refresh, a resend after a
 * timeout). The client generates one key per checkout attempt; the server
 * stores it on the order (orders.idempotency_key, unique per buyer, migrate98)
 * and answers a repeat with the order the first request made.
 *
 * Keys are scoped to a signed-in buyer (unique per buyer, migrate98), or, for
 * guests, to guest orders as a whole (DECISIONS 2026-12-09 App batch,
 * decision 9; migrate103): a guest key must be at least 32 characters, so it
 * is unguessable and works as a secret, and it is honoured for 24 hours. A
 * guest replay must also repeat the same email, product and quantity.
 *
 * The private order link of a direct order made with a key is derived from it
 * (deriveOrderLinkToken), so a replay can return the link again without
 * storing anything new: only its SHA-256 hash is stored, as for random links.
 */
import crypto from 'crypto';
import type { Request } from 'express';

export const IDEMPOTENCY_HEADER = 'Idempotency-Key';
/** Index that enforces one order per (buyer, key); a concurrent duplicate insert fails on it. */
export const IDEMPOTENCY_INDEX = 'uq_orders_buyer_idempotency_key';
/** Index that enforces one guest order per key (migrate103). */
export const GUEST_IDEMPOTENCY_INDEX = 'uq_orders_guest_idempotency_key';
/** 8–128 visible characters, e.g. a UUID. Matches the CHECK constraint in migrate98. */
const KEY_RE = /^[A-Za-z0-9._:-]{8,128}$/;
/** A guest key is a secret: at least 32 characters (a UUID is 36). Matches migrate103. */
export const GUEST_KEY_MIN = 32;
/** How long a guest key is honoured; after this a repeat creates a new order. */
export const GUEST_KEY_TTL_HOURS = 24;

export type IdempotencyScope = 'buyer' | 'guest';
export type IdempotencyKeyResult =
  | { ok: true; key: string | null; scope: IdempotencyScope | null }
  | { ok: false; error: string };

/**
 * Reads and validates the header. `key` is null when it is absent; `scope` is
 * `buyer` for a signed-in request and `guest` otherwise. A guest key shorter
 * than GUEST_KEY_MIN is refused.
 */
export function readIdempotencyKey(req: Request): IdempotencyKeyResult {
  const raw = req.get(IDEMPOTENCY_HEADER);
  if (raw === undefined) return { ok: true, key: null, scope: null };
  const key = raw.trim();
  if (!KEY_RE.test(key)) {
    return { ok: false, error: 'Idempotency-Key must be 8 to 128 letters, digits or . _ : -' };
  }
  if (!req.user?.id) {
    if (key.length < GUEST_KEY_MIN) {
      return { ok: false, error: `Idempotency-Key must be at least ${GUEST_KEY_MIN} characters when you are not signed in` };
    }
    return { ok: true, key, scope: 'guest' };
  }
  return { ok: true, key, scope: 'buyer' };
}

/** True when a Postgres error is a key unique index (buyer or guest) rejecting a concurrent duplicate. */
export function isIdempotencyConflict(err: unknown): boolean {
  const e = err as { code?: string; constraint?: string } | null;
  return e?.code === '23505' && (e.constraint === IDEMPOTENCY_INDEX || e.constraint === GUEST_IDEMPOTENCY_INDEX);
}

/** True when a guest order's key is older than GUEST_KEY_TTL_HOURS and no longer honoured. */
export function guestKeyExpired(createdAt: unknown, now: Date = new Date()): boolean {
  const created = createdAt instanceof Date ? createdAt : new Date(String(createdAt));
  return !Number.isFinite(created.getTime()) || now.getTime() - created.getTime() >= GUEST_KEY_TTL_HOURS * 3_600_000;
}

/** Purpose-bound key, so an order-link token is never a JWT signature (same pattern as lib/privateFiles.ts). */
function orderLinkSecret(): Buffer {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is required to derive order links');
  return crypto.createHmac('sha256', secret).update('nodbusiness-order-links-v1').digest();
}

/**
 * The private order-link token for an order created with an Idempotency-Key:
 * HMAC(server secret, key + order id), base64url (43 characters, the same
 * shape as a random link token). Recomputing it on a replay returns the same
 * link; the database holds only its hash, and the key alone, without the
 * server secret, does not give the link.
 */
export function deriveOrderLinkToken(key: string, orderId: string): string {
  return crypto.createHmac('sha256', orderLinkSecret()).update(`order-link-v1\n${key}\n${orderId}`).digest('base64url');
}

/**
 * A replay must describe the same order: same product, quantity and kind of
 * order. Otherwise the key was reused for a different request (IETF
 * draft-ietf-httpapi-idempotency-key-header answers 422).
 */
export function sameOrderRequest(
  existing: Record<string, unknown>,
  request: { productId: string; quantity: number; paymentProvider: string; buyerEmail?: string },
): boolean {
  return String(existing.product_id) === request.productId
    && Number(existing.quantity) === request.quantity
    && String(existing.payment_provider) === request.paymentProvider
    // A guest replay must also come from the same email (the key is the guest's only scope).
    && (request.buyerEmail === undefined || String(existing.buyer_email ?? '').toLowerCase() === request.buyerEmail.toLowerCase());
}

export const KEY_REUSED_MESSAGE = 'This Idempotency-Key was already used for a different order';
