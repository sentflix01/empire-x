/**
 * The closing announcement on a business's website and profile, and the
 * admin queue where the Nodbusiness team approves or rejects deletion requests.
 */
import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const { get, post, toastError, toastSuccess } = vi.hoisted(() => ({
  get: vi.fn(), post: vi.fn(), toastError: vi.fn(), toastSuccess: vi.fn(),
}));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/api/client', () => ({ default: { get, post } }));
vi.mock('sonner', () => ({ toast: { error: toastError, success: toastSuccess } }));

import ClosingNotice from '@/components/business/ClosingNotice';
import BusinessDeletionsPanel from '@/components/admin/BusinessDeletionsPanel';

describe('ClosingNotice', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('shows the owner’s announcement while the business is closing', async () => {
    get.mockResolvedValueOnce({ data: { notice: { closes_at: '2027-01-07T10:00:00Z', title: 'We are closing', message: 'Thank you all.' } } });
    render(<ClosingNotice businessId="biz-1" />);
    expect(await screen.findByRole('complementary', { name: 'Business closing notice' })).toHaveTextContent('We are closing');
    expect(screen.getByText('Thank you all.')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/api/businesses/biz-1/closing-notice');
  });

  it('renders nothing for an open business, and asks nothing without an id', async () => {
    get.mockResolvedValueOnce({ data: { notice: null } });
    const { container } = render(<ClosingNotice businessId="biz-2" />);
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    expect(container).toBeEmptyDOMElement();
    render(<ClosingNotice businessId={null} />);
    expect(get).toHaveBeenCalledTimes(1);
  });
});

const row = {
  id: 'r1', business_id: 'biz-1', business_name: 'Cafe One', owner_email: 'owner@example.test', owner_name: 'Owner',
  reason: 'closing', details: 'Closing for good.', announcement_title: 'We are closing', announcement_message: 'Thank you all.',
  activity: { orders: 2, open_orders: 0 }, activity_now: { orders: 2, open_orders: 0 }, status: 'pending',
  review_note: null, closes_at: null, customers_notified: null, created_at: '2026-12-08T10:00:00Z',
};

describe('BusinessDeletionsPanel', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('approves a request', async () => {
    get.mockResolvedValue({ data: [row] });
    post.mockResolvedValueOnce({ data: { success: true } });
    render(<BusinessDeletionsPanel />);
    fireEvent.click(await screen.findByRole('button', { name: /Approve and notify customers/ }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/admin/business-deletions/r1/approve', { note: undefined }));
    expect(get).toHaveBeenCalledWith('/api/admin/business-deletions', { params: { status: 'pending' } });
  });

  it('requires a note to reject, and cannot approve while orders are unfinished', async () => {
    get.mockResolvedValue({ data: [{ ...row, activity_now: { orders: 2, open_orders: 1 } }] });
    render(<BusinessDeletionsPanel />);
    expect(await screen.findByRole('button', { name: /Approve and notify customers/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(post).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Note to the owner/), { target: { value: 'Finish the open order first.' } });
    post.mockResolvedValueOnce({ data: { success: true } });
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/admin/business-deletions/r1/reject', { note: 'Finish the open order first.' }));
  });
});
