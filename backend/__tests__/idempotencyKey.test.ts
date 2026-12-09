import type { Request } from 'express';
import {
  deriveOrderLinkToken, guestKeyExpired, isIdempotencyConflict, readIdempotencyKey, sameOrderRequest,
} from '../lib/idempotencyKey';

// DECISIONS 2026-12-09 App batch, decision 9: guest Idempotency-Key.
const req = (key: string | undefined, userId?: string) => ({
  get: (name: string) => (name === 'Idempotency-Key' ? key : undefined),
  user: userId ? { id: userId } : undefined,
}) as unknown as Request;

const GUEST_KEY = 'a'.repeat(32);

describe('readIdempotencyKey', () => {
  it('scopes a signed-in key to the buyer and accepts 8+ characters', () => {
    expect(readIdempotencyKey(req('abcd1234', 'u1'))).toEqual({ ok: true, key: 'abcd1234', scope: 'buyer' });
  });

  it('scopes a guest key to guest orders and requires 32+ characters', () => {
    expect(readIdempotencyKey(req(GUEST_KEY))).toEqual({ ok: true, key: GUEST_KEY, scope: 'guest' });
    expect(readIdempotencyKey(req('a'.repeat(31)))).toMatchObject({ ok: false });
  });

  it('refuses malformed keys and treats a missing header as no key', () => {
    expect(readIdempotencyKey(req(`${'a'.repeat(32)} x`))).toMatchObject({ ok: false });
    expect(readIdempotencyKey(req(undefined))).toEqual({ ok: true, key: null, scope: null });
  });
});

describe('guest key window', () => {
  const now = new Date('2026-12-09T12:00:00Z');
  it('is honoured for 24 hours', () => {
    expect(guestKeyExpired(new Date('2026-12-08T12:00:01Z'), now)).toBe(false);
    expect(guestKeyExpired(new Date('2026-12-08T12:00:00Z'), now)).toBe(true);
    expect(guestKeyExpired('not a date', now)).toBe(true);
  });
});

describe('deriveOrderLinkToken', () => {
  const saved = process.env.JWT_SECRET;
  afterEach(() => { process.env.JWT_SECRET = saved; });

  it('is deterministic per key and order, link-shaped, and depends on the server secret', () => {
    process.env.JWT_SECRET = 'secret-one';
    const a = deriveOrderLinkToken(GUEST_KEY, 'order-1');
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(deriveOrderLinkToken(GUEST_KEY, 'order-1')).toBe(a);
    expect(deriveOrderLinkToken(GUEST_KEY, 'order-2')).not.toBe(a);
    expect(deriveOrderLinkToken('b'.repeat(32), 'order-1')).not.toBe(a);
    process.env.JWT_SECRET = 'secret-two';
    expect(deriveOrderLinkToken(GUEST_KEY, 'order-1')).not.toBe(a);
  });
});

describe('conflicts and replays', () => {
  it('recognises both the buyer and the guest key index', () => {
    expect(isIdempotencyConflict({ code: '23505', constraint: 'uq_orders_buyer_idempotency_key' })).toBe(true);
    expect(isIdempotencyConflict({ code: '23505', constraint: 'uq_orders_guest_idempotency_key' })).toBe(true);
    expect(isIdempotencyConflict({ code: '23505', constraint: 'other' })).toBe(false);
  });

  it('requires the same email, ignoring case, only when one is given', () => {
    const existing = { product_id: 'p', quantity: 1, payment_provider: 'direct', buyer_email: 'a@example.test' };
    const base = { productId: 'p', quantity: 1, paymentProvider: 'direct' };
    expect(sameOrderRequest(existing, base)).toBe(true);
    expect(sameOrderRequest(existing, { ...base, buyerEmail: 'A@Example.test' })).toBe(true);
    expect(sameOrderRequest(existing, { ...base, buyerEmail: 'b@example.test' })).toBe(false);
  });
});
