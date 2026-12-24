/**
 * Admin → Verification → requests (audit NB-471): the queue comes from
 * /api/verification, documents open through short-lived links, approve and
 * reject go to /api/verification/:id/approve|reject, and rejecting needs a note.
 */
import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const { get, put, toastError, toastSuccess } = vi.hoisted(() => ({
  get: vi.fn(), put: vi.fn(), toastError: vi.fn(), toastSuccess: vi.fn(),
}));
vi.mock('@/lib/api/client', () => ({ default: { get, put } }));
vi.mock('sonner', () => ({ toast: { error: toastError, success: toastSuccess } }));

import VerificationRequestsQueue from '@/components/admin/VerificationRequestsQueue';
import type { VerificationQueueItem } from '@/lib/api/verificationQueue';

const item: VerificationQueueItem = {
  id: 'vr-1', user_id: 'u-1', status: 'pending', verification_type: 'creator', reason: 'I run a cooking channel.',
  supporting_docs: null, admin_note: null, created_at: new Date().toISOString(), reviewed_at: null, reviewed_by_email: null,
  documents_deleted_at: null, email: 'chef@example.test', display_name: 'Chef Hana', avatar_url: null,
  has_selfie: true, has_id_document: true, pending_total: 3,
};

describe('VerificationRequestsQueue', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('lists waiting requests with the count and the reason', async () => {
    get.mockResolvedValueOnce({ data: [item] });
    render(<VerificationRequestsQueue />);
    expect(await screen.findByText('I run a cooking channel.')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/api/verification', { params: { status: 'pending', limit: 50 } });
    expect(screen.getByRole('heading', { name: /3 waiting/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Waiting' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('opens the documents as links that open in a new tab', async () => {
    get.mockResolvedValueOnce({ data: [item] }).mockResolvedValueOnce({
      data: { selfie: { url: 'https://files.example/s?sig=1', expires_in: 300 }, id_document: { url: 'https://files.example/i?sig=2', expires_in: 300 } },
    });
    render(<VerificationRequestsQueue />);
    fireEvent.click(await screen.findByRole('button', { name: 'View documents' }));
    const selfie = await screen.findByRole('link', { name: /Selfie/ });
    expect(get).toHaveBeenLastCalledWith('/api/verification/vr-1/documents');
    expect(selfie).toHaveAttribute('href', 'https://files.example/s?sig=1');
    expect(selfie).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByText('Links expire after 5 minutes.')).toBeInTheDocument();
  });

  it('approves, then reloads', async () => {
    get.mockResolvedValue({ data: [item] });
    put.mockResolvedValueOnce({ data: { success: true } });
    render(<VerificationRequestsQueue />);
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/verification/vr-1/approve', { note: undefined }));
    expect(toastSuccess).toHaveBeenCalledWith('Approved: the badge is on their profile');
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });

  it('needs a note to reject and sends it', async () => {
    get.mockResolvedValue({ data: [item] });
    put.mockResolvedValueOnce({ data: { success: true } });
    render(<VerificationRequestsQueue />);
    fireEvent.click(await screen.findByRole('button', { name: 'Reject' }));
    expect(toastError).toHaveBeenCalledWith('Write a note first; the person is told why.');
    expect(put).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Note to the person'), { target: { value: 'The ID photo is blurry.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/verification/vr-1/reject', { note: 'The ID photo is blurry.' }));
  });

  it('says when the documents were deleted and when loading fails', async () => {
    get.mockResolvedValueOnce({ data: [{ ...item, status: 'rejected', documents_deleted_at: new Date().toISOString(), admin_note: 'Blurry' }] });
    render(<VerificationRequestsQueue />);
    expect(await screen.findByText(/The documents were deleted/)).toBeInTheDocument();
    expect(screen.getByText('Note: Blurry')).toBeInTheDocument();
    get.mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the requests');
  });
});
