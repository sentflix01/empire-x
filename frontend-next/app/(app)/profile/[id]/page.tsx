import PageSuspense from '@/components/PageSuspense';
import type { Metadata } from 'next';
import Profile from '@/views/Profile';
import JsonLd from '@/components/seo/JsonLd';
import { profileMetadata, profileBusinessJsonLd } from '@/lib/sharePreview';

// Server component so business profiles get their own title, description,
// link preview and LocalBusiness structured data; personal profiles (sign-in
// only) are marked noindex. The profile itself is still the client view.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return profileMetadata(id);
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const structuredData = await profileBusinessJsonLd(id);
  return (
    <>
      <JsonLd data={structuredData} />
      <PageSuspense fallback={null}>
        <Profile />
      </PageSuspense>
    </>
  );
}
