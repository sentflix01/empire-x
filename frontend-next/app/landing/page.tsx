import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { Noto_Sans_Ethiopic } from 'next/font/google';
import LandingContent from '@/components/landing/LandingContent';
import { SHOWROOM_TEMPLATES } from '@/lib/showroomTemplates';
import { CONTACT_EMAIL, LEGAL_ADDRESS, LEGAL_NAME } from '@/lib/legalIdentity';

// Amharic glyphs (Inter has none). Self-hosted by next/font at build time and not preloaded:
// with the Ethiopic subset only, a browser downloads it only when Amharic text is on screen.
const ethiopic = Noto_Sans_Ethiopic({ subsets: ['ethiopic'], weight: ['400', '600', '700', '800'], display: 'swap', variable: '--font-ethiopic', preload: false });

// Force dynamic rendering so Next.js serves this page from the server on
// every request. This ensures the Content-Security-Policy header set in
// next.config.ts (including 'unsafe-inline') is applied and not bypassed
// by Vercel's CDN static cache.
export const dynamic = 'force-dynamic';

const description =
  'Share your moments, build your showroom and buy or sell with anyone. People, creators and businesses connect, share and trade in one app.';

export const metadata: Metadata = {
  // absolute: the root template would add "| Nodbusiness" a second time.
  title: { absolute: 'Nodbusiness: build, connect, share, buy and sell in one app' },
  description,
  // "/" only redirects (guests to here, members to /feed), so this page is its own canonical address.
  alternates: { canonical: '/landing' },
  openGraph: {
    title: 'Nodbusiness: build, connect, share, buy and sell in one app',
    description,
    // A 1200×630 raster card (many apps do not show SVG previews; NU-14).
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Nodbusiness' }],
  },
};

/** The page itself is components/landing/LandingContent.tsx (translatable text). */
export default async function LandingPage() {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const site = process.env.NEXT_PUBLIC_APP_URL || 'https://nodbusiness.vercel.app';
  // Organization and WebSite structured data (Google Search Central); escaped as the Next.js JSON-LD guide shows.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${site}/#organization`, name: LEGAL_NAME, url: site, logo: `${site}/apple-touch-icon.png`, email: CONTACT_EMAIL, address: LEGAL_ADDRESS },
      { '@type': 'WebSite', '@id': `${site}/#website`, name: 'Nodbusiness', url: site, inLanguage: ['en', 'am'], publisher: { '@id': `${site}/#organization` } },
    ],
  };
  return (
    <div className={ethiopic.variable} style={{ fontFamily: 'var(--font-body), var(--font-ethiopic), sans-serif' }}>
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      {/* Counted from the template registry so the page never states a number the product doesn't have. */}
      <LandingContent templateCount={Object.keys(SHOWROOM_TEMPLATES).length} />
    </div>
  );
}
