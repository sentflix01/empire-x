'use client';
// Not used by any route since audit NB-322 (page.tsx redirects to /profile/<id>); kept, not deleted.
import { Suspense } from 'react';
import Profile from '@/views/Profile';

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Profile />
    </Suspense>
  );
}

