/**
 * Hand-built dialogs behave like dialogs (audit NB-332): named, focus goes in,
 * stays in, comes back, and Escape closes only the top one.
 */
import React, { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import DialogPanel from '@/components/ui/DialogPanel';

function Demo({ inner = false }: { inner?: boolean }) {
  const [open, setOpen] = useState(false);
  const [second, setSecond] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open</button>
      {open && (
        <DialogPanel label="Outer" onClose={() => setOpen(false)}>
          <button type="button" onClick={() => setSecond(true)}>First</button>
          <button type="button">Last</button>
        </DialogPanel>
      )}
      {inner && second && <DialogPanel label="Inner" onClose={() => setSecond(false)}><button type="button">In</button></DialogPanel>}
    </>
  );
}

const openDemo = async () => {
  const opener = screen.getByRole('button', { name: 'Open' });
  opener.focus();
  fireEvent.click(opener);
  const dialog = screen.getByRole('dialog', { name: 'Outer' });
  await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
  return { opener, dialog };
};

describe('DialogPanel', () => {
  it('is a named modal dialog, takes focus, and gives it back after Escape', async () => {
    render(<Demo />);
    const { opener, dialog } = await openDemo();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });

  it('keeps Tab inside', async () => {
    render(<Demo />);
    await openDemo();
    const last = screen.getByRole('button', { name: 'Last' });
    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'First' }));
  });

  it('closes the dialog on top first', async () => {
    render(<Demo inner />);
    await openDemo();
    fireEvent.click(screen.getByRole('button', { name: 'First' }));
    const inner = screen.getByRole('dialog', { name: 'Inner' });
    await waitFor(() => expect(inner.contains(document.activeElement)).toBe(true));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Inner' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Outer' })).toBeTruthy();
  });

  it('leaves Escape alone when something inside already used it', async () => {
    const onClose = vi.fn();
    render(<DialogPanel label="X" onClose={onClose}><input aria-label="field" onKeyDown={(e) => e.preventDefault()} /></DialogPanel>);
    fireEvent.keyDown(screen.getByLabelText('field'), { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });
});
