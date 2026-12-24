/**
 * Audit NB-320: the payment return page says paid only when the order is paid,
 * and never shows a currency the order does not have.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const { get, params } = vi.hoisted(() => ({ get: vi.fn(), params: { value: new URLSearchParams() } }));
vi.mock('@/lib/api/client', () => ({ default: { get } }));
vi.mock('next/navigation', () => ({ useSearchParams: () => params.value }));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);

import OrderSuccessPage from '@/app/(app)/orders/success/page';
import { paymentStateFor } from '@/lib/paymentState';

const order = (status: string, currency: string | null = 'ETB') => ({ id: 'o1', product_title: 'Coffee', total_price: 500, currency, quantity: 1, status });

describe('payment return page (NB-320)', () => {
  beforeEach(() => { get.mockReset(); });

  it('does not claim a payment when there is no reference', async () => {
    params.value = new URLSearchParams();
    render(<OrderSuccessPage />);
    expect(await screen.findByRole('heading', { name: 'No payment to show' })).toBeTruthy();
    expect(screen.queryByText(/Payment received|Payment Confirmed/)).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it('says paid only when the Stripe session orders are paid', async () => {
    params.value = new URLSearchParams('session_id=cs_1&provider=stripe');
    get.mockResolvedValueOnce({ data: [order('paid')] });
    render(<OrderSuccessPage />);
    expect(await screen.findByRole('heading', { name: 'Payment received' })).toBeTruthy();
    expect(get).toHaveBeenCalledWith('/api/orders/session/cs_1');
    expect(screen.getByText('500 ETB')).toBeTruthy();
  });

  it('says the payment is being confirmed while the order awaits payment, with no USD fallback', async () => {
    params.value = new URLSearchParams('session_id=cs_2');
    get.mockResolvedValueOnce({ data: [order('awaiting_payment', null)] });
    render(<OrderSuccessPage />);
    expect(await screen.findByRole('heading', { name: 'Payment is being confirmed' })).toBeTruthy();
    expect(screen.queryByText(/USD/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Check again' })).toBeTruthy();
  });

  it('reads a Chapa reference from the status route; none found is not paid', async () => {
    params.value = new URLSearchParams('tx_ref=tx-9&provider=chapa');
    get.mockResolvedValueOnce({ data: { status: null } });
    render(<OrderSuccessPage />);
    expect(await screen.findByRole('heading', { name: 'We could not find this payment' })).toBeTruthy();
    expect(get).toHaveBeenCalledWith('/api/orders/chapa/status/tx-9');
  });

  it('maps statuses', () => {
    expect(paymentStateFor(['paid', 'shipped'])).toBe('paid');
    expect(paymentStateFor(['paid', 'pending'])).toBe('pending');
    expect(paymentStateFor(['expired'])).toBe('not_paid');
    expect(paymentStateFor([])).toBe('not_found');
    expect(paymentStateFor([null])).toBe('not_found');
  });
});
