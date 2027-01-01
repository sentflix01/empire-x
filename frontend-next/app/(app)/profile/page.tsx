'use client';
import PageSuspense from '@/components/PageSuspense';
import Profile from '@/views/Profile';

export default function Page() {
  return (
    <PageSuspense fallback={null}>
      <Profile />
    </PageSuspense>
  );
}

