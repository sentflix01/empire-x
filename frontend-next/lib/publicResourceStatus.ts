/**
 * lib/publicResourceStatus.ts — Does a public product or business site exist?
 *
 * Used by proxy.ts so that a missing product (/products/<id>) or business site
 * (/showroom/<slug>) answers a real HTTP 404, as Google Search Central and RFC
 * 9110 expect, instead of a 200 page that says "not found" (a "soft 404", QA
 * D-06). Those pages render inside a loading boundary, which starts the
 * response with 200 before the page can call notFound(); the Next.js docs
 * advise checking in Proxy instead (loading.md, "Status codes").
 *
 * Only a confirmed 404 from the API counts as missing. A timeout, a sleeping
 * backend or any other error is "unknown" and the page loads as before, so an
 * outage never turns real pages into 404s.
 */

import { isSitePage } from './sitePages';

export type ResourceStatus = 'found' | 'missing' | 'unknown';

/** Set by E2E specs that fake the API in the browser (e2e/apiMocks.ts); honoured only with E2E_ALLOW_API_MOCKS=1. */
export const E2E_API_MOCKS_COOKIE = 'nb_e2e_api_mocks';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Pages of their own beside the dynamic routes (app/(app)/products/*,
 * app/(app)/showroom/*). test/publicResourceStatus.test.ts fails when a new
 * sibling page is added without being listed here.
 */
export const PRODUCT_PAGES = new Set(['create', 'edit', 'scan']);
export const SHOWROOM_PAGES = new Set(['create', 'samples', 'templates']);

/** The public API request that answers whether the page's resource exists, or why it can't. */
export type ResourceLookup = { apiPath: string } | { missing: true } | null;

/**
 * For /products/<id> and /showroom/<slug>: the public API path to ask, or
 * { missing: true } when the URL itself can't name a resource (a product id
 * that is not a UUID). null for every other path.
 */
function decode(segment: string): string | null {
  try { return decodeURIComponent(segment); } catch { return null; }
}

export function publicResourceLookup(pathname: string): ResourceLookup {
  const product = /^\/products\/([^/]+)\/?$/.exec(pathname);
  if (product) {
    const id = decode(product[1]);
    if (id === null) return { missing: true };
    if (PRODUCT_PAGES.has(id)) return null;
    return UUID.test(id) ? { apiPath: `/api/products/${id}?count_view=false` } : { missing: true };
  }
  // Also its other pages, such as /showroom/<slug>/menu (lib/sitePages.ts).
  const showroom = /^\/showroom\/([^/]+)(?:\/([^/]+))?\/?$/.exec(pathname);
  if (showroom && (!showroom[2] || isSitePage(showroom[2]))) {
    const slug = decode(showroom[1]);
    if (slug === null) return { missing: true };
    if (SHOWROOM_PAGES.has(slug)) return null;
    if (!slug || slug.length > 120) return { missing: true };
    return { apiPath: `/api/showrooms/slug/${encodeURIComponent(slug)}?count_view=false` };
  }
  return null;
}

/**
 * Whether a request is a full page load (first visit, reload, a crawler),
 * the only kind whose HTTP status search engines see. Client-side navigations
 * (RSC requests) and link prefetches skip the check: a page of product cards
 * prefetches every product, and checking each one held /marketplace open in
 * CI. Those still show the page's own "not found" message to users.
 */
export function isFullPageLoad(headers: Headers): boolean {
  if (headers.get('rsc') === '1' || headers.has('next-router-prefetch')) return false;
  const purpose = `${headers.get('purpose') ?? ''} ${headers.get('sec-purpose') ?? ''}`.toLowerCase();
  return !purpose.includes('prefetch');
}

/** Asks the public API; only its 404 means missing. */
export async function checkPublicResource(
  apiBase: string,
  apiPath: string,
  { timeoutMs = 1500, fetchImpl = fetch }: { timeoutMs?: number; fetchImpl?: typeof fetch } = {},
): Promise<ResourceStatus> {
  try {
    const res = await fetchImpl(`${apiBase.replace(/\/$/, '')}${apiPath}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    });
    if (res.status === 404) return 'missing';
    return res.ok ? 'found' : 'unknown';
  } catch {
    return 'unknown';
  }
}
