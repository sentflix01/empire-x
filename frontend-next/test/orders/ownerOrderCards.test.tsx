/**
 * The owner's Orders cards (300-type build run, owner check): a request that never gets
 * a price does not say "price to confirm", long details wrap inside a capped column so the
 * title stays readable on a phone, and one guest reads "1 guest".
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import React from 'react';

const client = vi.hoisted(() => ({ get: vi.fn(() => Promise.resolve({ data: [] })), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: client }));
const filter = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/entities', () => ({ entities: { Order: { filter, update: vi.fn() } } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
const { confirmAction } = vi.hoisted(() => ({ confirmAction: vi.fn() }));
vi.mock('@/lib/confirmAction', () => ({ confirmAction, promptText: vi.fn(), showNotice: vi.fn() }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'seller-1' } }) }));
vi.mock('@/lib/messaging', () => ({ useStartChat: () => vi.fn() }));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));

import Orders from '@/views/Orders';

const base = { seller_id: 'seller-1', buyer_id: null, buyer_name: 'Guest Tester', quantity: 1, currency: 'ETB', status: 'requested', created_at: new Date().toISOString() };

describe("owner's Orders cards", () => {
  it('no-price requests say "awaiting reply"; priced ones keep "price to confirm"; 1 guest is singular', async () => {
    filter.mockResolvedValue([
      { ...base, id: 'a1', product_type: 'admission', product_title: 'Application: First meeting', learner_name: 'Abebe Kebede', learner_birth_date: '2020-12-12', start_term: 'September 2027 intake' },
      { ...base, id: 'c1', product_type: 'catering', product_title: 'Catering · 23 Dec 2026 · 1 guest', event_date: '2026-12-23', guest_count: 1 },
    ]);
    render(<Orders />);
    const details = await screen.findByTestId('order-admission');
    expect(details.parentElement).toHaveClass('max-w-[50%]');
    expect(screen.getByText('Request: awaiting reply')).toBeInTheDocument();
    expect(screen.getAllByText('Request: price to confirm')).toHaveLength(1);
    expect(screen.getByTestId('order-catering')).toHaveTextContent(/· 1 guest$/);
  });

  it('a paid tour is marked as completed, not processing; paid goods keep processing', async () => {
    filter.mockResolvedValue([
      { ...base, id: 't1', product_type: 'tour', product_title: 'Simien day hike', status: 'paid', total_price: 3000 },
      { ...base, id: 'g1', product_type: 'product', product_title: 'Cotton dress', status: 'paid', total_price: 2400 },
    ]);
    render(<Orders />);
    expect(await screen.findAllByRole('button', { name: 'Mark as completed' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Mark as processing' })).toHaveLength(1);
  });

  it('a paid gift card has no shipping step, only "Re-send code"', async () => {
    filter.mockResolvedValue([{ ...base, id: 'gc1', product_type: 'gift', product_title: 'Salon gift card', status: 'paid', total_price: 1000 }]);
    render(<Orders />);
    expect(await screen.findByRole('button', { name: 'Re-send code' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mark as/ })).toBeNull();
  });

  it('a deposit booking asks to confirm the deposit, then says "Deposit paid"; prices have thousands separators', async () => {
    const appt = { ...base, product_type: 'appointment', product_title: 'Box braids · Mon 14 Dec, 08:00', starts_at: '2026-12-14T05:00:00Z', total_price: '1500.00', deposit_amount: '500.00', staff_name: 'Hana' };
    filter.mockResolvedValue([{ ...appt, id: 'd1', status: 'awaiting_payment' }, { ...appt, id: 'd2', status: 'paid' }]);
    render(<Orders />);
    expect(await screen.findByRole('button', { name: 'Confirm deposit received' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm payment received' })).toBeNull();
    expect(screen.getByText('Deposit paid')).toBeInTheDocument();
    expect(screen.getAllByText('1,500 ETB')).toHaveLength(2);
    expect(screen.getAllByTestId('order-appointment')[0]).toHaveTextContent('with Hana');
  });

  it('a package of visits is not called a gift card', async () => {
    filter.mockResolvedValue([
      { ...base, id: 'p1', product_type: 'gift', product_title: '5 braiding visits', status: 'awaiting_payment', total_price: 6000, gift_kind: 'package' },
      { ...base, id: 'p2', product_type: 'gift', product_title: 'Salon gift card', status: 'awaiting_payment', total_price: 1000, gift_kind: 'gift_card' },
    ]);
    render(<Orders />);
    const lines = await screen.findAllByTestId('order-gift');
    expect(lines.map((l) => l.textContent)).toEqual([expect.stringMatching(/^Package of visits ·/), expect.stringMatching(/^Gift card ·/)]);
  });

  it('a hired machine is counted as a machine, a hired car as a vehicle', async () => {
    const hire = { ...base, product_type: 'rental', check_in: '2026-12-22', check_out: '2026-12-24', nights: 2, rooms: 1, total_price: 2400 };
    filter.mockResolvedValue([
      { ...hire, id: 'm1', product_title: 'Camera kit · 2 days', job_details: { with_operator: false } },
      { ...hire, id: 'v1', product_title: 'Toyota Corolla · 2 days', job_details: null },
    ]);
    render(<Orders />);
    const lines = await screen.findAllByTestId('order-stay');
    expect(lines.map((l) => l.textContent)).toEqual([expect.stringMatching(/· 1 machine$/), expect.stringMatching(/· 1 vehicle$/)]);
  });

  it('someone who sells nothing opens on their purchases, which name the business', async () => {
    filter.mockImplementation(async (f: Record<string, string>) => (f.seller_id ? [] : [
      { ...base, id: 'b1', seller_id: 'owner-9', buyer_id: 'seller-1', product_type: 'quote', product_title: 'Kitchen fit-out', business_name: 'Hair Salon 9d106a' },
    ]));
    render(<Orders />);
    expect(await screen.findByText('From: Hair Salon 9d106a')).toBeInTheDocument();
    expect(screen.getByText("Waiting for the business's price")).toBeInTheDocument();
    expect(filter).toHaveBeenLastCalledWith({ buyer_id: 'seller-1' }, '-created_at', 100);
    filter.mockReset();
  });

  it("a visitor's booking: deposit wording, cancel asks first, no delivery tracking", async () => {
    filter.mockImplementation(async (f: Record<string, string>) => (f.seller_id ? [] : [
      { ...base, id: 'a9', seller_id: 'owner-9', buyer_id: 'seller-1', product_type: 'appointment', product_title: 'Box braids', status: 'awaiting_payment',
        starts_at: new Date(Date.now() + 3 * 86400000).toISOString(), total_price: '1500.00', deposit_amount: '500.00', business_name: 'Hair Salon' },
    ]));
    confirmAction.mockResolvedValue(false);
    render(<Orders />);
    expect(await screen.findByRole('button', { name: "I've paid the deposit" })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Message the business/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel booking' }));
    await waitFor(() => expect(confirmAction).toHaveBeenCalledWith(expect.objectContaining({ title: 'Cancel this booking?', description: 'This cannot be undone.', destructive: true })));
    expect(client.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Show order details' }));
    expect(screen.queryByText('Delivery Tracking')).toBeNull();
    confirmAction.mockReset(); filter.mockReset();
  });
  it('says which list is shown with aria-pressed, not only colour (audit NB-325)', async () => {
    filter.mockResolvedValue([]);
    render(<Orders />);
    const group = await waitFor(() => { const g = document.querySelector('[data-page-guide="orders-tabs"]'); if (!g) throw new Error('no switch'); return g as HTMLElement; });
    expect(group).toHaveAttribute('role', 'group');
    // With no sales the page opens on purchases, so start from whichever side is on.
    const on = await within(group).findByRole('button', { pressed: true });
    const off = within(group).getByRole('button', { pressed: false });
    fireEvent.click(off);
    expect(off).toHaveAttribute('aria-pressed', 'true');
    expect(on).toHaveAttribute('aria-pressed', 'false');
  });
});

