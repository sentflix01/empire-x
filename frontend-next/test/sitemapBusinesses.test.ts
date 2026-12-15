import { describe, it, expect, vi, afterEach } from 'vitest';
import sitemap from '@/app/sitemap';

// Public business pages are in the sitemap (audit F-009).
afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('sitemap', () => {
  it('lists public business pages next to sites, skipping malformed ids', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('/sitemap/businesses')) return json([{ owner_id: '1b0f9a52-5c1f-4d1b-9a43-2f3c8e1d7a10', updated_at: '2026-11-27T10:00:00Z' }, { owner_id: '../x', updated_at: '2026-11-27T10:00:00Z' }]);
      return json([{ slug: 'desta-electronics', id: 'x', updated_at: '2026-11-27T10:00:00Z' }]);
    }));
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls.some((u) => u.endsWith('/showroom/desta-electronics'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/profile/1b0f9a52-5c1f-4d1b-9a43-2f3c8e1d7a10'))).toBe(true);
    expect(urls.some((u) => u.includes('../x'))).toBe(false);
    expect(urls.some((u) => u.endsWith('/guide/alcohol'))).toBe(true);
  });

  it('still lists business pages when the site list fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (url: string) => (url.includes('/sitemap/businesses')
      ? json([{ owner_id: '1b0f9a52-5c1f-4d1b-9a43-2f3c8e1d7a10', updated_at: '2026-11-27T10:00:00Z' }])
      : json({ error: 'down' }, 500))));
    expect((await sitemap()).some((e) => e.url.includes('/profile/'))).toBe(true);
  });
});
