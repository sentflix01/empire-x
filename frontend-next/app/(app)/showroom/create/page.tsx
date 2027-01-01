'use client';
import PageSuspense from '@/components/PageSuspense';
import ShowroomWizard from '@/views/ShowroomWizard';

export default function ShowroomCreatePage() {
  return (
    <PageSuspense fallback={null}>
      <ShowroomWizard />
    </PageSuspense>
  );
}
