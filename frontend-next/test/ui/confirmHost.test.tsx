/**
 * NB-331: one confirmation pattern. confirmAction / promptText / showNotice
 * replace window.confirm / prompt / alert and are drawn by ConfirmHost.
 */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
import ConfirmHost from '@/components/ui/ConfirmHost';
import { confirmAction, promptText, showNotice } from '@/lib/confirmAction';

describe('without a host', () => {
  it('never confirms, so nothing destructive happens unasked', async () => {
    await expect(confirmAction({ title: 'Delete?' })).resolves.toBe(false);
    await expect(promptText({ title: 'Why?', label: 'Reason' })).resolves.toBeNull();
    await expect(showNotice({ title: 'Done' })).resolves.toBeUndefined();
  });
});

describe('ConfirmHost', () => {
  it('resolves true on confirm and false on cancel', async () => {
    render(<ConfirmHost />);
    let answer: Promise<boolean>;
    act(() => { answer = confirmAction({ title: 'Suspend this account?', description: 'They are signed out.', confirmLabel: 'Suspend', destructive: true }); });
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Suspend this account?');
    expect(dialog).toHaveTextContent('They are signed out.');
    fireEvent.click(screen.getByRole('button', { name: 'Suspend' }));
    await expect(answer!).resolves.toBe(true);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

    act(() => { answer = confirmAction({ title: 'Remove it?' }); });
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await expect(answer!).resolves.toBe(false);
  });

  it('a prompt has a labelled field, refuses an empty required answer and resolves the trimmed text', async () => {
    render(<ConfirmHost />);
    let answer: Promise<string | null>;
    act(() => { answer = promptText({ title: 'Remove this post?', label: 'Reason', required: true, maxLength: 10, confirmLabel: 'Remove' }); });
    const field = await screen.findByLabelText('Reason');
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Write an answer first.');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    fireEvent.change(field, { target: { value: 'far too long text' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('10 characters');
    fireEvent.change(field, { target: { value: '  spam  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await expect(answer!).resolves.toBe('spam');
  });

  it('Escape cancels a prompt', async () => {
    render(<ConfirmHost />);
    let answer: Promise<string | null>;
    act(() => { answer = promptText({ title: 'Reference?', label: 'Payment reference' }); });
    fireEvent.keyDown(await screen.findByLabelText('Payment reference'), { key: 'Escape' });
    await expect(answer!).resolves.toBeNull();
  });

  it('a notice has one button and resolves when closed', async () => {
    render(<ConfirmHost />);
    let done: Promise<void>;
    act(() => { done = showNotice({ title: 'Could not delete' }); });
    await screen.findByRole('alertdialog');
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    await expect(done!).resolves.toBeUndefined();
  });
});
