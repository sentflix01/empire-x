'use client';
/**
 * DialogPanel — the panel of a hand-built modal (audit NB-332). It says it is
 * a dialog and what it is called, takes and keeps keyboard focus, gives it
 * back to the control that opened it, and closes on Escape. Draw it only
 * while the dialog is open, inside your own backdrop.
 *
 * For a new dialog prefer `components/ui/dialog.tsx` (Radix); use this one
 * where the markup already exists or must stay inside its parent.
 */
import React, { useEffect, useRef } from 'react';
import { useDialogFocus } from '@/hooks/useDialogFocus';

interface DialogPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  /** The dialog's name for screen readers. */
  label: string;
  onClose: () => void;
}

export default function DialogPanel({ label, onClose, className = '', children, ...rest }: DialogPanelProps) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useDialogFocus(ref);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // A dialog opened from this one closes first.
      const active = document.activeElement;
      const layer = active?.closest('[role="dialog"],[role="alertdialog"],[role="listbox"],[role="menu"]');
      if (layer && layer !== ref.current && !layer.contains(ref.current)) return;
      close.current();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);
  return (
    <div {...rest} ref={ref} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} className={`outline-none ${className}`}>
      {children}
    </div>
  );
}
