/**
 * lib/idempotencyKey.ts — the optional `Idempotency-Key` header on order creation (audit NB-047).
 *
 * A buyer on a flaky mobile network may send the same "place order" request
 * twice (double tap, client retry after a token refresh, a resend after a
 * timeout). The client generates one key per checkout attempt; the server
 * stores it on the order (orders.idempotency_key, unique per buyer, migrate98)
 * and answers a repeat with the order the first request made.
 *
 * Keys are scoped to a signed-in buyer. Guest requests have no buyer to scope
 * them to, so their key is ignored.
 */
import type { Request } from 'express';

export const IDEMPOTENCY_HEADER = 'Idempotency-Key';
/** Index that enforces one order per (buyer, key); a concurrent duplicate insert fails on it. */
export const IDEMPOTENCY_INDEX = 'uq_orders_buyer_idempotency_key';
/** 8–128 visible characters, e.g. a UUID. Matches the CHECK constraint in migrate98. */
const KEY_RE = /^[A-Za-z0-9._:-]{8,128}$/;

export type IdempotencyKeyResult = { ok: true; key: string | null } | { ok: false; error: string };

/** Reads and validates the header. `key` is null when it is absent or the request has no signed-in buyer. */
export function readIdempotencyKey(req: Request): IdempotencyKeyResult {
  const raw = req.get(IDEMPOTENCY_HEADER);
  if (raw === undefined) return { ok: true, key: null };
  const key = raw.trim();
  if (!KEY_RE.test(key)) {
    return { ok: false, error: 'Idempotency-Key must be 8 to 128 letters, digits or . _ : -' };
  }
  return { ok: true, key: req.user?.id ? key : null };
}

/** True when a Postgres error is the (buyer, key) unique index rejecting a concurrent duplicate. */
export function isIdempotencyConflict(err: unknown): boolean {
  const e = err as { code?: string; constraint?: string } | null;
  return e?.code === '23505' && e.constraint === IDEMPOTENCY_INDEX;
}

/**
 * A replay must describe the same order: same product, quantity and kind of
 * order. Otherwise the key was reused for a different request (IETF
 * draft-ietf-httpapi-idempotency-key-header answers 422).
 */
export function sameOrderRequest(
  existing: Record<string, unknown>,
  request: { productId: string; quantity: number; paymentProvider: string },
): boolean {
  return String(existing.product_id) === request.productId
    && Number(existing.quantity) === request.quantity
    && String(existing.payment_provider) === request.paymentProvider;
}

export const KEY_REUSED_MESSAGE = 'This Idempotency-Key was already used for a different order';
