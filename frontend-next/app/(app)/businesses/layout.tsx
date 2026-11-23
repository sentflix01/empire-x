import type { Metadata } from 'next';

// Its own title, description and canonical address for search engines and
// link previews; the page itself is a client component.
export const metadata: Metadata = {
  title: 'Businesses',
  description: 'Find local businesses, see what they offer and contact them directly on Nodbusiness.',
  alternates: { canonical: '/businesses' },
  openGraph: { title: 'Businesses · Nodbusiness', description: 'Find local businesses, see what they offer and contact them directly on Nodbusiness.', url: '/businesses' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
