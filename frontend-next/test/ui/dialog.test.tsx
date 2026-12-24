/**
 * The shared dialog scrolls when it is taller than the screen (WCAG 2.2 SC
 * 1.4.10 Reflow): on a 360 x 640 phone the Report dialog's Send button was out
 * of reach before (24 Dec 2026).
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

describe('DialogContent', () => {
  it('is at most 90% of the screen tall and scrolls inside', () => {
    render(
      <Dialog open>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Long dialog</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Long dialog' });
    expect(dialog).toHaveClass('max-h-[90dvh]', 'overflow-y-auto');
  });

  it('keeps a dialog’s own height and size classes', () => {
    render(
      <Dialog open>
        <DialogContent aria-describedby={undefined} className="max-w-sm max-h-[80vh]">
          <DialogTitle>Short dialog</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Short dialog' });
    expect(dialog).toHaveClass('max-w-sm', 'max-h-[80vh]');
    expect(dialog).not.toHaveClass('max-h-[90dvh]');
  });
});
