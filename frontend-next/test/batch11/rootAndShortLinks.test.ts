/**
 * Audit NB-321: "/" (the installed app's start URL) opens the feed when signed
 * in. Audit NB-322: /p/<id> opens that person's profile, not the viewer's own.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { redirect, cookieValue } = vi.hoisted(() => ({
  redirect: vi.fn((to: string) => { throw new Error(`REDIRECT ${to}`); }),
  cookieValue: { value: undefined as string | undefined },
}));
vi.mock('next/navigation', () => ({ redirect }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => (name === 'nb_auth' && cookieValue.value !== undefined ? { value: cookieValue.value } : undefined) }),
}));

import RootPage from '@/app/page';
import ShortProfileLink from '@/app/p/[username]/page';

describe('root route (NB-321)', () => {
  beforeEach(() => { redirect.mockClear(); });
  it('sends a signed-in browser (nb_auth=1) to the feed', async () => {
    cookieValue.value = '1';
    await expect(RootPage()).rejects.toThrow('REDIRECT /feed');
  });
  it('sends a guest to the landing page', async () => {
    cookieValue.value = undefined;
    await expect(RootPage()).rejects.toThrow('REDIRECT /landing');
  });
});

describe('short profile link (NB-322)', () => {
  it('redirects /p/<id> to that profile', async () => {
    await expect(ShortProfileLink({ params: Promise.resolve({ username: 'a1b2 c3' }) })).rejects.toThrow('REDIRECT /profile/a1b2%20c3');
  });
});
