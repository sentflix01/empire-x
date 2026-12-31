/**
 * One of a website's other pages, such as /showroom/acme-cafe/menu
 * (lib/sitePages.ts). layout.tsx draws it; this names it for search engines and
 * shared links. An address that is not one of the page names goes to Home.
 */
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { showroomMetadata } from '@/lib/sharePreview';
import { isSitePage } from '@/lib/sitePages';

type Params = { params: Promise<{ slug: string; page: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug, page } = await params;
  return showroomMetadata(slug, page);
}

export default async function PublicShowroomOtherPage({ params }: Params) {
  const { slug, page } = await params;
  if (!isSitePage(page)) redirect(`/showroom/${encodeURIComponent(slug)}`);
  return null;
}
