/** Paid tools on screen: whose plan counts, an ended plan, the right plan name, and analytics on Free. */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

const get = vi.hoisted(() => vi.fn());
/** The server says whether the plan has the full analytics, and leaves the rest out when it has not. */
const answer = vi.hoisted(() => ({ full: false, report: false }));
const summary = vi.hoisted(() => () => ({
  generated_at: new Date().toISOString(), full: answer.full, report: answer.report, total_orders: 0, revenue: [], by_status: [], last_7_days: [],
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

import '@/lib/i18n';
import { fetchPlanLevel, levelMeets, levelOf } from '@/lib/planLevel';
import TierGatedSection from '@/components/subscription/TierGatedSection';
import CouponsManage from '@/views/CouponsManage';
import FeedSpotlightPanel from '@/components/showroom/studio/FeedSpotlightPanel';
import StaffManager from '@/components/appointments/StaffManager';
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
    get.mockResolvedValue({ data: { tier: 'freemium', features: { bulk_import: false, live_location_tracking: false } } });
    const { rerender } = render(<TierGatedSection feature="bulk_import" businessId="b1">open</TierGatedSection>);
    await waitFor(() => expect(screen.getByText(/Requires the Premium plan/)).toBeTruthy());
    expect(get).toHaveBeenCalledWith('/api/subscriptions/features', { params: { business_id: 'b1' } });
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

  it('Premium sees the charts; the download comes with Pro', async () => {
    answer.full = true;
    render(<BusinessAnalytics />);
    await waitFor(() => expect(screen.getByText(/Sales Performance/)).toBeTruthy());
    expect(screen.queryByText(/Export CSV/)).toBeNull();
    expect(screen.getByTestId('report-plan-note')).toBeTruthy();
  });

  it('Pro sees the charts and the report', async () => {
    answer.full = true; answer.report = true;
    render(<BusinessAnalytics />);
    await waitFor(() => expect(screen.getByText(/Sales Performance/)).toBeTruthy());
    expect(screen.getByText(/Export CSV/)).toBeTruthy();
    expect(screen.queryByTestId('analytics-locked')).toBeNull();
  });
});

/** What the server says about the paid tools; lists are empty. */
const tools = (features: Record<string, boolean>) => get.mockImplementation(async (url: string) =>
  ({ data: url === '/api/subscriptions/features' ? { tier: 'freemium', features } : [] }));

describe('paid tools', () => {
  it('coupons: a locked owner sees the plan, not the form', async () => {
    tools({ coupons: false });
    render(<CouponsManage />);
    expect(await screen.findByTestId('coupons-plan-note')).toBeTruthy();
    expect((screen.getByRole('button', { name: /New Coupon/i }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('nothing is locked when the plan cannot be loaded (the server still checks)', async () => {
    get.mockImplementation(async (url: string) => { if (url === '/api/subscriptions/features') throw new Error('offline'); return { data: [] }; });
    render(<CouponsManage />);
    await waitFor(() => expect(get).toHaveBeenCalledWith('/api/subscriptions/features', { params: {} }));
    expect(screen.queryByTestId('coupons-plan-note')).toBeNull();
  });

  it('staff: adding someone is replaced by the plan note', async () => {
    tools({ staff_booking: false });
    render(<StaffManager businessId="b1" services={[]} />);
    expect(await screen.findByTestId('staff-plan-note')).toBeTruthy();
    expect(screen.queryByLabelText('Name clients see')).toBeNull();
  });

  it('feed highlight: automatic stays open, choosing sections is locked', async () => {
    tools({ spotlight_choice: false });
    render(<FeedSpotlightPanel showroomId="" businessId="b1" activeSections={['hero', 'items', 'faq']} initialMode={null} initialSectionIds={[]} initialCarouselCount={3} themeColor="#2563eb" onClose={vi.fn()} onSaved={vi.fn()} />);
    expect(await screen.findByTestId('spotlight-plan-note')).toBeTruthy();
    const [auto, chosen] = screen.getAllByRole('radio') as HTMLInputElement[];
    expect([auto.disabled, chosen.disabled]).toEqual([false, true]);
  });
});
