/**
 * The visitor's private order page (300-type build run, payment loop): it speaks of "the
 * business" (a tour operator, hotel or clinic is not a "seller") and shows day-first dates.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

const client = vi.hoisted(() => ({ get: vi.fn() }));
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
});
