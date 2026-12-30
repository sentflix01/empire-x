'use client';
import { useCallback, useEffect, useRef } from 'react';

/**
 * Asks before unsaved changes are lost: closing or reloading the tab (the
 * browser's own question), and links to another page of the app (`message`).
 * Returns `mayLeave` for buttons that navigate by themselves.
 * Not covered: the browser's Back button inside the app, which cannot be
 * stopped without rewriting the history.
 */
export function useUnsavedWarning(dirty: boolean, message: string): () => boolean {
  const latest = useRef({ dirty, message });
  useEffect(() => { latest.current = { dirty, message }; });
  const mayLeave = useCallback(() => !latest.current.dirty || window.confirm(latest.current.message), []);

  useEffect(() => {
    const onUnload = (event: BeforeUnloadEvent) => { if (latest.current.dirty) event.preventDefault(); };
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (!link?.href || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
      const to = new URL(link.href, window.location.href);
      // Another site or a phone number: the browser asks if the page really unloads.
      if (to.origin !== window.location.origin) return;
      if (to.pathname === window.location.pathname && to.search === window.location.search) return;
      if (!mayLeave()) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener('beforeunload', onUnload);
    document.addEventListener('click', onClick, true); // before the link's own handler
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [mayLeave]);
  return mayLeave;
}
