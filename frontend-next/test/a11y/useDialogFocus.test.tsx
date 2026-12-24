/**
 * useDialogFocus keeps keyboard focus inside a hand-built modal dialog
 * (WAI-ARIA APG Dialog (Modal); WCAG 2.4.3, audit NB-300): Tab wraps at the
 * ends, focus that lands behind the dialog comes back, only the innermost
 * dialog traps, and focus returns to the opener on close.
 */
import React, { useRef, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useDialogFocus } from '@/hooks/useDialogFocus';

function Dialog({ name, onClose, autoFocus = true, children }: { name: string; onClose: () => void; autoFocus?: boolean; children?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, true, { autoFocus });
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={name}>
      <button type="button">{name} first</button>
      <input aria-label={`${name} field`} />
      <button type="button" onClick={onClose}>{name} close</button>
      {children}
    </div>
  );
}

function Page() {
  const [open, setOpen] = useState(false);
  const [inner, setInner] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>Open</button>
      <a href="#behind">Behind</a>
      {open && (
        <Dialog name="Outer" onClose={() => setOpen(false)}>
          <button type="button" onClick={() => setInner(true)}>Open inner</button>
          {inner && <Dialog name="Inner" onClose={() => setInner(false)} />}
        </Dialog>
      )}
    </div>
  );
}

const tab = (shift = false) => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Tab', shiftKey: shift });

describe('useDialogFocus', () => {
  it('moves focus in, wraps Tab at both ends and returns focus to the opener', () => {
    render(<Page />);
    const opener = screen.getByRole('button', { name: 'Open' });
    opener.focus();
    fireEvent.click(opener);
    expect(document.activeElement).toBe(screen.getByRole('dialog', { name: 'Outer' }));

    // Shift+Tab from the dialog itself goes to the last control.
    tab(true);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open inner' }));
    // Tab from the last control wraps to the first.
    tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Outer first' }));
    // Shift+Tab from the first wraps to the last.
    tab(true);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open inner' }));

    fireEvent.click(screen.getByRole('button', { name: 'Outer close' }));
    expect(document.activeElement).toBe(opener);
  });

  it('brings focus back when it lands on the page behind the dialog', () => {
    render(<Page />);
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    act(() => { screen.getByRole('link', { name: 'Behind' }).focus(); });
    expect(screen.getByRole('dialog', { name: 'Outer' }).contains(document.activeElement)).toBe(true);
  });

  it('lets only the innermost dialog trap, then hands back to the outer one', () => {
    render(<Page />);
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    const openInner = screen.getByRole('button', { name: 'Open inner' });
    openInner.focus();
    fireEvent.click(openInner);
    const inner = screen.getByRole('dialog', { name: 'Inner' });
    expect(document.activeElement).toBe(inner);
    tab(true);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Inner close' }));
    tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Inner first' }));

    fireEvent.click(screen.getByRole('button', { name: 'Inner close' }));
    expect(document.activeElement).toBe(openInner);
    tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Outer first' }));
  });

  it('with autoFocus off, leaves the first focus to the dialog but still traps', () => {
    function Search() {
      const ref = useRef<HTMLDivElement>(null);
      useDialogFocus(ref, true, { autoFocus: false });
      return (
        <div ref={ref} role="dialog" aria-modal="true" aria-label="Search">
          <input aria-label="Query" autoFocus />
          <button type="button">Go</button>
        </div>
      );
    }
    render(<><a href="#x">Outside</a><Search /></>);
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Query' }));
    screen.getByRole('button', { name: 'Go' }).focus();
    tab();
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Query' }));
  });
});
