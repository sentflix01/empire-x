/**
 * lib/sharePreview.ts — Server-side link-preview metadata for shared pages.
 *
 * Reads /api/share-preview (public fields only, no view counting) so links to
 * a business site or product unfurl on other apps with the right name,
 * description and image. Falls back to the site defaults when the API is slow.
 * A page the API reports as not public (private business, unpublished or
 * hidden) is marked noindex so search engines drop it (decision §7).
 */
import type { Metadata } from 'next';

/** The API answered that this page is not public. */
const NOT_PUBLIC = Symbol('not-public');

type Rating = { average: number; count: number } | null;
type Preview = {
  title?: string | null; description?: string | null; image?: string | null;
  price?: number | null; currency?: string | null;
  in_stock?: boolean; category?: string | null; brand?: string | null; business_name?: string | null;
  rating?: Rating;
};

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001').replace(/\/$/, '');

async function loadPreview(path: string): Promise<Preview | typeof NOT_PUBLIC | null> {
  try {
    const res = await fetch(`${API_BASE}/api/share-preview/${path}`, {
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 300 },
    });
    if (res.status === 404) return NOT_PUBLIC;
    if (!res.ok) return null;
    return (await res.json()) as Preview;
  } catch {
    return null;
  }
}

function build(preview: Preview | typeof NOT_PUBLIC | null, pathname: string, fallbackTitle: string, extraDescription?: string): Metadata {
  if (preview === NOT_PUBLIC) return { title: fallbackTitle, robots: { index: false, follow: false } };
  if (!preview?.title) return { title: fallbackTitle };
  const description = [extraDescription, preview.description].filter(Boolean).join(' · ') || 'On Nodbusiness';
  const images = preview.image ? [preview.image] : undefined;
  return {
    title: preview.title,
    description,
    alternates: { canonical: pathname },
    openGraph: { title: preview.title, description, url: pathname, type: 'website', siteName: 'Nodbusiness', ...(images ? { images } : {}) },
    twitter: { card: images ? 'summary_large_image' : 'summary', title: preview.title, description, ...(images ? { images } : {}) },
  };
}

export async function showroomMetadata(slug: string): Promise<Metadata> {
  const preview = await loadPreview(`showroom/${encodeURIComponent(slug)}`);
  return build(preview, `/showroom/${encodeURIComponent(slug)}`, 'Business on Nodbusiness');
}

export async function productMetadata(id: string): Promise<Metadata> {
  const preview = await loadPreview(`product/${encodeURIComponent(id)}`);
  const price = preview && preview !== NOT_PUBLIC && preview.price != null ? `${preview.price.toLocaleString('en-US')} ${preview.currency ?? 'ETB'}` : undefined;
  return build(preview, `/products/${encodeURIComponent(id)}`, 'Product on Nodbusiness', price);
}

// ── Structured data (schema.org JSON-LD) ──────────────────────────────────────
// Lets search engines show the name, price, stock and rating in results. Built
// only from the same public preview (a page the API reports as not public gets
// none). fetch() with the same URL and revalidate is deduplicated by Next.js,
// so generateMetadata and the page share one request.

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://nodbusiness.vercel.app').replace(/\/$/, '');

function aggregateRating(rating: Rating | undefined) {
  if (!rating || !(rating.count > 0) || !(rating.average > 0)) return undefined;
  return { '@type': 'AggregateRating', ratingValue: Number(rating.average.toFixed(1)), reviewCount: rating.count, bestRating: 5, worstRating: 1 };
}

