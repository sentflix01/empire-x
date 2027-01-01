'use client';
import PageSuspense from '@/components/PageSuspense';
import Orders from '@/views/Orders';

/** useSearchParams (the filters from My business) needs a Suspense boundary. */
export default function Page() {
  return <PageSuspense fallback={null}><Orders /></PageSuspense>;
}
