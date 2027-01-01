'use client';
import PageSuspense from '@/components/PageSuspense';
import OwnerPage from '@/components/business/OwnerPage';
import BusinessInventory from '@/views/BusinessInventory';

/** useSearchParams (the filters) needs a Suspense boundary. */
export default function Page() {
  return <PageSuspense fallback={null}><OwnerPage leftovers="/api/products/mine"><BusinessInventory /></OwnerPage></PageSuspense>;
}
