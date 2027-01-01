'use client';
import PageSuspense from '@/components/PageSuspense';
import ForgotPassword from '@/views/ForgotPassword';

export default function Page() {
  return (
    <PageSuspense fallback={null}>
      <ForgotPassword />
    </PageSuspense>
  );
}
