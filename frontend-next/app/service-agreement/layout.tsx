import type { Metadata } from 'next';

// A page title of its own (WCAG 2.4.2, audit NB-297); the page is a client
// component, so the metadata lives here. The root template adds " | Nodbusiness".
export const metadata: Metadata = {
  title: 'Service agreement',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
