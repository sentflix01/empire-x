/**
 * PUBLIC showroom page (by slug) — canonical share/QR target.
 * Slugs are the stable, human-readable shareable identifier
 * (e.g. /showroom/acme-cafe-1735...). Outside the auth-gated (app)
 * route group so anonymous visitors can open it without login.
 * Server component so shared links get a real preview (generateMetadata);
 * the interactive page is the client ShowroomView.
 */
import type { Metadata } from 'next';
import ShowroomView from '@/views/ShowroomView';
import MainContent from '@/components/layout/MainContent';
import QrVisitorActions from '@/components/showroom/QrVisitorActions';
import { showroomMetadata, showroomJsonLd, loadPublicShowroom } from '@/lib/sharePreview';
import JsonLd from '@/components/seo/JsonLd';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return showroomMetadata(slug);
}

export default async function PublicShowroomBySlugPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [structuredData, initialShowroom] = await Promise.all([showroomJsonLd(slug), loadPublicShowroom(slug)]);
  return (
    <MainContent className="min-h-screen bg-background px-4 py-6">
      <JsonLd data={structuredData} />
      <QrVisitorActions />
      <ShowroomView initialShowroom={initialShowroom} />
    </MainContent>
  );
}
