import type { Metadata } from 'next';

// A page title of its own (WCAG 2.4.2, audit NB-297); the page is a client
// component, so the metadata lives here. The root template adds " | Nodbusiness".
export const metadata: Metadata = {
  title: 'Subscription receipt',
  // Signed-in or utility page: keep it out of search results.
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
