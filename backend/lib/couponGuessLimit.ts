/**
 * One rate limit for every way to test a coupon code (audit F-023; QA pass 2 D-6, DECISIONS 2026-12-25): the coupon
 * check and price quotes that carry a code share 30 tries per 15 minutes per client, so a quote cannot be used to
 * guess codes faster than the check allows. A quote without a code is not counted. Wired in index.ts, after the body
 * is parsed.
 */
import type { Request } from 'express';

export const COUPON_GUESS_PATHS = ['/api/coupons/validate', '/api/direct-orders/quote', '/api/direct-orders/menu/quote'];

export function countsAsCouponGuess(req: Pick<Request, 'baseUrl' | 'body'>): boolean {
  if (req.baseUrl === '/api/coupons/validate') return true;
  const code = (req.body as { coupon_code?: unknown } | undefined)?.coupon_code;
  return typeof code === 'string' && code.trim() !== '';
}
