'use client';
import { Suspense } from 'react';
import BusinessTours from '@/views/BusinessTours';

export default function Page() {
  return (
    <Suspense fallback={null}>
      <BusinessTours />
    </Suspense>
  );
}
