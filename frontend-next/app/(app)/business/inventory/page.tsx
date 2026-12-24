'use client';
import { Suspense } from 'react';
import BusinessInventory from '@/views/BusinessInventory';

/** useSearchParams (the filters) needs a Suspense boundary. */
export default function Page() {
  return <Suspense fallback={null}><BusinessInventory /></Suspense>;
}