export async function productJsonLd(id: string): Promise<Record<string, unknown> | null> {
  const preview = await loadPreview(`product/${encodeURIComponent(id)}`);
  if (!preview || preview === NOT_PUBLIC || !preview.title) return null;
  const url = `${SITE_URL}/products/${encodeURIComponent(id)}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: preview.title,
    url,
    ...(preview.description ? { description: preview.description } : {}),
    ...(preview.image ? { image: [preview.image] } : {}),
    ...(preview.category ? { category: preview.category } : {}),
    ...(preview.brand ? { brand: { '@type': 'Brand', name: preview.brand } } : {}),
    ...(preview.price != null ? {
      offers: {
        '@type': 'Offer',
        url,
        price: preview.price,
        priceCurrency: preview.currency ?? 'ETB',
        availability: preview.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      },
    } : {}),
    ...(aggregateRating(preview.rating) ? { aggregateRating: aggregateRating(preview.rating) } : {}),
  };
}

export async function showroomJsonLd(slug: string): Promise<Record<string, unknown> | null> {
  const preview = await loadPreview(`showroom/${encodeURIComponent(slug)}`);
  if (!preview || preview === NOT_PUBLIC || !preview.title) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: preview.business_name || preview.title,
    url: `${SITE_URL}/showroom/${encodeURIComponent(slug)}`,
    ...(preview.description ? { description: preview.description } : {}),
    ...(preview.image ? { image: preview.image } : {}),
    ...(aggregateRating(preview.rating) ? { aggregateRating: aggregateRating(preview.rating) } : {}),
  };
}

/**
 * The public product record (same response the browser gets from
 * GET /api/products/:id as a guest), for server rendering. null when the
 * product is not public, the id is malformed, or the API is slow; the page
 * then loads it in the browser as before.
 */
export async function loadPublicProduct(id: string): Promise<Record<string, unknown> | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  try {
    // count_view=false: this render is not a visit (search engines and link
    // previews fetch it too); the browser's own request counts the view.
    const res = await fetch(`${API_BASE}/api/products/${encodeURIComponent(id)}?count_view=false`, {
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const product = await res.json() as Record<string, unknown>;
    return product && typeof product === 'object' && String(product.id) === id ? product : null;
  } catch {
    return null;
  }
}

/**
 * The public showroom record (same response a guest's browser gets from
 * GET /api/showrooms/slug/:slug), for server rendering. null when the site is
 * not public or the API is slow; the page then loads it in the browser as before.
 */
export async function loadPublicShowroom(slug: string): Promise<Record<string, unknown> | null> {
  if (!slug || slug.length > 120) return null;
  try {
    // count_view=false: this render is not a visit; the browser's request counts it.
    const res = await fetch(`${API_BASE}/api/showrooms/slug/${encodeURIComponent(slug)}?count_view=false`, {
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const showroom = await res.json() as Record<string, unknown>;
    return showroom && typeof showroom === 'object' && showroom.slug === slug ? showroom : null;
  } catch {
    return null;
  }
}

/**
 * /profile/:id — a person with a public business gets that business's title,
 * description and image. Anyone else (personal profiles are sign-in only, or a
 * private/unpaid business) is marked noindex so search engines do not index
 * a sign-in screen.
 */
export async function profileMetadata(userId: string): Promise<Metadata> {
  const preview = await loadPreview(`business/${encodeURIComponent(userId)}`);
  if (!preview || preview === NOT_PUBLIC || !preview.title) {
    return { title: 'Profile', robots: { index: false, follow: true } };
  }
  return build(preview, `/profile/${encodeURIComponent(userId)}`, 'Business on Nodbusiness', preview.category ?? undefined);
}

export async function profileBusinessJsonLd(userId: string): Promise<Record<string, unknown> | null> {
  const preview = await loadPreview(`business/${encodeURIComponent(userId)}`);
  if (!preview || preview === NOT_PUBLIC || !preview.title) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: preview.business_name || preview.title,
    url: `${SITE_URL}/profile/${encodeURIComponent(userId)}`,
    ...(preview.description ? { description: preview.description } : {}),
    ...(preview.image ? { image: preview.image } : {}),
    ...(aggregateRating(preview.rating) ? { aggregateRating: aggregateRating(preview.rating) } : {}),
  };
}

/**
 * The first marketplace page a guest sees (same request as the browser's
 * GET /api/products?status=active&sort=-created_at&limit=24), for server
 * rendering. null when the API is slow or fails; the page then loads in the
 * browser as before.
 */
export async function loadPublicMarketplacePage(): Promise<{ products: Array<Record<string, unknown>>; next_cursor: string | null } | null> {
  try {
    const res = await fetch(`${API_BASE}/api/products?status=active&sort=-created_at&limit=24`, {
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const data = await res.json() as unknown;
    const rows = Array.isArray(data) ? data : Array.isArray((data as { products?: unknown })?.products) ? (data as { products: unknown[] }).products : null;
    if (!rows) return null;
    const next = (data as { next_cursor?: unknown })?.next_cursor;
    return { products: rows as Array<Record<string, unknown>>, next_cursor: typeof next === 'string' ? next : null };
  } catch {
    return null;
  }
}
