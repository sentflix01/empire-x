'use client';
import PageSuspense from '@/components/PageSuspense';
import Search from '@/views/Search';

export default function Page() {
  return (
    <PageSuspense fallback={null}>
      <Search />
    </PageSuspense>
  );
}

