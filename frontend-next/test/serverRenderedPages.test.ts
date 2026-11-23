import { describe, expect, it } from 'vitest';
import { isServerRenderedPublicPage } from '@/lib/serverRenderedPages';

// Pages on this list skip AppLayout's sign-in spinner so their HTML carries the
// real content; everything else waits for the sign-in check.
describe('isServerRenderedPublicPage', () => {
  it('lists public product pages by id', () => {
    expect(isServerRenderedPublicPage('/products/0f6b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d')).toBe(true);
    expect(isServerRenderedPublicPage('/products/create')).toBe(false);
    expect(isServerRenderedPublicPage('/products/edit')).toBe(false);
  });

  it('lists the marketplace and profiles by id', () => {
    expect(isServerRenderedPublicPage('/marketplace')).toBe(true);
    expect(isServerRenderedPublicPage('/profile/0f6b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d')).toBe(true);
    expect(isServerRenderedPublicPage('/profile/edit')).toBe(false);
    expect(isServerRenderedPublicPage('/profile')).toBe(false);
  });

  it('keeps private and unknown pages behind the sign-in check', () => {
    for (const path of ['/feed', '/messages', '/settings', '/orders', '/', null, undefined]) {
      expect(isServerRenderedPublicPage(path)).toBe(false);
    }
  });
});
