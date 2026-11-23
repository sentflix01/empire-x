import type { Metadata } from 'next';

// Its own title, description and canonical address for search engines and
// link previews; the page itself is a client component.
export const metadata: Metadata = {
  title: 'Showrooms',
  description: 'Browse business websites built on Nodbusiness: shops, salons, restaurants and services.',
  alternates: { canonical: '/showrooms' },
  openGraph: { title: 'Showrooms · Nodbusiness', description: 'Browse business websites built on Nodbusiness: shops, salons, restaurants and services.', url: '/showrooms' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
