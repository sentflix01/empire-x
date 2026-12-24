/** Admin → Deletions: totals of data left from deleted accounts (DECISIONS 2026-12-23). */
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: { get } }));
import DeletedAccountsPanel from '@/components/admin/DeletedAccountsPanel';

const data = { deleted_accounts: 12, old: { accounts: 9, stripe_plans: 1, websites: 4 }, waiting: { shops: 0, files: 3, stripe_plans: 0 } };
const value = (label: string) => screen.getByText(label).nextElementSibling;
beforeEach(() => get.mockReset());

describe('Data left from deleted accounts', () => {
  it('shows the totals and offers no way to delete', async () => {
    get.mockResolvedValue({ data });
    render(<DeletedAccountsPanel />);
    expect(await screen.findByText('12')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/api/admin/deleted-accounts');
    expect(value('Old accounts')).toHaveTextContent('9');
    expect(value('Stripe plans not marked cancelled')).toHaveClass('text-destructive');
    expect(value('Files still to delete')).toHaveTextContent('3');
    expect(screen.getAllByRole('button').map((b) => b.textContent?.trim())).toEqual(['Refresh']);
  });

  it('says when counting failed and tries again', async () => {
    get.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce({ data });
    render(<DeletedAccountsPanel />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not count');
    fireEvent.click(screen.getByRole('button', { name: /Refresh/ }));
    expect(await screen.findByText('12')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
