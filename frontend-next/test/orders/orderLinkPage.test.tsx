/**
 * The visitor's private order page (300-type build run, payment loop): it speaks of "the
 * business" (a tour operator, hotel or clinic is not a "seller") and shows day-first dates.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const client = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/api/client', () => ({ default: client, apiFetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useParams: () => ({ token: 'tok' }) }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: null }) }));

import OrderStatus from '@/views/OrderStatus';

const order = { id: 'o1', product_title: 'Simien day hike · 1 Jan 2027 · 1 person', product_type: 'tour', quantity: 1, unit_price: 3000, total_price: 3000,
  currency: 'ETB', status: 'awaiting_payment', payment_reference: null, has_receipt: false, payment_expires_at: '2026-12-19T09:00:00Z', created_at: '2026-12-12T06:00:00Z',
  event_date: '2027-01-01', guest_count: 1 };

describe('visitor order page', () => {
  it('says "the business" and writes the expiry day first', async () => {
    client.get.mockResolvedValue({ data: { order, gift: null, business: { business_name: 'Tour Operator', business_contact_phone: '+251911700300' },
      payment_accounts: [{ id: 'a1', method: 'mobile_money', provider_name: 'telebirr', account_name: 'Owner', account_number: '0911700300' }], receipt_uploads: false } });
    render(<OrderStatus />);
    expect(await screen.findByRole('heading', { name: 'Pay the business directly' })).toBeInTheDocument();
    expect(screen.getByText(/Expires on 19 Dec 2026 unless the business confirms your payment/)).toBeInTheDocument();
    expect(screen.queryByText(/seller/i)).toBeNull();
    expect(screen.getByRole('heading', { name: 'Business contact' })).toBeInTheDocument();
    expect(screen.queryByText(/\d+\/\d+\/\d{4}/)).toBeNull();
  });

  const later = new Date(Date.now() + 3 * 86400000).toISOString();
  const booking = { ...order, product_title: 'Box braids', product_type: 'appointment', starts_at: later, deposit_amount: 500, total_price: 1500 };
  const show = (o: Record<string, unknown>) => {
    client.get.mockResolvedValue({ data: { order: o, gift: null, business: { business_name: 'Hair Salon', business_contact_phone: '+251911700300' }, payment_accounts: [], receipt_uploads: false } });
    render(<OrderStatus />);
  };

  it('cancelling a booking asks once more; "Keep it" keeps it', async () => {
    client.post.mockResolvedValue({ data: {} });
    show(booking);
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel this booking' }));
    expect(client.post).not.toHaveBeenCalled();
    expect(screen.getByTestId('cancel-confirm')).toHaveTextContent('Cancel this booking? This cannot be undone.');
    fireEvent.click(screen.getByRole('button', { name: 'Keep it' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel this booking' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }));
    await waitFor(() => expect(client.post).toHaveBeenCalledWith('/api/direct-orders/link/tok/cancel'));
  });

  it('after the deposit is paid, says to contact the business to change or cancel', async () => {
    show({ ...booking, status: 'paid' });
    expect(await screen.findByTestId('change-booking')).toHaveTextContent('To change or cancel, contact the business.');
    expect(screen.queryByRole('button', { name: 'Cancel this booking' })).toBeNull();
  });
});
