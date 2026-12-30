/**
 * The shared modal components say aria-modal="true" (DECISIONS 2026-12-27, banner player fix):
 * app/globals.css hides the floating Page guide and AI buttons while an [aria-modal="true"] element
 * is open. Radix sets aria-hidden on the rest of the page but not aria-modal, so before this the
 * buttons sat above every dialog, sheet and alert dialog and covered their controls.
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription } from '@/components/ui/alert-dialog';

describe('shared modals', () => {
  it('a dialog is aria-modal', () => {
    render(<Dialog open><DialogContent><DialogTitle>Player</DialogTitle><DialogDescription>Video</DialogDescription></DialogContent></Dialog>);
    expect(screen.getByRole('dialog', { name: 'Player' })).toHaveAttribute('aria-modal', 'true');
  });

  it('a sheet is aria-modal', () => {
    render(<Sheet open><SheetContent><SheetTitle>Menu</SheetTitle><SheetDescription>Links</SheetDescription></SheetContent></Sheet>);
    expect(screen.getByRole('dialog', { name: 'Menu' })).toHaveAttribute('aria-modal', 'true');
  });

  it('an alert dialog is aria-modal', () => {
    render(<AlertDialog open><AlertDialogContent><AlertDialogTitle>Remove?</AlertDialogTitle><AlertDialogDescription>Sure</AlertDialogDescription></AlertDialogContent></AlertDialog>);
    expect(screen.getByRole('alertdialog', { name: 'Remove?' })).toHaveAttribute('aria-modal', 'true');
  });
});
