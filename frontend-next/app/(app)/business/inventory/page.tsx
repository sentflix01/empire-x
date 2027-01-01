'use client';
import { Suspense } from 'react';
import OwnerPage from '@/components/business/OwnerPage';
import BusinessInventory from '@/views/BusinessInventory';

/** useSearchParams (the filters) needs a Suspense boundary. */
export default function Page() {
  return <Suspense fallback={null}><OwnerPage leftovers="/api/products/mine"><BusinessInventory /></OwnerPage></Suspense>;
}
