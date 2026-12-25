import { describe, expect, it, vi } from 'vitest';

const redirect = vi.fn((url: string) => { throw new Error(`NEXT_REDIRECT:${url}`); });
vi.mock('next/navigation', () => ({ redirect: (url: string) => redirect(url) }));

describe('root page', () => {
  it('opens the feed for everyone, guests included (owner, 25 Dec 2026)', async () => {
    const { default: RootPage } = await import('@/app/page');
    expect(() => RootPage()).toThrow('NEXT_REDIRECT:/feed');
    expect(redirect).toHaveBeenCalledWith('/feed');
  });
});
