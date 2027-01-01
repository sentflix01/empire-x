'use client';
import PageSuspense from '@/components/PageSuspense';
import BusinessRooms from '@/views/BusinessRooms';

export default function Page() {
  return (
    <PageSuspense fallback={null}>
      <BusinessRooms />
    </PageSuspense>
  );
}
