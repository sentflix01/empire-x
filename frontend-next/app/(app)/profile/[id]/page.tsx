import { Suspense } from 'react';
import type { Metadata } from 'next';
import Profile from '@/views/Profile';
import JsonLd from '@/components/seo/JsonLd';
import { profileMetadata, profileBusinessJsonLd, loadPublicBusinessProfile } from '@/lib/sharePreview';

// Server component so business profiles get their own title, description,
// link preview and LocalBusiness structured data; personal profiles (sign-in
// only) are marked noindex. The profile itself is still the client view; a
// guest (or a search engine) sees the public business, rendered here on the
// server, instead of a sign-in prompt (audit NB-323).
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return profileMetadata(id);
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [structuredData, publicBusiness] = await Promise.all([profileBusinessJsonLd(id), loadPublicBusinessProfile(id)]);
  return (
    <>
      <JsonLd data={structuredData} />
      <Suspense fallback={null}>
        <Profile publicBusiness={publicBusiness} />
      </Suspense>
    </>
  );
}
