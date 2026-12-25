/**
 * Gift cards and packages (Beauty & Personal Care audit F-005), builder A:
 * visitors see the offers and order as guests; the Studio preview and the
 * owner never buy; the owner checks a code and takes an amount off.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import '@/lib/i18n';
import GiftCardsSection from '@/components/gifts/GiftCardsSection';
import GiftManager from '@/components/gifts/GiftManager';

const card = { id: 'g1', business_id: 'b1', kind: 'gift_card', name: 'Gift card 1,000 ETB', description: null, price: 1000, currency: 'ETB', value: 1000, visits: null, service_id: null, service_name: null, valid_days: 365, active: true };
const pack = { ...card, id: 'g2', kind: 'package', name: '5 massages', price: 6500, value: null, visits: 5, service_name: 'Massage' };

beforeEach(() => {
  http.get.mockReset(); http.post.mockReset();
  http.get.mockImplementation(async (url: string) => (url.endsWith('/gift-offers') ? { data: { enabled: true, offers: [card, pack] } }
    : url.endsWith('/gift-codes') ? { data: { codes: [{ id: 'c9', kind: 'package', name: '5 massages', code_last4: 'WXYZ', currency: 'ETB', balance: null, initial_value: null, visits_left: 3, initial_visits: 5, expires_at: '2027-05-01T00:00:00Z', expired: false, gift_recipient_name: 'Selam' }] } }
    : { data: { enabled: true, services: [] } }));
});

describe('gift cards section', () => {
  it('lists cards and packages, and a guest orders one', async () => {
    http.post.mockResolvedValue({ data: { access_token: 'gtok', order: { id: 'o1' } } });
    render(<GiftCardsSection businessId="b1" themeColor="#9d174d" />);
    expect(await screen.findByText('1,000 ETB to spend · valid 365 days')).toBeInTheDocument();
    expect(screen.getByText('5 visits · Massage · valid 365 days')).toBeInTheDocument();
    fireEvent.click(screen.getAllByTestId('buy-gift')[0]);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Abebe' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+251911223344' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'abebe@example.test' } });
    fireEvent.change(screen.getByLabelText('For (optional)'), { target: { value: 'Selam' } });
    fireEvent.click(screen.getByRole('button', { name: 'Order and pay the business' }));
    expect(await screen.findByRole('link', { name: 'Open my order' })).toHaveAttribute('href', '/order/gtok');
    expect(http.post).toHaveBeenCalledWith('/api/direct-orders/gifts', expect.objectContaining({ offer_id: 'g1', recipient_name: 'Selam' }));
  });

  it('never buys from the Studio preview, and shows nothing to visitors when there are no offers', async () => {
    render(<GiftCardsSection businessId="b1" themeColor="#000" preview />);
    for (const b of await screen.findAllByTestId('buy-gift')) expect(b).toBeDisabled();
    http.get.mockResolvedValue({ data: { enabled: true, offers: [] } });
    const { container } = render(<GiftCardsSection businessId="b2" themeColor="#000" />);
    await waitFor(() => expect(http.get).toHaveBeenCalledWith('/api/businesses/b2/gift-offers'));
    expect(container).toBeEmptyDOMElement();
  });
});

describe('owner gift screen', () => {
  it('checks a code and takes an amount off', async () => {
    const code = { id: 'c1', kind: 'gift_card', name: 'Gift card 1,000 ETB', code_last4: 'JKMN', currency: 'ETB', initial_value: 1000, balance: 1000, initial_visits: null, visits_left: null, expires_at: '2027-11-29T00:00:00Z', expired: false };
    http.post.mockImplementation(async (url: string) => (url.endsWith('/lookup') ? { data: { code, uses: [] } } : { data: { code: { ...code, balance: 600 } } }));
    render(<GiftManager businessId="b1" />);
    expect(await screen.findByText(/5 visits of Massage/)).toBeInTheDocument();
    expect(await screen.findByTestId('gift-codes-sold')).toHaveTextContent('…WXYZ5 massages· 3 visits left· for Selam');
    fireEvent.change(screen.getByLabelText('Code'), { target: { value: 'abcd-efgh-jkmn' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(await screen.findByTestId('gift-code-found')).toHaveTextContent('1,000 ETB left');
    fireEvent.change(screen.getByLabelText('Amount to take off (ETB)'), { target: { value: '400' } });
    fireEvent.click(screen.getByRole('button', { name: 'Use' }));
    await waitFor(() => expect(screen.getByTestId('gift-code-found')).toHaveTextContent('600 ETB left'));
    expect(http.post).toHaveBeenLastCalledWith('/api/businesses/b1/gift-codes/redeem', { code: 'abcd-efgh-jkmn', amount: 400 }, { headers: { 'Idempotency-Key': expect.any(String) } });
  });

  it('says why a use is refused right by the Use button, and writes dates day first (300-type run, 12 Dec)', async () => {
    const code = { id: 'c1', kind: 'package', name: '5 massages', code_last4: 'JKMN', currency: 'ETB', initial_value: null, balance: null, initial_visits: 5, visits_left: 1, expires_at: '2027-11-29T00:00:00Z', expired: false };
    http.post.mockImplementation(async (url: string) => {
      if (url.endsWith('/lookup')) return { data: { code, uses: [] } };
      throw { error: 'Only 1 visit left' };
    });
    render(<GiftManager businessId="b1" />);
    fireEvent.change(await screen.findByLabelText('Code'), { target: { value: 'abcd-efgh-jkmn' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(await screen.findByTestId('gift-code-found')).toHaveTextContent('5 massages · 1 visit left · valid until 29 Nov 2027');
    fireEvent.change(screen.getByLabelText('Visits to use'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Use' }));
    const alert = await screen.findByTestId('gift-counter-error');
    expect(alert).toHaveTextContent('Only 1 visit left');
    expect(alert.parentElement).toBe(screen.getByTestId('gift-code-found').parentElement);
  });

  it('a retry of the same use sends the same key, so it is taken once; a new use gets a new key (QA pass 2 D-6)', async () => {
    const code = { id: 'c1', kind: 'gift_card', name: 'Card', code_last4: 'JKMN', currency: 'ETB', initial_value: 1000, balance: 1000, initial_visits: null, visits_left: null, expires_at: '2027-11-29T00:00:00Z', expired: false };
    let redeemCalls = 0;
    http.post.mockImplementation(async (url: string) => {
      if (url.endsWith('/lookup')) return { data: { code, uses: [] } };
      redeemCalls += 1;
      if (redeemCalls === 1) throw { error: 'Network error' };
      return { data: { code: { ...code, balance: 1000 - 100 * (redeemCalls - 1) } } };
    });
    render(<GiftManager businessId="b1" />);
    fireEvent.change(await screen.findByLabelText('Code'), { target: { value: 'abcd-efgh-jkmn' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    await screen.findByTestId('gift-code-found');
    const keys = () => http.post.mock.calls.filter(([u]) => String(u).endsWith('/redeem')).map((c) => c[2].headers['Idempotency-Key']);
    fireEvent.change(screen.getByLabelText('Amount to take off (ETB)'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Use' }));
    await screen.findByTestId('gift-counter-error');
    fireEvent.click(screen.getByRole('button', { name: 'Use' }));
    await waitFor(() => expect(screen.getByTestId('gift-code-found')).toHaveTextContent('900 ETB left'));
    fireEvent.change(screen.getByLabelText('Amount to take off (ETB)'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Use' }));
    await waitFor(() => expect(keys()).toHaveLength(3));
    const [first, retry, next] = keys();
    expect(retry).toBe(first);
    expect(next).not.toBe(first);
  });
});
