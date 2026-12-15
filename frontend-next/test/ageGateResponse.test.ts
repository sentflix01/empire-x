/**
 * The API client tells the app when the API asks for age confirmation or has
 * restricted the account (decision 2026-12-09), and nothing else.
 */
import { describe, it, expect } from 'vitest';
import { isAgeGateResponse } from '@/lib/api/client';

describe('isAgeGateResponse', () => {
  it('matches the two age codes on a 403 only', () => {
    expect(isAgeGateResponse(403, { code: 'AGE_CONFIRMATION_REQUIRED' })).toBe(true);
    expect(isAgeGateResponse(403, { code: 'AGE_RESTRICTED' })).toBe(true);
    expect(isAgeGateResponse(403, { code: 'ACCOUNT_SUSPENDED' })).toBe(false);
    expect(isAgeGateResponse(422, { code: 'AGE_REQUIREMENT' })).toBe(false);
    expect(isAgeGateResponse(401, { code: 'AGE_RESTRICTED' })).toBe(false);
    expect(isAgeGateResponse(403, null)).toBe(false);
  });
});
