import PageSuspense from '@/components/PageSuspense';
import Marketplace, { type MarketplaceInitialPage } from '@/views/Marketplace';
import { loadPublicMarketplacePage } from '@/lib/sharePreview';

// Server component: the first 24 listings are in the first HTML (search
// engines, slow connections); the client view refreshes and paginates.
export default async function Page() {
  const initialPage = await loadPublicMarketplacePage() as unknown as MarketplaceInitialPage | null;
  return (
    <PageSuspense fallback={null}>
      <Marketplace initialPage={initialPage} />
    </PageSuspense>
  );
}
