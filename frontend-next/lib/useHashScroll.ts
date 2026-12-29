'use client';
import { useEffect } from 'react';

/** Long enough for the sections above to load on a slow phone, short enough not to surprise. */
const SETTLE_MS = 4000;

/**
 * Opens the page at the section named in the address (`#payment-accounts`).
 * The browser's own jump happens before a client-rendered section exists, and
 * sections above it that load later push it down again. So this scrolls when
 * `ready`, and again while the page is still growing, until the person
 * scrolls, taps or types.
 */
export function useHashScroll(ready: boolean): void {
  useEffect(() => {
    let id = '';
    try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
    if (!ready || !id) return;
    const show = () => document.getElementById(id)?.scrollIntoView({ block: 'start' });
    show();
    const grown = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(show);
    grown?.observe(document.body);
    const taken = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    const stop = () => {
      grown?.disconnect();
      window.clearTimeout(timer);
      taken.forEach((name) => window.removeEventListener(name, stop));
    };
    const timer = window.setTimeout(stop, SETTLE_MS);
    taken.forEach((name) => window.addEventListener(name, stop, { passive: true }));
    return stop;
  }, [ready]);
}
