/**
 * Admin → Reports (audit NB-010/NB-060): each report shows its target with a
 * preview and link, actions go to /api/moderation/reports/:id/action, and
 * remove/warn/ban need a reason.
 */
import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const { get, post, toastError, toastSuccess } = vi.hoisted(() => ({
  get: vi.fn(), post: vi.fn(), toastError: vi.fn(), toastSuccess: vi.fn(),
}));
vi.mock('@/lib/api/client', () => ({ default: { get, post } }));
vi.mock('sonner', () => ({ toast: { error: toastError, success: toastSuccess } }));
const { confirmAction } = vi.hoisted(() => ({ confirmAction: vi.fn() }));
vi.mock('@/lib/confirmAction', () => ({ confirmAction, promptText: vi.fn(), showNotice: vi.fn() }));

import ReportsQueue from '@/components/admin/ReportsQueue';
import { fetchReports, type ModerationReport } from '@/lib/api/moderation';

const report: ModerationReport = {
  id: 'rep-1', target_type: 'post', target_id: 'post-1', reason: 'violence', details: 'scary', status: 'pending',
  is_automated: false, reporter_email: 'reporter@example.test', created_at: new Date().toISOString(), severity: 1,
  target_owner_id: 'user-9', target_owner_email: 'owner@example.test', target_owner_name: 'Owner Name', target_owner_banned: false,
  target_preview: 'the reported words', target_removed: false, target_missing: false, target_link: '/feed?post=post-1',
};

describe('ReportsQueue', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('loads the queue from the moderation API', async () => {
    get.mockResolvedValueOnce({ data: [report] });
    expect(await fetchReports()).toEqual([report]);
    expect(get).toHaveBeenCalledWith('/api/moderation/reports', { params: { status: 'pending', limit: '100' } });
  });

  it('shows the target preview, a link to it, the owner and the reason', () => {
    render(<ReportsQueue reports={[report]} onResolved={vi.fn()} />);
    expect(screen.getByText('the reported words')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open the reported post/ })).toHaveAttribute('href', '/feed?post=post-1');
    expect(screen.getByText(/Owner Name/)).toBeInTheDocument();
    expect(screen.getByText('Violence or dangerous acts')).toBeInTheDocument();
  });

  it('opens the photo of a reported story, which has no page of its own (NB-116)', () => {
    render(<ReportsQueue reports={[{ ...report, target_type: 'story', target_link: null, target_media: 'https://media.example.test/s.jpg' }]} onResolved={vi.fn()} />);
    expect(screen.getByRole('link', { name: /Open the reported story/ })).toHaveAttribute('href', 'https://media.example.test/s.jpg');
    expect(screen.getByRole('button', { name: 'Remove content' })).toBeInTheDocument();
  });

  it('needs a reason before removing, then calls the action route and reloads', async () => {
    const onResolved = vi.fn();
    post.mockResolvedValueOnce({ data: {} });
    render(<ReportsQueue reports={[report]} onResolved={onResolved} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove content' }));
    expect(toastError).toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Reason for the decision'), { target: { value: 'Threat of violence' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove content' }));
    await waitFor(() => expect(onResolved).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith('/api/moderation/reports/rep-1/action', { action: 'remove_content', reason: 'Threat of violence' });
  });

  it('offers no removal for an account (warn or ban instead), but does for a chat message', () => {
    const { unmount } = render(<ReportsQueue reports={[{ ...report, target_type: 'user' }]} onResolved={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Remove content' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Warn owner' })).toBeInTheDocument();
    unmount();
    render(<ReportsQueue reports={[{ ...report, target_type: 'message' }]} onResolved={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Remove content' })).toBeInTheDocument();
  });

  it('a child-safety report waiting for review offers Confirm removal or Restore, with a no-download warning', async () => {
    const onResolved = vi.fn();
    const urgent: ModerationReport = {
      ...report, reason: 'child_safety', severity: 1, target_removed: true, target_pending_review: true, target_held: true,
      target_held_until: '2027-12-09T00:00:00.000Z',
    };
    render(<ReportsQueue reports={[urgent]} onResolved={onResolved} />);
    expect(screen.getByText('Child safety')).toBeInTheDocument();
    expect(screen.getByText('hidden until you decide')).toBeInTheDocument();
    expect(screen.getByText(/evidence kept until/)).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(/do not download/);
    expect(screen.getByRole('button', { name: 'Confirm removal' })).toBeInTheDocument();

    confirmAction.mockResolvedValueOnce(true);
    post.mockResolvedValueOnce({ data: {} });
    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    await waitFor(() => expect(onResolved).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith('/api/moderation/reports/rep-1/action', { action: 'dismiss', reason: undefined });
    expect(toastSuccess).toHaveBeenCalledWith('Content restored');
    expect(confirmAction).toHaveBeenCalledWith(expect.objectContaining({ title: 'Restore this content?' }));
  });
});
