/**
 * My business (/business), the profile card and the Orders filter it opens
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
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => state.flag }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/api/client', () => ({ default: { get, post: vi.fn() } }));
vi.mock('@/lib/api/entities', () => ({
  entities: { Order: { filter: orderFilter } },
  fetchSalesSummary: vi.fn(async () => state.free ? { full: false, total_orders: 7, revenue: [{ currency: 'ETB', amount: 900 }], last_7_days: [] } : { full: true, last_7_days: [
    { orders: 2, revenue: [{ currency: 'ETB', amount: 100 }] },
    { orders: 1, revenue: [{ currency: 'ETB', amount: 50 }, { currency: 'USD', amount: 5 }] },
  ] }),
}));

import MyBusiness from '@/views/MyBusiness';
import MyBusinessCard from '@/components/profile/MyBusinessCard';
import Orders from '@/views/Orders';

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
  });

  it('says when customers cannot see the website', async () => {
    state.overview = answer([biz('a', 'Old Shop', { website_state: 'hidden', plan: { tier: 'freemium', active: false, ends_at: null } })]);
    render(<MyBusiness />);
    expect(await screen.findByText('Hidden from customers')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Renew plan' })).toHaveAttribute('href', '/business/subscription?businessId=a');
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

describe('the card on the own profile', () => {
  it('leads an owner to My business with the number waiting', async () => {
    state.overview = answer([biz('a', 'Busy Shop', { todo: { ...none, payments: 2, bookings: 9 } }), biz('b', 'Cafe')], { ...none, to_complete: 1 });
    render(<MyBusinessCard userId="u1" />);
    const card = await screen.findByRole('link', { name: /My business/ });
    expect(card).toHaveAttribute('href', '/business');
    expect(card).toHaveTextContent('Busy Shop and 1 more');
    expect(card).toHaveTextContent('3 things waiting for you');
  });

  it('invites someone without a business until they close it', async () => {
    const first = render(<MyBusinessCard userId="u1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('link')).toBeNull();
    first.unmount();
    render(<MyBusinessCard userId="u1" />);
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('stays away, and does not break the profile, when the answer is incomplete', async () => {
    state.overview = { success: true };
    render(<><MyBusinessCard userId="u1" /><p>profile</p></>);
    await waitFor(() => expect(get).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.getByText('profile')).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('is not there when the flag is off', () => {
    state.flag = false;
    const { container } = render(<MyBusinessCard userId="u1" />);
    expect(container).toBeEmptyDOMElement();
    expect(get).not.toHaveBeenCalled();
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

  it('ignores an unknown filter', async () => {
    state.query = 'tab=selling&todo=nonsense';
    render(<Orders />);
    await waitFor(() => expect(orderFilter).toHaveBeenCalledWith({ seller_id: 'u1' }, '-created_at', 100));
  });
});
