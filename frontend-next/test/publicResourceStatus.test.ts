/**
 * QA D-06: a missing product or business site answers HTTP 404 (Google Search
 * Central, RFC 9110), decided in proxy.ts from the public API. Only a
 * confirmed API 404 counts; an outage must never turn real pages into 404s.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import { checkPublicResource, isFullPageLoad, PRODUCT_PAGES, publicResourceLookup, SHOWROOM_PAGES } from '@/lib/publicResourceStatus';

const ID = '5b0f9a52-5c1f-4d1b-9a43-2f3c8e1d7a10';

describe('publicResourceLookup', () => {
  it('asks the API about product and business-site pages, without counting a view', () => {
    expect(publicResourceLookup(`/products/${ID}`)).toEqual({ apiPath: `/api/products/${ID}?count_view=false` });
    expect(publicResourceLookup('/showroom/abebe-coffee')).toEqual({ apiPath: '/api/showrooms/slug/abebe-coffee?count_view=false' });
    // Its other pages too, so a deleted website is a real 404 there as well.
    expect(publicResourceLookup('/showroom/abebe-coffee/menu')).toEqual({ apiPath: '/api/showrooms/slug/abebe-coffee?count_view=false' });
    expect(publicResourceLookup('/showroom/abebe-coffee/other')).toBeNull();
  });

  it('knows a product URL without a valid id is missing, without asking', () => {
    expect(publicResourceLookup('/products/not-a-product')).toEqual({ missing: true });
    expect(publicResourceLookup('/products/%E0%A4%A')).toEqual({ missing: true });
  });

  it('leaves every other page alone', () => {
    for (const p of ['/', '/feed', '/products', '/showrooms', `/products/${ID}/reviews`, '/marketplace']) {
      expect(publicResourceLookup(p)).toBeNull();
    }
  });

  it('never treats a page of its own (create, scan, templates…) as a product or site', () => {
    const siblings = (dir: string) => fs.readdirSync(path.join(__dirname, '..', 'app', '(app)', dir), { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('['))
      .map((e) => e.name);
    // A new sibling page must be added to PRODUCT_PAGES / SHOWROOM_PAGES, or guests would get 404 there.
    expect([...siblings('products')].sort()).toEqual([...PRODUCT_PAGES].sort());
    expect([...siblings('showroom')].sort()).toEqual([...SHOWROOM_PAGES].sort());
    for (const name of PRODUCT_PAGES) expect(publicResourceLookup(`/products/${name}`)).toBeNull();
    for (const name of SHOWROOM_PAGES) expect(publicResourceLookup(`/showroom/${name}`)).toBeNull();
  });
});

describe('isFullPageLoad', () => {
  const h = (init: Record<string, string>) => new Headers(init);

  it('is true for a first visit, a reload or a crawler', () => {
    expect(isFullPageLoad(h({ accept: 'text/html' }))).toBe(true);
    expect(isFullPageLoad(h({ 'user-agent': 'Googlebot/2.1' }))).toBe(true);
  });

  it('is false for client-side navigations and prefetches (checked once per page of cards would be too many)', () => {
    expect(isFullPageLoad(h({ rsc: '1' }))).toBe(false);
    expect(isFullPageLoad(h({ 'next-router-prefetch': '1' }))).toBe(false);
    expect(isFullPageLoad(h({ purpose: 'prefetch' }))).toBe(false);
    expect(isFullPageLoad(h({ 'sec-purpose': 'prefetch;prerender' }))).toBe(false);
  });
});

describe('checkPublicResource', () => {
  const answer = (status: number) => vi.fn().mockResolvedValue(new Response('{}', { status }));

  it('is missing only when the API says 404', async () => {
    expect(await checkPublicResource('http://api', '/x', { fetchImpl: answer(404) })).toBe('missing');
    expect(await checkPublicResource('http://api', '/x', { fetchImpl: answer(200) })).toBe('found');
  });

  it.each([500, 502, 503, 429, 401])('is unknown on %i, so the page loads as before', async (status) => {
    expect(await checkPublicResource('http://api', '/x', { fetchImpl: answer(status) })).toBe('unknown');
  });

  it('is unknown when the API is asleep or unreachable', async () => {
    const asleep = vi.fn().mockRejectedValue(new DOMException('The operation timed out.', 'TimeoutError'));
    expect(await checkPublicResource('http://api', '/x', { fetchImpl: asleep })).toBe('unknown');
    expect(await checkPublicResource('http://api', '/x', { fetchImpl: vi.fn().mockRejectedValue(new TypeError('fetch failed')) })).toBe('unknown');
  });

  it('gives up after its time limit', async () => {
    const hang = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener('abort', () => reject(init.signal!.reason));
    }));
    const started = Date.now();
    expect(await checkPublicResource('http://api', '/x', { fetchImpl: hang as unknown as typeof fetch, timeoutMs: 50 })).toBe('unknown');
    expect(Date.now() - started).toBeLessThan(1000);
  });
});
