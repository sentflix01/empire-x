import type { Metadata } from 'next';

// A page title of its own (WCAG 2.4.2, audit NB-297); the page is a client
// component, so the metadata lives here. The root template adds " | Nodbusiness".
export async function generateMetadata({ params }: { params: Promise<{ name: string }> }): Promise<Metadata> {
  const { name } = await params;
  let tag = name;
  try { tag = decodeURIComponent(name); } catch { /* a malformed address keeps its raw text */ }
  tag = tag.replace(/^#/, '').slice(0, 60);
  return {
    title: `#${tag}`,
    robots: { index: false, follow: false },
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
