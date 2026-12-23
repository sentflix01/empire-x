'use client';
import { Suspense } from 'react';
import MyBusiness from '@/views/MyBusiness';

export default function Page() {
  return (
    <Suspense fallback={null}>
      <MyBusiness />
    </Suspense>
  );
}
