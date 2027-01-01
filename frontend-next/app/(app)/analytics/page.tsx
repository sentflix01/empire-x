'use client';
import PageSuspense from '@/components/PageSuspense';
import OwnerPage from '@/components/business/OwnerPage';
import BusinessAnalytics from '@/views/BusinessAnalytics';

export default function Page() {
  return (
    <PageSuspense fallback={null}>
      <OwnerPage><BusinessAnalytics /></OwnerPage>
    </PageSuspense>
  );
}

