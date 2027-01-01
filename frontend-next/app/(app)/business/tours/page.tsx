'use client';
import PageSuspense from '@/components/PageSuspense';
import BusinessTours from '@/views/BusinessTours';

export default function Page() {
  return (
    <PageSuspense fallback={null}>
      <BusinessTours />
    </PageSuspense>
  );
}
