/**
 * Admin → Appeals (audit NB-012): the queue comes from /api/appeals/queue,
 * a note is required, the outcome goes to /api/appeals/:id/decide, and an
 * appeal the admin may not review (their own decision while another admin
 * exists) shows why instead of the buttons.
 */
import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const { get, post, toastError, toastSuccess } = vi.hoisted(() => ({
  get: vi.fn(), post: vi.fn(), toastError: vi.fn(), toastSuccess: vi.fn(),
}));
vi.mock('@/lib/api/client', () => ({ default: { get, post } }));
vi.mock('sonner', () => ({ toast: { error: toastError, success: toastSuccess } }));

import AppealsQueue from '@/components/admin/AppealsQueue';
import type { AdminAppeal } from '@/lib/api/appeals';

const appeal: AdminAppeal = {
  id: 'ap-1', status: 'pending', statement: 'My post was a joke between friends.', created_at: new Date().toISOString(),
  reviewed_at: null, review_note: null, same_reviewer: false, target_type: 'post', action: 'remove_content',
  decision_reason: 'Harassment', decided_at: new Date().toISOString(), decided_by_email: 'mod@example.test', reviewed_by_email: null,
  appellant_email: 'owner@example.test', appellant_name: 'Owner Name', appellant_banned: false, report_reason: 'harassment',
  target_preview: 'the removed words', target_removed: true, can_review: true, review_blocked_reason: null, would_be_same_reviewer: false,
};

describe('AppealsQueue', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('loads pending appeals and shows the decision, the statement and who decided', async () => {
    get.mockResolvedValueOnce({ data: [appeal] });
    render(<AppealsQueue />);
    expect(await screen.findByText('My post was a joke between friends.')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/api/appeals/queue', { params: { status: 'pending', limit: '100' } });
    expect(screen.getByText('the removed words')).toBeInTheDocument();
    expect(screen.getByText(/decided by mod@example.test/)).toBeInTheDocument();
  });

  it('needs a note, then sends the outcome and reloads', async () => {
    get.mockResolvedValue({ data: [appeal] });
    post.mockResolvedValueOnce({ data: {} });
    render(<AppealsQueue />);
    await screen.findByText('My post was a joke between friends.');
    fireEvent.click(screen.getByRole('button', { name: 'Reverse decision' }));
    expect(toastError).toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Note to the person'), { target: { value: 'Context shows it was a joke' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reverse decision' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/appeals/ap-1/decide', { outcome: 'reversed', note: 'Context shows it was a joke' }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });

  it('explains instead of offering buttons when another admin must review', async () => {
    get.mockResolvedValueOnce({ data: [{ ...appeal, can_review: false, review_blocked_reason: 'You made this decision; another admin must review the appeal.' }] });
    render(<AppealsQueue />);
    expect(await screen.findByText(/another admin must review/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reverse decision' })).toBeNull();
  });

  it('switches to decided appeals', async () => {
    get.mockResolvedValue({ data: [] });
    render(<AppealsQueue />);
    await screen.findByText('No appeals here.');
    fireEvent.click(screen.getByRole('button', { name: 'Reversed' }));
    await waitFor(() => expect(get).toHaveBeenLastCalledWith('/api/appeals/queue', { params: { status: 'reversed', limit: '100' } }));
  });
});
