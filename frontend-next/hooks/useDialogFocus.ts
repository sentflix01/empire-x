'use client';
/**
 * useDialogFocus — moves keyboard focus into a dialog when it opens and puts
 * it back on the control that opened it when the dialog closes (WCAG 2.4.3
 * Focus Order). Pass a ref to the dialog panel; it needs tabIndex={-1}.
 * `ready` delays the first focus until a portal has mounted.
 */
import { useEffect, type RefObject } from 'react';

export function useDialogFocus(ref: RefObject<HTMLElement | null>, ready = true) {
  useEffect(() => {
    if (!ready) return;
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    return () => {
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    };
  }, [ready, ref]);
}
