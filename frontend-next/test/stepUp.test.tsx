/**
 * "Confirm it's you" before money moves (audit NB-315, NB-575): withStepUp
 * retries once with the token from the dialog, reuses it, and stops quietly
 * when the person cancels.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (_key: string, fallback?: string) => fallback ?? _key }) }));
vi.mock('@/lib/api/client', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

import client from '@/lib/api/client';
import StepUpDialog from '@/components/auth/StepUpDialog';
import { clearStepUp, StepUpCancelled, withStepUp } from '@/lib/stepUp';

const required = Object.assign(new Error('step up'), { code: 'STEP_UP_REQUIRED', status: 403 });

beforeEach(() => {
  clearStepUp();
  vi.mocked(client.get).mockReset();
  vi.mocked(client.post).mockReset();
});

describe('withStepUp', () => {
  it('asks for the password once, retries with the token and reuses it', async () => {
    vi.mocked(client.get).mockResolvedValue({ data: { method: 'password' } } as never);
    vi.mocked(client.post).mockResolvedValue({ data: { step_up_token: 'tok-1', expires_in: 600 } } as never);
    render(<StepUpDialog />);

    const run = vi.fn()
      .mockRejectedValueOnce(required)
      .mockResolvedValue('done');
    let result: Promise<string>;
    act(() => { result = withStepUp(run); });

    const input = await screen.findByLabelText('Your password');
    expect(input).toHaveAttribute('type', 'password');
    fireEvent.change(input, { target: { value: 'secret-pass' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    await expect(result!).resolves.toBe('done');
    expect(client.post).toHaveBeenCalledWith('/api/auth/step-up', { password: 'secret-pass' });
    expect(run).toHaveBeenLastCalledWith({ 'X-Step-Up-Token': 'tok-1' });

    await withStepUp(run);
    expect(run).toHaveBeenLastCalledWith({ 'X-Step-Up-Token': 'tok-1' });
  });

  it('offers an emailed code to accounts without a password', async () => {
    vi.mocked(client.get).mockResolvedValue({ data: { method: 'email_code' } } as never);
    vi.mocked(client.post).mockResolvedValue({ data: { sent: true } } as never);
    render(<StepUpDialog />);
    act(() => { void withStepUp(vi.fn().mockRejectedValue(required)).catch(() => undefined); });
    fireEvent.click(await screen.findByRole('button', { name: 'Email me a code' }));
    expect(await screen.findByLabelText('Code we emailed you')).toBeInTheDocument();
    expect(client.post).toHaveBeenCalledWith('/api/auth/step-up/email-code', {});
  });

  it('rejects with StepUpCancelled when the person cancels, and passes other errors through', async () => {
    vi.mocked(client.get).mockResolvedValue({ data: { method: 'totp' } } as never);
    render(<StepUpDialog />);
    let result: Promise<unknown>;
    act(() => { result = withStepUp(vi.fn().mockRejectedValue(required)); });
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await expect(result!).rejects.toBeInstanceOf(StepUpCancelled);

    const other = { code: 'VALIDATION_ERROR', error: 'bad' };
    await expect(withStepUp(vi.fn().mockRejectedValue(other))).rejects.toBe(other);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
