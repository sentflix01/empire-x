'use client';
import { Suspense } from 'react';
import BusinessWebsite from '@/views/BusinessWebsite';

/** useSearchParams (which business) needs a Suspense boundary. */
export default function Page() {
  return <Suspense fallback={null}><BusinessWebsite /></Suspense>;
}
