'use client';
import { Suspense } from 'react';
import BusinessDeliveries from '@/views/BusinessDeliveries';

export default function Page() {
  return (
    <Suspense fallback={null}>
      <BusinessDeliveries />
    </Suspense>
  );
}
