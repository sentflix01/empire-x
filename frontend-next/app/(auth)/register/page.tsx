'use client';
import PageSuspense from '@/components/PageSuspense';
import Register from '@/views/Register';

export default function RegisterPage() {
  return (
    <PageSuspense>
      <Register />
    </PageSuspense>
  );
}

