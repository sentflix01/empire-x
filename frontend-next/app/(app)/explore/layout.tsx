import type { Metadata } from 'next';

// Its own title, description and canonical address for search engines and
// link previews; the page itself is a client component.
export const metadata: Metadata = {
  title: 'Explore',
  description: 'Trending posts, products and businesses on Nodbusiness.',
  alternates: { canonical: '/explore' },
  openGraph: { title: 'Explore · Nodbusiness', description: 'Trending posts, products and businesses on Nodbusiness.', url: '/explore' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
