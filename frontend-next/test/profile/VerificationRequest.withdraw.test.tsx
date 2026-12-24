/**
 * Withdraw verification (owner, 18 Dec 2026; audit NB-472): a pending request
 * can be withdrawn, and a reviewed person can delete their ID photos before
 * the 30-day deletion. Both ask for confirmation first.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import '@/lib/i18n';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

vi.mock('@/lib/api/client', () => ({
  default: { get: vi.fn(), post: vi.fn() },
  storeToken: vi.fn(),
  clearToken: vi.fn(),
  getAccessToken: vi.fn().mockReturnValue(null),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import client from '@/lib/api/client';
import { toast } from 'sonner';
import VerificationRequest from '@/components/profile/VerificationRequest';

const request = (status: string, has_documents: boolean) => ({
  id: 'request-1', status, verification_type: 'personal', admin_note: null,
  created_at: '2026-12-18T00:00:00Z', reviewed_at: null, has_documents,
});
const statusWith = (is_verified: boolean, req: ReturnType<typeof request> | null) => ({
  data: { is_verified, verification_type: is_verified ? 'personal' : null, verified_at: null, request: req },
});

describe('VerificationRequest withdraw', () => {
  beforeEach(() => {
    vi.mocked(client.get).mockReset();
    vi.mocked(client.post).mockReset();
    vi.mocked(toast.success).mockReset();
  });

  it('withdraws a pending request after confirmation', async () => {
    vi.mocked(client.get)
      .mockResolvedValueOnce(statusWith(false, request('pending', true)))
      .mockResolvedValue(statusWith(false, request('withdrawn', false)));
    vi.mocked(client.post).mockResolvedValue({ data: { success: true, outcome: 'withdrawn', documents_deleted: true } });
    render(<VerificationRequest />);
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw request' }));
    expect(client.post).not.toHaveBeenCalled();
    expect(await screen.findByText('Withdraw your verification request?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw' }));
    await waitFor(() => expect(client.post).toHaveBeenCalledWith('/api/verification/withdraw'));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Request withdrawn. Your photos were deleted.'));
    expect(await screen.findByText('You withdrew your last request.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Withdraw request' })).toBeNull();
  });

  it('lets a verified person delete their ID photos and keep the badge', async () => {
    vi.mocked(client.get).mockResolvedValue(statusWith(true, request('approved', true)));
    vi.mocked(client.post).mockResolvedValue({ data: { success: true, outcome: 'documents_deleted', documents_deleted: true } });
    render(<VerificationRequest />);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete my ID photos now' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete photos' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Your ID photos were deleted.'));
  });

  it('says the photos are kept for now when they must be', async () => {
    vi.mocked(client.get).mockResolvedValue(statusWith(false, request('pending', true)));
    vi.mocked(client.post).mockResolvedValue({ data: { success: true, outcome: 'withdrawn', documents_deleted: false } });
    render(<VerificationRequest />);
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw request' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/keep your photos a little longer/)));
  });

  it('shows no delete button once the photos are gone', async () => {
    vi.mocked(client.get).mockResolvedValue(statusWith(true, request('approved', false)));
    render(<VerificationRequest />);
    await screen.findByText('Verified Account');
    expect(screen.queryByRole('button', { name: 'Delete my ID photos now' })).toBeNull();
  });
});
