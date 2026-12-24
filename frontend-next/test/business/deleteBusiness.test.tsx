/**
 * Deleting a business from Edit Business (decision 2026-12-08):
 * - fresh: the owner types its name to confirm, the API is called once, and a
 *   failure keeps them on the page;
 * - active: the owner applies to the Nodbusiness team with a reason and the
 *   announcement for their customers;
 * - a request in progress shows its status and can be withdrawn while pending.
 */
import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const refreshHasBusiness = vi.hoisted(() => vi.fn());
const { get, post, del, replace, refresh, toastError, toastSuccess } = vi.hoisted(() => ({
  get: vi.fn(), post: vi.fn(), del: vi.fn(), replace: vi.fn(), refresh: vi.fn(), toastError: vi.fn(), toastSuccess: vi.fn(),
}));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, refresh, push: vi.fn() }) }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ refreshHasBusiness }) }));
vi.mock('@/lib/api/client', () => ({ default: { get, post, delete: del } }));
vi.mock('sonner', () => ({ toast: { error: toastError, success: toastSuccess } }));

import DeleteBusinessSection from '@/components/business/DeleteBusinessSection';

const NONE = {
  orders: 0, open_orders: 0, reviews: 0, listings: 0, paid_plan: 0, customer_messages: 0,
  newsletter_signups: 0, waiting_list: 0, wishlist_saves: 0, partnerships: 0, integrations: 0,
};
const status = (over: Record<string, unknown> = {}) => ({ data: { fresh: true, activity: NONE, closing_days: 30, request: null, ...over } });

const renderSection = () => render(<DeleteBusinessSection businessId="biz-1" businessName="Nodbusiness" />);

describe('DeleteBusinessSection — fresh business', () => {
  beforeEach(() => { vi.clearAllMocks(); get.mockResolvedValue(status()); });

  const open = async () => {
    renderSection();
    fireEvent.click(await screen.findByRole('button', { name: /Delete business/ }));
    return screen.getByRole('button', { name: 'Delete permanently' });
  };

  it('stays disabled until the business name is typed', async () => {
    const confirm = await open();
    expect(get).toHaveBeenCalledWith('/api/businesses/biz-1/deletion');
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Type the business name to confirm'), { target: { value: 'nodbusiness ' } });
    expect(confirm).toBeEnabled();
    del.mockResolvedValueOnce({ data: { success: true } });
    fireEvent.click(confirm);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/profile?view=business'));
    expect(refreshHasBusiness).toHaveBeenCalledTimes(1); // the menu follows
    expect(del).toHaveBeenCalledTimes(1);
    expect(del).toHaveBeenCalledWith('/api/businesses/biz-1');
    expect(toastSuccess).toHaveBeenCalledWith('Business deleted');
  });

  it('stays on the page and says so when the delete fails', async () => {
    const confirm = await open();
    fireEvent.change(screen.getByLabelText('Type the business name to confirm'), { target: { value: 'Nodbusiness' } });
    del.mockRejectedValueOnce({ status: 500 });
    fireEvent.click(confirm);
    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Could not delete this business. Please try again.'));
    expect(replace).not.toHaveBeenCalled();
  });
});

describe('DeleteBusinessSection — active business', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('lists the activity, offers no direct delete, and sends the request with the announcement', async () => {
    get.mockResolvedValue(status({ fresh: false, activity: { ...NONE, orders: 3, reviews: 1 } }));
    renderSection();
    expect(await screen.findByText('3 orders')).toBeInTheDocument();
    expect(screen.getByText('1 review')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete business/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Request deletion/ }));
    const send = screen.getByRole('button', { name: 'Send request' });
    expect(send).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Why are you closing this business?'), { target: { value: 'closing' } });
    fireEvent.change(screen.getByLabelText('Tell the Nodbusiness team more'), { target: { value: 'Closing at the end of the season.' } });
    fireEvent.change(screen.getByLabelText('Announcement title'), { target: { value: 'We are closing' } });
    fireEvent.change(screen.getByLabelText('Message to your customers'), { target: { value: 'Thank you all. Our last day is the 30th.' } });
    fireEvent.click(screen.getByLabelText(/I agree that this announcement is sent/));
    expect(send).toBeEnabled();

    post.mockResolvedValueOnce({ data: { id: 'r1', status: 'pending' } });
    get.mockResolvedValue(status({ fresh: false, request: { id: 'r1', status: 'pending', review_note: null, closes_at: null, created_at: '2026-12-08T10:00:00Z' } }));
    fireEvent.click(send);

    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/businesses/biz-1/deletion-requests', {
      reason: 'closing',
      details: 'Closing at the end of the season.',
      announcement_title: 'We are closing',
      announcement_message: 'Thank you all. Our last day is the 30th.',
      confirm_announcement: true,
    }));
    expect(await screen.findByText('Deletion request under review')).toBeInTheDocument();
  });

  it('shows the server’s field errors next to the fields', async () => {
    get.mockResolvedValue(status({ fresh: false, activity: { ...NONE, listings: 2 } }));
    renderSection();
    fireEvent.click(await screen.findByRole('button', { name: /Request deletion/ }));
    fireEvent.change(screen.getByLabelText('Why are you closing this business?'), { target: { value: 'other' } });
    fireEvent.click(screen.getByLabelText(/I agree that this announcement is sent/));
    post.mockRejectedValueOnce({ status: 422, code: 'INVALID_REQUEST', fields: { details: 'Explain why, in 10 to 2000 characters' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
    expect(await screen.findByText('Explain why, in 10 to 2000 characters')).toBeInTheDocument();
    expect(screen.getByLabelText('Tell the Nodbusiness team more')).toHaveAttribute('aria-invalid', 'true');
  });

  it('lets the owner withdraw a pending request', async () => {
    get.mockResolvedValue(status({ fresh: false, request: { id: 'r1', status: 'pending', review_note: null, closes_at: null, created_at: '2026-12-08T10:00:00Z' } }));
    renderSection();
    post.mockResolvedValueOnce({ data: { status: 'cancelled' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw request' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/businesses/biz-1/deletion-requests/cancel'));
    expect(toastSuccess).toHaveBeenCalledWith('Request withdrawn');
  });

  it('shows the closing date once approved and the team’s note when rejected', async () => {
    get.mockResolvedValueOnce(status({ fresh: false, request: { id: 'r1', status: 'approved', review_note: null, closes_at: '2027-01-07T10:00:00Z', created_at: '2026-12-08T10:00:00Z' } }));
    const { unmount } = renderSection();
    expect(await screen.findByText('This business is closing')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Request deletion/ })).toBeNull();
    unmount();

    get.mockResolvedValueOnce(status({ fresh: false, request: { id: 'r1', status: 'rejected', review_note: 'Refund the open orders first.', closes_at: null, created_at: '2026-12-08T10:00:00Z' } }));
    renderSection();
    expect(await screen.findByText('Note from Nodbusiness: Refund the open orders first.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Request deletion/ })).toBeInTheDocument();
  });
});

describe('DeleteBusinessSection — unexpected answer', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('says it could not check, instead of breaking the edit page', async () => {
    get.mockResolvedValueOnce({ data: [] });
    renderSection();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not check this business. Please try again.');
    get.mockResolvedValueOnce(status());
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: /Delete business/ })).toBeInTheDocument();
  });
});
