'use client';
import { Suspense } from 'react';
import Orders from '@/views/Orders';

/** useSearchParams (the filters from My business) needs a Suspense boundary. */
export default function Page() {
  return <Suspense fallback={null}><Orders /></Suspense>;
}
