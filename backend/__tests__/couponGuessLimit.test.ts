import { COUPON_GUESS_PATHS, countsAsCouponGuess } from '../lib/couponGuessLimit';

describe('coupon guess limit (QA pass 2 D-6)', () => {
  it('covers the coupon check and both quote routes', () => {
    expect(COUPON_GUESS_PATHS).toEqual(['/api/coupons/validate', '/api/direct-orders/quote', '/api/direct-orders/menu/quote']);
  });
  it('counts every coupon check, and quotes only when they carry a code', () => {
    expect(countsAsCouponGuess({ baseUrl: '/api/coupons/validate', body: {} })).toBe(true);
    expect(countsAsCouponGuess({ baseUrl: '/api/direct-orders/quote', body: { coupon_code: 'SAVE10' } })).toBe(true);
    expect(countsAsCouponGuess({ baseUrl: '/api/direct-orders/menu/quote', body: { coupon_code: 'X1' } })).toBe(true);
    expect(countsAsCouponGuess({ baseUrl: '/api/direct-orders/quote', body: { coupon_code: '  ' } })).toBe(false);
    expect(countsAsCouponGuess({ baseUrl: '/api/direct-orders/quote', body: { items: [] } })).toBe(false);
    expect(countsAsCouponGuess({ baseUrl: '/api/direct-orders/quote', body: undefined })).toBe(false);
  });
});
