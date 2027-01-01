/**
 * Orders for someone without a business (owner, 1 Jan 2027): only what they bought,
 * unless sales are left from a business they had.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({ query: '', has_business: false, filter: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }), useSearchParams: () => new URLSearchParams(h.query), usePathname: () => '/orders' }));
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockResolvedValue({ data: [] }), post: vi.fn() } }));
vi.mock('@/lib/api/entities', () => ({ entities: { Order: { filter: h.filter, update: vi.fn() } } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
const user = { id: 'u1', get has_business() { return h.has_business; } };
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user }) }));
vi.mock('@/lib/messaging', () => ({ useStartChat: () => vi.fn() }));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));

import Orders from '@/views/Orders';

const order = (title: string) => ({ id: title, seller_id: 's', buyer_id: 'u1', product_title: title, quantity: 1, currency: 'ETB', status: 'completed', product_type: 'product', total_price: 10, created_at: new Date().toISOString() });
const orders = (sold: string[], bought: string[]) => h.filter.mockImplementation((f: { seller_id?: string }) => Promise.resolve((f.seller_id ? sold : bought).map(order)));
beforeEach(() => { Object.assign(h, { query: 'tab=buying', has_business: false }); h.filter.mockReset(); });
afterEach(cleanup);

describe('Orders without a business', () => {
  it('shows only purchases', async () => {
    orders([], ['Milk']);
    render(<Orders />);
    expect(await screen.findByText('Milk')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'My Purchases' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'My Sales' })).toBeNull();
  });

  it('keeps old sales within reach after the business was deleted', async () => {
    orders(['Old sale'], ['Milk']);
    render(<Orders />);
    expect(await screen.findByText('Milk')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'My Sales' })).toBeInTheDocument();
  });

  it('changes nothing for an owner', async () => {
    Object.assign(h, { query: '', has_business: true });
    orders(['A sale'], []);
    render(<Orders />);
    expect(await screen.findByText('A sale')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'My Sales' })).toBeInTheDocument();
  });
});
