'use client';
import { useEffect, useEffectEvent } from 'react';
import { PAGE_ACTION_EVENT, takePageAction, type PageAction } from '@/lib/quickActions';

/** Runs `run` when the quick actions menu asked for `action`: on opening the page, or while it is open. */
export function usePageAction(action: PageAction, run: () => void): void {
  const check = useEffectEvent(() => { if (takePageAction(action)) run(); });
  useEffect(() => {
    const onRequest = () => check();
    onRequest();
    window.addEventListener(PAGE_ACTION_EVENT, onRequest);
    return () => window.removeEventListener(PAGE_ACTION_EVENT, onRequest);
  }, []);
}
