/**
 * An order link (/orders?order=<id>, from an order card in a chat) opens that
 * order for a buyer who sells nothing. Before the fix the page stayed on an
 * empty "My Sales" ("No sales yet"), because the switch to My Purchases ran
 * only when the sales list had orders (audience video 3 capture, 14 Dec).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

// The seller-name lookup takes a moment, as on a real network: the list is still loading when the orders arrive.
const client = vi.hoisted(() => ({ get: vi.fn(() => new Promise((r) => setTimeout(() => r({ data: [] }), 80))), post: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: client }));
const filter = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/entities', () => ({ entities: { Order: { filter, update: vi.fn() } } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'buyer-1' } }) }));
vi.mock('@/lib/messaging', () => ({ useStartChat: () => vi.fn() }));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));

import Orders from '@/views/Orders';

const order = { id: 'o1', seller_id: 'seller-1', buyer_id: 'buyer-1', product_title: 'Milk 1 L', quantity: 2, currency: 'ETB', status: 'shipped', product_type: 'product', total_price: 140, created_at: new Date().toISOString() };

describe('an order link for a buyer', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('opens My Purchases with that order, expanded, when the buyer has no sales', async () => {
    window.history.replaceState(null, '', '/orders?order=o1');
    filter.mockImplementation((f: { seller_id?: string }) => Promise.resolve(f.seller_id ? [] : [order]));
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    render(<Orders />);
    expect(await screen.findByText('Milk 1 L')).toBeInTheDocument();
    expect(screen.queryByText('No sales yet')).toBeNull();
    expect(filter).toHaveBeenCalledWith({ buyer_id: 'buyer-1' }, '-created_at', 100);
    // ...and opens its details (with the delivery tracking), as the link promises.
    expect(await screen.findByRole('button', { name: 'Hide order details', expanded: true })).toBeInTheDocument();
  });
});
