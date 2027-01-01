'use client';
import PageSuspense from '@/components/PageSuspense';
import BusinessClasses from '@/views/BusinessClasses';

export default function Page() {
  return (
    <PageSuspense fallback={null}>
      <BusinessClasses />
    </PageSuspense>
  );
}
