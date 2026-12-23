/** Paid tools on screen: whose plan counts, an ended plan, the right plan name, and analytics on Free. */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

const get = vi.hoisted(() => vi.fn());
/** The server says whether the plan has the full analytics, and leaves the rest out when it has not. */
const answer = vi.hoisted(() => ({ full: false }));
const summary = vi.hoisted(() => () => ({
  generated_at: new Date().toISOString(), full: answer.full, total_orders: 0, revenue: [], by_status: [], last_7_days: [],
  product_count: 0, product_views: 0, product_saves: 0, paid_product_orders: 0, products: [], by_business: [], recent_orders: [],
}));
vi.mock('@/lib/api/client', () => ({ default: { get } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams('business=b1') }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/api/entities', () => ({
  entities: {
    UserProfile: { filter: async () => [{ user_id: 'u1' }] },
    Business: { filter: async () => [{ id: 'b1', business_name: 'Selam', business_category: 'shop' }] },
  },
  fetchSalesSummary: async () => summary(),
}));

import { fetchPlanLevel, levelMeets, levelOf } from '@/lib/planLevel';
import TierGatedSection from '@/components/subscription/TierGatedSection';
import BusinessAnalytics from '@/views/BusinessAnalytics';

const soon = new Date(Date.now() + 86_400_000).toISOString();
const past = new Date(Date.now() - 86_400_000).toISOString();
const plan = (tier: string, current_period_end: string | null) => get.mockResolvedValue({ data: { tier, current_period_end } });
beforeEach(() => { get.mockReset(); });

describe('plan level', () => {
  it('counts an ended or unknown plan as Free', () => {
    expect(levelOf({ tier: 'pro', current_period_end: soon })).toBe('pro');
    expect(levelOf({ tier: 'pro', current_period_end: past })).toBe('freemium');
    expect(levelOf({ tier: 'gold', current_period_end: soon })).toBe('freemium');
    expect(levelOf(null)).toBe('freemium');
    expect([levelMeets('normal', 'premium'), levelMeets('pro', 'premium')]).toEqual([false, true]);
  });

  it('asks for the plan of the given business', async () => {
    plan('premium', soon);
    expect(await fetchPlanLevel('b2')).toBe('premium');
    expect(get).toHaveBeenCalledWith('/api/subscriptions/my', { params: { businessId: 'b2' } });
    get.mockImplementation(async () => { throw new Error('offline'); });
    expect(await fetchPlanLevel('b2')).toBe('freemium');
  });

  it('names the plan that is really needed', async () => {
    plan('freemium', null);
    const { rerender } = render(<TierGatedSection feature="bulk_import" businessId="b1">open</TierGatedSection>);
    await waitFor(() => expect(screen.getByText(/Requires the Premium plan/)).toBeTruthy());
    rerender(<TierGatedSection feature="live_location_tracking" businessId="b1">open</TierGatedSection>);
    expect(screen.getByText(/Requires the Pro plan/)).toBeTruthy();
  });
});

describe('analytics', () => {
  it('Free sees the main numbers, and what Premium adds', async () => {
    answer.full = false;
    render(<BusinessAnalytics />);
    await waitFor(() => expect(screen.getByTestId('analytics-locked')).toBeTruthy());
    expect(screen.queryByText('Export CSV')).toBeNull();
    expect(screen.queryByText(/Sales Performance/)).toBeNull();
  });

  it('Premium sees the charts and the report', async () => {
    answer.full = true;
    render(<BusinessAnalytics />);
    await waitFor(() => expect(screen.getByText(/Sales Performance/)).toBeTruthy());
    expect(screen.getByText(/Export CSV/)).toBeTruthy();
    expect(screen.queryByTestId('analytics-locked')).toBeNull();
  });
});
