'use client';
/**
 * useDialogFocus — keyboard focus for a hand-built modal dialog (WAI-ARIA APG
 * Dialog (Modal) pattern; WCAG 2.4.3 Focus Order, 2.4.11 Focus Not Obscured):
 *
 * - moves focus into the dialog when it opens (pass a ref to the dialog
 *   panel; it needs tabIndex={-1}); `ready` delays this until a portal has
 *   mounted;
 * - keeps focus inside while it is open: Tab on the last focusable control
 *   wraps to the first and Shift+Tab on the first wraps to the last, and focus
 *   that lands outside (a click on the page behind, a screen reader moving
 *   focus) is brought back (audit NB-300);
 * - puts focus back on the control that opened it when the dialog closes.
 *
 * Only the most recently opened dialog traps focus, so a dialog opened from
 * another one works. Focus that moves into another dialog or popover (for
 * example a Radix select or dialog in a portal) is left alone.
 */
import { useEffect, type RefObject } from 'react';

const FOCUSABLE = [
  'a[href]', 'area[href]', 'button:not([disabled])', 'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])', 'textarea:not([disabled])', 'iframe', 'audio[controls]', 'video[controls]',
  '[contenteditable]:not([contenteditable="false"])', '[tabindex]:not([tabindex="-1"])',
].join(',');

/** Focusable, visible elements inside a container, in DOM (tab) order. */
export function focusableIn(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => {
    if (el.closest('[inert]') || el.getAttribute('aria-hidden') === 'true') return false;
    // jsdom has no layout; in a browser, skip elements that are not rendered.
    const style = typeof window !== 'undefined' ? window.getComputedStyle(el) : null;
    return !style || (style.display !== 'none' && style.visibility !== 'hidden');
  });
}

/** Open dialogs, innermost last. Only the last one traps focus. */
const openDialogs: Array<RefObject<HTMLElement | null>> = [];

/** Focus inside another dialog, popover or listbox (often a Radix portal) is not ours to move. */
function inOtherLayer(target: Element, container: HTMLElement): boolean {
  const layer = target.closest('[role="dialog"],[role="alertdialog"],[role="listbox"],[role="menu"],[data-radix-popper-content-wrapper]');
  return !!layer && !container.contains(layer);
}

/**
 * `autoFocus: false` leaves the first focus to the dialog itself (for example
 * a search box it focuses), keeping the trap and the return of focus. Call
 * the hook before that dialog's own focusing effect, so the opener is still
 * the focused element when the hook records it.
 */
export function useDialogFocus(ref: RefObject<HTMLElement | null>, ready = true, { autoFocus = true }: { autoFocus?: boolean } = {}) {
  useEffect(() => {
    if (!ready) return;
    const opener = document.activeElement as HTMLElement | null;
    if (autoFocus) ref.current?.focus({ preventScroll: true });
    openDialogs.push(ref);
    const isTop = () => openDialogs[openDialogs.length - 1] === ref;

    const onKeyDown = (e: KeyboardEvent) => {
      const container = ref.current;
      if (e.key !== 'Tab' || !container || !isTop() || e.defaultPrevented) return;
      const active = document.activeElement;
      if (active && !container.contains(active) && inOtherLayer(active, container)) return;
      const items = focusableIn(container);
      if (items.length === 0) { e.preventDefault(); container.focus({ preventScroll: true }); return; }
      const first = items[0];
      const last = items[items.length - 1];
      const inside = !!active && container.contains(active);
      if (e.shiftKey && (!inside || active === first || active === container)) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && (!inside || active === last)) {
        e.preventDefault(); first.focus();
      }
    };
    const onFocusIn = (e: FocusEvent) => {
      const container = ref.current;
      const target = e.target as Element | null;
      if (!container || !target || !isTop() || container.contains(target) || inOtherLayer(target, container)) return;
      (focusableIn(container)[0] ?? container).focus({ preventScroll: true });
    };
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('focusin', onFocusIn);
      const i = openDialogs.lastIndexOf(ref);
      if (i >= 0) openDialogs.splice(i, 1);
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    };
  }, [ready, ref, autoFocus]);
}
