/**
 * PUBLIC showroom page (by slug) — canonical share/QR target.
 * Slugs are the stable, human-readable shareable identifier
 * (e.g. /showroom/acme-cafe-1735...). Outside the auth-gated (app)
 * route group so anonymous visitors can open it without login.
 * Server component so shared links get a real preview (generateMetadata);
 * layout.tsx draws the website, on this and on its other pages.
 */
import type { Metadata } from 'next';
import { showroomMetadata } from '@/lib/sharePreview';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return showroomMetadata(slug);
}

export default function PublicShowroomBySlugPage() {
  return null;
}
