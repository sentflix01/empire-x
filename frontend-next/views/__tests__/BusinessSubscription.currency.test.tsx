import React from 'react';
import '@/lib/i18n';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import BusinessSubscriptionPage from '@/views/BusinessSubscription';

const { api, route } = vi.hoisted(() => ({
  api: { get: vi.fn(), post: vi.fn() },
  route: { searchParams: new URLSearchParams() },
}));

vi.mock('@/lib/api/client', () => ({ default: api }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => route.searchParams,
}));

let currentTier = 'normal';
const plans = {
  freemium: {
    tier: 'freemium',
    label: 'Free',
    prices: { ETB: 0, USD: 0 },
    currencyAvailability: { ETB: true, USD: true },
    features: [],
  },
  normal_monthly: {
    tier: 'normal',
    label: 'Normal',
    closed: true,
    prices: { ETB: 100, USD: 1 },
    currencyAvailability: { ETB: true, USD: true },
    features: [],
  },
  premium_monthly: {
    tier: 'premium',
    label: 'Premium',
    prices: { ETB: 500, USD: 5 },
    currencyAvailability: { ETB: true, USD: true },
    features: [],
  },
  pro_monthly: {
    tier: 'pro',
    label: 'Pro',
    prices: { ETB: 1000, USD: 10 },
    currencyAvailability: { ETB: true, USD: true },
    features: ['Everything in Premium'],
    comingSoon: ['Webhook outbound events', 'Business API keys'],
  },
  enterprise: {
    label: 'Enterprise',
    prices: { ETB: null, USD: null },
    pricingCurrencies: ['ETB', 'USD'],
    features: [],
    comingSoon: ['External API data sources'],
    contactRequired: true,
  },
};

describe('business subscription billing currency', () => {
  beforeEach(() => {
    api.get.mockReset().mockImplementation((url: string) => Promise.resolve({
      data: url === '/api/businesses'
        ? [{ id: 'business-1', business_name: 'Example business' }]
        : url === '/api/subscriptions/plans'
          ? plans
          : {
            tier: currentTier,
            currency: 'ETB',
            status: 'active',
            current_period_end: null,
            cancel_at_period_end: false,
            product_count: 0,
            storage_used_bytes: 0,
          },
    }));
    api.post.mockReset();
    currentTier = 'normal';
    route.searchParams = new URLSearchParams();
  });

  it('updates displayed prices when the user selects USD', async () => {
    const user = userEvent.setup();
    render(<BusinessSubscriptionPage />);

    const currencySelect = await screen.findByLabelText('Billing currency');
    await waitFor(() => expect(document.body.textContent).toContain('Billing currency: ETB'));
    expect(screen.getByText(/500 ETB/)).toBeInTheDocument();

    await user.selectOptions(currencySelect, 'USD');

    expect(screen.getAllByText(/USD \$1/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/USD \$5/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/USD \$10/).length).toBeGreaterThan(0);
  });

  it('sends the selected currency when starting checkout', async () => {
    const user = userEvent.setup();
    api.post.mockReturnValue(new Promise(() => {}));
    render(<BusinessSubscriptionPage />);

    const currencySelect = await screen.findByLabelText('Billing currency');
    await user.selectOptions(currencySelect, 'USD');
    const premiumCard = screen.getByText('Premium', { selector: 'p' }).closest<HTMLDivElement>('.bg-card');
    if (!premiumCard) throw new Error('Premium plan card was not rendered');
    await user.click(within(premiumCard).getByRole('button', { name: 'Choose plan' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/api/subscriptions/create', expect.objectContaining({
      plan: 'premium_monthly',
      currency: 'USD',
      business_id: 'business-1',
    })));
  });

  // DECISIONS 2026-12-09 App batch, decision 6 (NB-003, NB-034, NB-112).
  it('shows coming-soon features apart from what the plan includes', async () => {
    render(<BusinessSubscriptionPage />);
    const proCard = (await screen.findByText('Pro', { selector: 'p' })).closest<HTMLDivElement>('.bg-card');
    if (!proCard) throw new Error('Pro plan card was not rendered');
    const lists = within(proCard).getAllByRole('list');
    expect(lists[0]).toHaveTextContent('Everything in Premium');
    expect(lists[0]).not.toHaveTextContent('Webhook');
    const soon = within(proCard).getByRole('list', { name: 'Coming soon, not included yet' });
    expect(soon).toHaveTextContent('Webhook outbound events');
    expect(soon).toHaveTextContent('Business API keys');
  });

  // DECISIONS 2026-12-22: Free, Premium, Pro and Enterprise; Normal is closed.
  it('shows the Free level and not Normal to a business without a plan', async () => {
    currentTier = 'freemium';
    render(<BusinessSubscriptionPage />);
    expect(await screen.findByText('Free', { selector: 'p' })).toBeInTheDocument();
    expect(screen.queryByText('Normal', { selector: 'p' })).not.toBeInTheDocument();
  });

  it('tells a business on Normal that it moves to Free, and does not let it pay again', async () => {
    render(<BusinessSubscriptionPage />);
    const note = await screen.findByText(/Normal plan is no longer sold.*moves to Free/);
    expect(within(note.closest<HTMLDivElement>('.bg-card')!).queryByRole('button')).not.toBeInTheDocument();
  });

  it('says why Free was not enough when it was not the sections', async () => {
    currentTier = 'freemium';
    route.searchParams = new URLSearchParams({ requiredTier: 'premium', reason: 'account' });
    render(<BusinessSubscriptionPage />);
    expect(await screen.findByText(/already has a business on Free/)).toBeInTheDocument();
  });

  it('shows external API data as coming soon under Enterprise', async () => {
    render(<BusinessSubscriptionPage />);
    const card = (await screen.findByText('Enterprise', { selector: 'p' })).closest<HTMLDivElement>('.bg-card');
    expect(within(card!).getByRole('list', { name: 'Coming soon, not included yet' })).toHaveTextContent('External API data sources');
  });
});
