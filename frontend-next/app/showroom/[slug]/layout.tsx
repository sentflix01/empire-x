/**
 * A public website, on every one of its pages. The website itself is drawn
 * here, not in page.tsx: a layout stays in place when the visitor goes from
 * one page to another, so the site is loaded, and counted as a visit, once.
 */
import ShowroomView from '@/views/ShowroomView';
import MainContent from '@/components/layout/MainContent';
import QrVisitorActions from '@/components/showroom/QrVisitorActions';
import { showroomJsonLd, loadPublicShowroom } from '@/lib/sharePreview';
import JsonLd from '@/components/seo/JsonLd';

export default async function PublicShowroomLayout({ params, children }: { params: Promise<{ slug: string }>; children: React.ReactNode }) {
  const { slug } = await params;
  const [structuredData, initialShowroom] = await Promise.all([showroomJsonLd(slug), loadPublicShowroom(slug)]);
  return (
    <MainContent className="min-h-screen bg-background px-4 py-6">
      <JsonLd data={structuredData} />
      <QrVisitorActions />
      <ShowroomView initialShowroom={initialShowroom} />
      {children}
    </MainContent>
  );
}
