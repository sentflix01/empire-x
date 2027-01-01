'use client';
import PageSuspense from '@/components/PageSuspense';
import BusinessDeliveries from '@/views/BusinessDeliveries';

export default function Page() {
  return (
    <PageSuspense fallback={null}>
      <BusinessDeliveries />
    </PageSuspense>
  );
}
