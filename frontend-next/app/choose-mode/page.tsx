'use client';

import { useEffect } from 'react';
import PageSuspense from '@/components/PageSuspense';
import { useSearchParams } from 'next/navigation';
import { safeReturnPath } from '@/lib/safeReturnPath';

function LegacyAccountChooserRedirect() {
  const params = useSearchParams();

  useEffect(() => {
    const destination = new URL(params.get('intent') === 'signup' ? '/register' : '/login', window.location.origin);
    const returnTo = params.get('return');
    const safe = safeReturnPath(returnTo, '');
    if (safe) destination.searchParams.set('return', safe);
    window.location.replace(destination.toString());
  }, [params]);

  return <main id="main-content" className="flex min-h-screen items-center justify-center bg-background text-foreground" aria-live="polite">Taking you to sign in…</main>;
}

export default function ChooseModePage() {
  return <PageSuspense fallback={<main id="main-content" className="flex min-h-screen items-center justify-center bg-background text-foreground">Loading…</main>}><LegacyAccountChooserRedirect /></PageSuspense>;
}
