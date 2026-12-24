/**
 * Privacy & Security → Account standing (audit NB-012): the signed-in list of
 * decisions about you, with the appeal state, the end of the window and the
 * API's refusal shown next to the form.
 */
import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: { get, post } }));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'user-1' }, authChecked: true, isAuthenticated: true }) }));
import AccountStanding from '@/views/AccountStanding';
import { renderWithQuery } from '@/test/utils/renderWithQuery';

const base = {
  target_type: 'post', reason: 'Spam', decided_at: '2026-12-01T10:00:00Z', appeal_deadline: '2027-05-30T10:00:00Z', target_preview: 'buy now',
};

describe('Account standing', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('lists decisions with their appeal state and appeals one', async () => {
    get.mockResolvedValue({ data: { decisions: [
      { ...base, id: 'd1', action: 'remove_content', can_appeal: true, appeal: null },
      { ...base, id: 'd2', action: 'warn', can_appeal: false, appeal: { id: 'a2', status: 'upheld', statement: 's', created_at: '2026-12-02T10:00:00Z', reviewed_at: '2026-12-03T10:00:00Z', review_note: 'Still spam' } },
      { ...base, id: 'd3', action: 'warn', can_appeal: false, appeal: null, appeal_deadline: '2026-06-01T10:00:00Z' },
    ] } });
    renderWithQuery(<AccountStanding />);
    expect(await screen.findByText('Content removed (post)')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/api/appeals/mine');
    expect(screen.getByText('Appeal reviewed: the decision stands')).toBeInTheDocument();
    expect(screen.getByText(/Reviewer's note: Still spam/)).toBeInTheDocument();
    expect(screen.getByText(/appeal period ended/)).toBeInTheDocument();

    post.mockResolvedValueOnce({ data: {} });
    fireEvent.click(screen.getByRole('button', { name: 'Appeal this decision' }));
    fireEvent.change(screen.getByLabelText('Why was this decision wrong?'), { target: { value: 'It was not spam, it was my shop.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send appeal' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/appeals', { decision_id: 'd1', statement: 'It was not spam, it was my shop.' }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });

  it('shows the refusal from the API next to the form', async () => {
    get.mockResolvedValue({ data: { decisions: [{ ...base, id: 'd1', action: 'ban', can_appeal: true, appeal: null }] } });
    post.mockRejectedValueOnce({ error: 'This decision has already been appealed. Each decision can be appealed once.', status: 409 });
    renderWithQuery(<AccountStanding />);
    fireEvent.click(await screen.findByRole('button', { name: 'Appeal this decision' }));
    fireEvent.change(screen.getByLabelText('Why was this decision wrong?'), { target: { value: 'Please review my suspension.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send appeal' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already been appealed');
  });
});
