'use client';
import { Suspense } from 'react';
import OwnerPage from '@/components/business/OwnerPage';
import BusinessAnalytics from '@/views/BusinessAnalytics';

export default function Page() {
  return (
    <Suspense fallback={null}>
      <OwnerPage><BusinessAnalytics /></OwnerPage>
    </Suspense>
  );
}

