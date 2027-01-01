'use client';
import PageSuspense from '@/components/PageSuspense';
import BusinessWebsite from '@/views/BusinessWebsite';

/** useSearchParams (which business) needs a Suspense boundary. */
export default function Page() {
  return <PageSuspense fallback={null}><BusinessWebsite /></PageSuspense>;
}
