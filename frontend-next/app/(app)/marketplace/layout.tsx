import type { Metadata } from 'next';

// Its own title, description and canonical address for search engines and
// link previews; the page itself is a client component.
export const metadata: Metadata = {
  title: 'Marketplace',
  description: 'Buy products and services directly from local sellers and businesses on Nodbusiness.',
  alternates: { canonical: '/marketplace' },
  openGraph: { title: 'Marketplace · Nodbusiness', description: 'Buy products and services directly from local sellers and businesses on Nodbusiness.', url: '/marketplace' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
