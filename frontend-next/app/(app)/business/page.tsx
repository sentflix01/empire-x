'use client';
import PageSuspense from '@/components/PageSuspense';
import MyBusiness from '@/views/MyBusiness';

export default function Page() {
  return (
    <PageSuspense fallback={null}>
      <MyBusiness />
    </PageSuspense>
  );
}
