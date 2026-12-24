/** Admin → Enterprise (DECISIONS 2026-12-23): find a business, save an agreement, end one. */
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const { get, put, del, toastError, confirmAction } = vi.hoisted(() => ({ confirmAction: vi.fn(), get: vi.fn(), put: vi.fn(), del: vi.fn(), toastError: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: { get, put, delete: del } }));
vi.mock('@/lib/confirmAction', () => ({ confirmAction }));
vi.mock('sonner', () => ({ toast: { error: toastError, success: vi.fn() } }));

import '@/lib/i18n';
import EnterprisePanel from '@/components/admin/EnterprisePanel';

const shop = { id: 'b1', business_name: 'Big Shop', owner_email: 'o@example.test', tier: 'pro', current_period_end: null, enterprise_until: null };
beforeEach(() => { vi.clearAllMocks(); confirmAction.mockResolvedValue(true); });

describe('EnterprisePanel', () => {
  it('finds a business and saves the agreement', async () => {
    get.mockImplementation((_url: string, { params }: { params: { q: string } }) => Promise.resolve({ data: { businesses: params.q ? [shop] : [] } }));
    put.mockResolvedValue({ data: {} });
    render(<EnterprisePanel />);
    expect(await screen.findByText(/No Enterprise agreements yet/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Search businesses'), { target: { value: 'big' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Put on Enterprise' }));
    fireEvent.change(screen.getByLabelText('Last day of the agreement'), { target: { value: '2027-12-31' } });
    fireEvent.change(screen.getByLabelText(/What was agreed/), { target: { value: 'Contract 7' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/admin/enterprise/b1', { last_day: '2027-12-31', note: 'Contract 7' }));
  });

  it('ends an agreement after confirming, and shows why when the server refuses', async () => {
    get.mockResolvedValue({ data: { businesses: [{ ...shop, enterprise_until: '2027-12-31T20:59:59Z' }] } });
    del.mockRejectedValue({ error: 'This business has no Enterprise agreement', status: 404 });
    render(<EnterprisePanel />);
    expect(await screen.findByText(/Enterprise until/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'End' }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith('This business has no Enterprise agreement'));
    expect(confirmAction).toHaveBeenCalled();
    expect(del).toHaveBeenCalledWith('/api/admin/enterprise/b1');
  });
});
