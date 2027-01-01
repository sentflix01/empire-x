'use client';
import PageSuspense from '@/components/PageSuspense';
import ResetPassword from '@/views/ResetPassword';

export default function Page() {
  return (
    <PageSuspense fallback={null}>
      <ResetPassword />
    </PageSuspense>
  );
}

