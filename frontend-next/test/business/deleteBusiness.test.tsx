/**
 * Deleting a business from Edit Business: the owner types its name to
 * confirm, the API is called once, and a refusal for paid receipts is
 * explained instead of shown as a generic failure.
 */
import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const { del, replace, refresh, toastError, toastSuccess } = vi.hoisted(() => ({
  del: vi.fn(), replace: vi.fn(), refresh: vi.fn(), toastError: vi.fn(), toastSuccess: vi.fn(),
}));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, refresh, push: vi.fn() }) }));
vi.mock('@/lib/api/client', () => ({ default: { delete: del } }));
vi.mock('sonner', () => ({ toast: { error: toastError, success: toastSuccess } }));

import DeleteBusinessSection from '@/components/business/DeleteBusinessSection';

const open = () => {
  render(<DeleteBusinessSection businessId="biz-1" businessName="Nodbusiness" />);
  fireEvent.click(screen.getByRole('button', { name: /Delete business/ }));
  return screen.getByRole('button', { name: 'Delete permanently' });
};

describe('DeleteBusinessSection', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('stays disabled until the business name is typed', async () => {
    const confirm = open();
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Type the business name to confirm'), { target: { value: 'nodbusiness ' } });
    expect(confirm).toBeEnabled();
    del.mockResolvedValueOnce({ data: { success: true } });
    fireEvent.click(confirm);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/profile?view=business'));
    expect(del).toHaveBeenCalledTimes(1);
    expect(del).toHaveBeenCalledWith('/api/businesses/biz-1');
    expect(toastSuccess).toHaveBeenCalledWith('Business deleted');
  });

  it('explains why a business with paid receipts is kept', async () => {
    const confirm = open();
    fireEvent.change(screen.getByLabelText('Type the business name to confirm'), { target: { value: 'Nodbusiness' } });
    del.mockRejectedValueOnce({ status: 409, code: 'BUSINESS_HAS_PAYMENTS' });
    fireEvent.click(confirm);
    await waitFor(() => expect(toastError).toHaveBeenCalledWith(expect.stringMatching(/paid subscription receipts/)));
    expect(replace).not.toHaveBeenCalled();
  });
});
