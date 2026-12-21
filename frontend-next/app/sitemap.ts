import type { MetadataRoute } from 'next';
import { GUIDE } from '@/lib/sellerGuide';

const BASE = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3002';
const API = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';

interface SitemapShowroom { slug: string | null; id: string; updated_at: string }
interface SitemapBusiness { owner_id: string; updated_at: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Public business pages (/profile/:ownerId), audit F-009. Empty when the API is unreachable. */
async function businessRoutes(): Promise<MetadataRoute.Sitemap> {
  try {
    const res = await fetch(`${API}/api/share-preview/sitemap/businesses`, { next: { revalidate: 3600 }, headers: { 'X-Real-Only': '1' }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return [];
    const rows: SitemapBusiness[] = await res.json();
    return rows.filter((b) => UUID.test(b.owner_id)).map((b) => ({
      url: `${BASE}/profile/${b.owner_id}`,
      lastModified: new Date(b.updated_at),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    }));
  } catch {
    return [];
  }
}

/** Same rule as backend SLUG_RE. Older rows can hold slugs like "-" from before it existed. */
const VALID_SLUG = /^[a-z0-9](?:[a-z0-9-]{1,78})[a-z0-9]$/;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: BASE, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${BASE}/landing`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE}/showrooms`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${BASE}/marketplace`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${BASE}/businesses`, lastModified: now, changeFrequency: 'daily', priority: 0.7 },
    { url: `${BASE}/community-guidelines`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
    // /login and /register are left out: sign-in pages have no search value.
    // Seller guide ("Before you publish"): public rules pages.
    { url: `${BASE}/guide`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    ...GUIDE.map((g) => ({ url: `${BASE}/guide/${g.slug}`, lastModified: now, changeFrequency: 'monthly' as const, priority: 0.4 })),
  ];

  const businesses = await businessRoutes();
  try {
    // A sleeping backend must not hold the sitemap for a minute (NB-352): 5 s, then the static routes only.
    const res = await fetch(`${API}/api/showrooms/sitemap-data`, {
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 3600 },
      headers: { 'X-Real-Only': '1' },
    });
    if (res.ok) {
      const showrooms: SitemapShowroom[] = await res.json();
      const showroomRoutes = showrooms.map((s) => ({
        url: s.slug && VALID_SLUG.test(s.slug) ? `${BASE}/showroom/${s.slug}` : `${BASE}/showrooms/${s.id}`,
        lastModified: new Date(s.updated_at),
        changeFrequency: 'weekly' as const,
        priority: 0.7,
      }));
      return [...staticRoutes, ...showroomRoutes, ...businesses];
    }
  } catch {
    // Fallback to static routes if API is unreachable
  }

  return [...staticRoutes, ...businesses];
}
