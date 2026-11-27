/**
 * /geo/country echoes the visitor's network country from Vercel's edge
 * (DECISIONS 2026-11-27): nothing else, never cached.
 */
import { describe, it, expect } from 'vitest';
import { GET } from '@/app/geo/country/route';

const call = async (headers: Record<string, string>) => {
  const res = GET(new Request('https://example.test/geo/country', { headers }));
  return { body: await res.json(), cache: res.headers.get('cache-control') };
};

describe('/geo/country', () => {
  it("returns Vercel's country code", async () => {
    expect(await call({ 'x-vercel-ip-country': 'ET' })).toEqual({ body: { country: 'ET' }, cache: 'private, no-store' });
  });

  it('returns null without the header, for unknown (XX) or malformed values', async () => {
    expect((await call({})).body).toEqual({ country: null });
    expect((await call({ 'x-vercel-ip-country': 'XX' })).body).toEqual({ country: null });
    expect((await call({ 'x-vercel-ip-country': '<script>' })).body).toEqual({ country: null });
  });
});
