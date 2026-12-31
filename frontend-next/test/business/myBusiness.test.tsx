/**
 * My business (/business) and the Orders filter it opens
 * (DECISIONS 2026-12-23).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import React from 'react';
import '@/lib/i18n';

const state = vi.hoisted(() => ({ query: '', flag: true, overview: null as unknown, fail: false, free: false }));
const replace = vi.hoisted(() => vi.fn());
const get = vi.hoisted(() => vi.fn());
const orderFilter = vi.hoisted(() => vi.fn());
const router = vi.hoisted(() => ({ replace, push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router, useSearchParams: () => new URLSearchParams(state.query) }));
vi.mock('@/components/subscription/TierGatedSection', () => ({ default: () => null }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => state.flag }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/api/client', () => ({ default: { get, post: vi.fn() } }));
vi.mock('@/lib/api/entities', () => ({
  entities: { Order: { filter: orderFilter }, Business: { filter: vi.fn(async () => []) } },
  fetchSalesSummary: vi.fn(async () => state.free ? { full: false, total_orders: 7, revenue: [{ currency: 'ETB', amount: 900 }], last_7_days: [] } : { full: true, last_7_days: [
    { orders: 2, revenue: [{ currency: 'ETB', amount: 100 }] },
    { orders: 1, revenue: [{ currency: 'ETB', amount: 50 }, { currency: 'USD', amount: 5 }] },
  ] }),
}));

import MyBusiness from '@/views/MyBusiness';
import Orders from '@/views/Orders';
import BusinessInventory from '@/views/BusinessInventory';

const none = { payments: 0, requests: 0, to_complete: 0, bookings: 0 };
const biz = (id: string, name: string, extra = {}) => ({
  id, name, logo_url: null, theme_color: null, category: 'shop', main_category: null, type: null, visibility: 'public',
  website: { id: `site-${id}`, slug: `slug-${id}`, section_types: [] }, website_state: 'live',
  plan: { tier: 'premium', active: true, ends_at: null }, todo: none, out_of_stock: 0, ...extra,
});
const answer = (businesses: unknown[], other = none) => ({ generated_at: '', businesses, other_orders: other });

beforeEach(() => {
  Object.assign(state, { query: '', flag: true, fail: false, free: false, overview: answer([]) });
  vi.clearAllMocks();
  localStorage.clear();
  get.mockImplementation(async (url: string) => {
    if (url === '/api/businesses/mine/overview') { if (state.fail) throw new Error('down'); return { data: state.overview }; }
    return { data: [] };
  });
  orderFilter.mockResolvedValue([]);
});

describe('My business page', () => {
  it('shows how to start when there is no business', async () => {
    render(<MyBusiness />);
    expect(await screen.findByRole('heading', { name: 'Start your business on Nodbusiness' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start a business' })).toHaveAttribute('href', '/business/create');
  });

  it('opens the business with payments to confirm, and links each count to its orders', async () => {
    state.overview = answer([biz('a', 'Quiet Cafe'), biz('b', 'Busy Shop', { todo: { ...none, payments: 2, bookings: 1 }, out_of_stock: 3 })]);
    render(<MyBusiness />);
    expect(await screen.findByRole('heading', { name: 'Busy Shop' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '2 payments to confirm' })).toHaveAttribute('href', '/orders?tab=selling&todo=payments&business=b');
    expect(screen.getByRole('link', { name: '1 booking coming up' })).toHaveAttribute('href', '/orders?tab=selling&todo=bookings&business=b');
    expect(screen.getByRole('link', { name: '3 products out of stock' })).toHaveAttribute('href', '/business/inventory?stock=out&business=b');
    expect(await screen.findByText('150 ETB + 5 USD')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Business'), { target: { value: 'a' } });
    expect(replace).toHaveBeenCalledWith('/business?business=a');
  });

  it('reminds an owner whose live business is not on the map, until it is hidden', async () => {
    state.overview = answer([biz('a', 'Selam Cafe', { live: true, on_map: false })]);
    const page = render(<MyBusiness />);
    expect(await screen.findByRole('heading', { name: 'You are not on the map' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Set my location' })).toHaveAttribute('href', '/business/edit?id=a#business-map');
    fireEvent.click(screen.getByRole('button', { name: 'I sell online only' }));
    expect(screen.queryByRole('link', { name: 'Set my location' })).toBeNull();
    page.unmount();
    render(<MyBusiness />);
    expect(await screen.findByRole('heading', { name: 'Selam Cafe' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Set my location' })).toBeNull();
  });

  it.each([['on the map', { live: true, on_map: true }], ['not live', { live: false, on_map: false }], ['an older API', { live: true }]])('no map reminder: %s', async (_, extra) => {
    state.overview = answer([biz('a', 'Selam Cafe', extra)]);
    render(<MyBusiness />);
    expect(await screen.findByRole('heading', { name: 'Selam Cafe' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Set my location' })).toBeNull();
  });

  it('asks the owner of a live business to choose its type, and links to the picker', async () => {
    state.overview = answer([biz('a', 'Selam Cafe', { live: true, main_category: 'Food & Beverage' })]);
    render(<MyBusiness />);
    expect(await screen.findByRole('heading', { name: 'Choose your business type' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Choose my type' })).toHaveAttribute('href', '/business/edit?id=a#business-type');
  });

  it.each([['a type is chosen', { live: true, type: 'Coffee Shop' }, true], ['not live', { live: false }, true], ['the picker is off', { live: true }, false]])('no type reminder: %s', async (_, extra, flag) => {
    state.flag = flag;
    state.overview = answer([biz('a', 'Selam Cafe', extra)]);
    render(<MyBusiness />);
    expect(await screen.findByRole('heading', { name: 'Selam Cafe' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Choose my type' })).toBeNull();
  });

  it('keeps to the business in the link, and offers the tools its type needs', async () => {
    state.query = 'business=a';
    state.overview = answer([biz('a', 'Lake Hotel', { main_category: 'Hospitality & Tourism' }), biz('b', 'Busy Shop', { todo: { ...none, payments: 2 } })]);
    render(<MyBusiness />);
    expect(await screen.findByRole('heading', { name: 'Lake Hotel' })).toBeInTheDocument();
    expect(screen.getByText('Nothing is waiting for you.')).toBeInTheDocument();
    const tools = within(screen.getByRole('region', { name: 'Manage' }));
    expect(tools.getByRole('link', { name: 'Tours' })).toBeInTheDocument();
    expect(tools.queryByRole('link', { name: 'Classes' })).toBeNull();
    expect(tools.getByRole('link', { name: 'Payment accounts' })).toHaveAttribute('href', '/business/edit?id=a#payment-accounts');
    expect(tools.getByRole('link', { name: 'Orders' })).toHaveAttribute('href', '/orders?tab=selling&business=a');
    // Every tool is under its purpose.
    const under = (name: string) => within(tools.getByRole('list', { name })).getAllByRole('link').map((a) => a.textContent);
    expect(under('Sell')).toEqual(['Orders', 'Products', 'Add a product', 'Rooms', 'Tours', 'My Coupons']);
    expect(under('How customers see you')).toEqual(['Business details', 'Website texts']);
    expect(under('Money')).toEqual(['Payment accounts', 'Plan and billing', 'Analytics']);
    expect(under('Talk')).toEqual(['Messages']);
  });

  it('says when customers cannot see the website', async () => {
    state.overview = answer([biz('a', 'Old Shop', { website_state: 'hidden', plan: { tier: 'freemium', active: false, ends_at: null } })]);
    render(<MyBusiness />);
    expect(await screen.findByText('Hidden from customers')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Renew plan' })).toHaveAttribute('href', '/business/subscription?businessId=a');
  });

  it('says a website was taken down and leads to the reason, not to the editor or a new website', async () => {
    state.overview = answer([biz('a', 'Old Shop', { website_state: 'taken_down' })]);
    render(<MyBusiness />);
    expect(await screen.findByText('Taken down')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See why' })).toHaveAttribute('href', '/showrooms/site-a');
    for (const name of [/Edit website/, /Make a website/, /Website texts/, /View site/]) expect(screen.queryByRole('link', { name })).toBeNull();
  });

  it('on Free shows the totals, never false zeros for the last 7 days', async () => {
    state.free = true;
    state.overview = answer([biz('a', 'Small Shop')]);
    render(<MyBusiness />);
    expect(await screen.findByText('900 ETB')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'All time' })).toBeInTheDocument();
    expect(screen.queryByText('Last 7 days')).toBeNull();
  });

  it('shows an error, never an empty page, when loading fails', async () => {
    state.fail = true;
    render(<MyBusiness />);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
    state.fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { name: 'Start your business on Nodbusiness' })).toBeInTheDocument();
  });
});

describe('Orders opened from My business', () => {
  it('asks for exactly the counted orders, stays on sales, and can show all', async () => {
    state.query = 'tab=selling&todo=payments&business=b';
    render(<Orders />);
    await waitFor(() => expect(orderFilter).toHaveBeenCalledWith({ seller_id: 'u1', todo: 'payments', business_id: 'b' }, '-created_at', 100));
    expect(await screen.findByText('Nothing is waiting here.')).toBeInTheDocument();
    expect(orderFilter).toHaveBeenCalledTimes(1); // no jump to purchases
    expect(screen.getByText('Payments to confirm')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show all orders' }));
    expect(replace).toHaveBeenCalledWith('/orders?tab=selling');
  });

  it('names the business it is filtered to, and whose order each is when they are mixed', async () => {
    const order = { seller_id: 'u1', buyer_name: 'Sara', quantity: 1, currency: 'ETB', total_price: 5, status: 'paid', created_at: new Date().toISOString() };
    const cake = { ...order, id: '1', product_title: 'Cake', business_name: 'Second Cafe' };
    state.query = 'tab=selling&business=b';
    orderFilter.mockResolvedValue([cake]);
    const one = render(<Orders />);
    expect(await screen.findByText('Orders of one business: Second Cafe')).toBeInTheDocument();
    expect(screen.queryByText('Second Cafe')).toBeNull();
    one.unmount();
    state.query = 'tab=selling';
    orderFilter.mockResolvedValue([cake, { ...order, id: '2', product_title: 'Phone', business_name: 'Phone Shop' }]);
    render(<Orders />);
    expect(await screen.findByText('Second Cafe')).toBeInTheDocument();
    expect(screen.getByText('Phone Shop')).toBeInTheDocument();
  });

  it('ignores an unknown filter', async () => {
    state.query = 'tab=selling&todo=nonsense';
    render(<Orders />);
    await waitFor(() => expect(orderFilter).toHaveBeenCalledWith({ seller_id: 'u1' }, '-created_at', 100));
  });
});

describe('Products opened from My business', () => {
  it('adds to that business and opens a product to edit it', async () => {
    state.query = 'business=b';
    get.mockImplementation(async () => ({ data: { products: [{ id: 'p1', title: 'Cake', price: 5, currency: 'ETB', stock: 2, category: null, status: 'active', created_at: '2026-12-01' }] } }));
    render(<BusinessInventory />);
    expect(await screen.findByRole('link', { name: /Cake/ })).toHaveAttribute('href', '/products/edit?id=p1&business=b&from=products');
    expect(screen.getByRole('heading', { name: 'Products' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add a product' })).toHaveAttribute('href', '/products/create?business=b');
  });
});
