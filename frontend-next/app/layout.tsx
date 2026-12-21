import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { Inter, Noto_Sans_Ethiopic } from 'next/font/google';
import './globals.css';
import Providers from './providers';
import GoogleSignInInit from '@/components/GoogleSignInInit';
import WebVitals from '@/components/WebVitals';
import { BRAND } from '@/lib/brandAssets';

// Load Inter via next/font so the --font-body CSS variable is backed by a
// real font file. Without this import the browser silently falls back to
// ui-sans-serif (system font) even though Inter is declared in globals.css.
const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-body',
});

// Amharic (and Tigrinya, Ge'ez) text in Noto Sans Ethiopic (audit NB-339):
// Inter has no Ethiopic letters, so each phone drew them in whatever system
// font it had, or as boxes. The font's unicode-range limits it to Ethiopic
// characters, so a browser downloads it only for a page that shows Ethiopic
// text; it is not preloaded, so English pages pay nothing. Proposed, owner to
// confirm (project-brain/DECISIONS.md, 2026-12-21).
const ethiopic = Noto_Sans_Ethiopic({
  subsets: ['ethiopic'],
  display: 'swap',
  preload: false,
  variable: '--font-ethiopic',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3002'),
  title: {
    default: 'Nodbusiness',
    template: '%s | Nodbusiness',
  },
  description: 'Build a guided online showroom for your local business, connect with customers, and manage product orders in one place.',
  keywords: ['local business', 'marketplace', 'showroom', 'products', 'orders', 'ecommerce'],
  authors: [{ name: 'Nodbusiness' }],
  creator: 'Nodbusiness',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: process.env.NEXT_PUBLIC_APP_URL || 'https://nodbusiness.vercel.app',
    siteName: 'Nodbusiness',
    title: 'Nodbusiness — Africa\'s Superapp',
    description: 'Guided business showrooms, local product discovery, ordering, and customer connections.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: "Nodbusiness — Africa's Superapp" }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nodbusiness',
    description: 'Africa\'s Superapp — Social · Commerce · Services',
    images: ['/opengraph-image'],
  },
  manifest: '/manifest.json',
  icons: {
    icon: BRAND.favicon,
    shortcut: BRAND.favicon,
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)',  color: '#0f172a' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: 'cover', // enables safe-area-inset on iPhone notch/home bar
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Set per request by proxy.ts for the Content-Security-Policy (audit F-016).
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning // needed for next-themes dark mode
      className={`${inter.variable} ${ethiopic.variable}`}
    >
      <body className="min-h-screen bg-background text-foreground antialiased" suppressHydrationWarning>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-skip focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:shadow-lg"
        >
          Skip to main content
        </a>
        <GoogleSignInInit />
        <WebVitals />
        <Providers nonce={nonce}>{children}</Providers>
      </body>
    </html>
  );
}
