'use client';
import PageSuspense from '@/components/PageSuspense';
import Profile from '@/views/Profile';
import MainContent from '@/components/layout/MainContent';

export default function Page() {
  return (
    <MainContent>
      <PageSuspense fallback={null}>
        <Profile />
      </PageSuspense>
    </MainContent>
  );
}

