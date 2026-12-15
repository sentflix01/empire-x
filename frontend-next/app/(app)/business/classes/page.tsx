'use client';
import { Suspense } from 'react';
import BusinessClasses from '@/views/BusinessClasses';

export default function Page() {
  return (
    <Suspense fallback={null}>
      <BusinessClasses />
    </Suspense>
  );
}
