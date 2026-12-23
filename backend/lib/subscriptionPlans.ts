/**
 * lib/subscriptionPlans.ts — Business subscription tier definitions
 *
 * Levels on sale: Free, Premium, Pro and Enterprise (custom, by agreement).
 *   freemium  — free, default for all businesses; publishes one small website (lib/freeSite.ts)
 *   normal    — CLOSED (owner, 22 Dec 2026): Free now gives the same. Kept so paid time already
 *               bought runs to its end; the website then moves to Free
 *   premium   — ETB 700 or USD $9/month
 *   pro       — ETB 1,500 or USD $19/month
 * 12 months cost 10 (YEARLY_PAID_MONTHS). Prices set by the owner, 23 Dec 2026.
 *
 * Stripe price IDs are read from environment variables so they can differ
 * between test and live modes and billing currencies without code changes.
 *
 * Files touched: backend/lib/subscriptionPlans.ts (this file)
 * Used by: backend/middleware/tierLimit.ts, backend/routes/subscriptions.ts
 */

export type Tier = 'freemium' | 'normal' | 'premium' | 'pro';
export type BillingCurrency = 'ETB' | 'USD';

export const BILLING_CURRENCIES: BillingCurrency[] = ['ETB', 'USD'];

export type TierFeature =
  | 'bulk_import'             // premium+  — CSV/JSON product import
  | 'live_location_tracking'  // pro only  — GPS broadcast for ride/delivery
  | 'webhooks'                // premium+  — outbound webhook endpoints
  | 'api_keys'                // premium+  — programmatic data access
  | 'analytics'               // premium+  — charts, saves and products
  | 'report_download'         // pro only  — the analytics report as a file
  | 'coupons'                 // premium+  — new discount codes
  | 'spotlight_choice'        // premium+  — choosing what the feed card highlights
  | 'staff_booking'           // pro only  — adding people who can be booked
  | 'booking_deposits'        // pro only  — asking for a deposit on a booking
  | 'partner_sales'           // pro only  — inviting partners who sell for a commission
  | 'builder_premium'         // premium+  — premium showroom sections
  | 'builder_pro'             // pro only  — enterprise showroom sections
  | 'external_data_sources';  // Enterprise only, coming soon — sections fed by the owner's API

/** Minimum tiers that satisfy each feature requirement */
export const FEATURE_MIN_TIER: Record<TierFeature, Tier[]> = {
  bulk_import:              ['premium', 'pro'],
  live_location_tracking:   ['pro'],
  webhooks:                 ['premium', 'pro'],
  api_keys:                 ['premium', 'pro'],
  analytics:                ['premium', 'pro'],
  report_download:          ['pro'],
  coupons:                  ['premium', 'pro'],
  spotlight_choice:         ['premium', 'pro'],
  staff_booking:            ['pro'],
  booking_deposits:         ['pro'],
  partner_sales:            ['pro'],
  builder_premium:          ['premium', 'pro'],
  builder_pro:              ['pro'],
  // Enterprise (custom) only, owner decision 22 Dec 2026. Visitors do not see
  // the data yet, so for now nobody but an admin can add a source.
  external_data_sources:    [],
};

/** Ordered tier levels — higher index = higher tier */
export const TIER_ORDER: Tier[] = ['freemium', 'normal', 'premium', 'pro'];

export function tierMeetsRequirement(current: Tier, required: Tier[]): boolean {
  return required.includes(current);
}

/**
 * Tools that moved to a higher level on 23 Dec 2026, with who had them before.
 * A business from before then keeps them until businesses.earlier_features_until (migrate133).
 */
export const EARLIER_FEATURE_TIERS: Partial<Record<TierFeature, Tier[]>> = {
  report_download:  ['premium', 'pro'],
  coupons:          TIER_ORDER,
  spotlight_choice: TIER_ORDER,
  staff_booking:    TIER_ORDER,
  booking_deposits: TIER_ORDER,
  partner_sales:    TIER_ORDER,
};

export function featureIncluded(feature: TierFeature, tier: Tier, earlierUntil?: Date | string | null): boolean {
  if (tierMeetsRequirement(tier, FEATURE_MIN_TIER[feature])) return true;
  return !!earlierUntil && new Date(earlierUntil).getTime() > Date.now() && (EARLIER_FEATURE_TIERS[feature] ?? []).includes(tier);
}

// ── Per-tier hard limits ──────────────────────────────────────────────────────

export interface TierLimits {
  /** Published websites per business. */
  maxShowrooms: number;
  /** Products and bookable services together (lib/freeSite.ts itemCount). */
  maxItems: number;
}

/** The type of a section decides its level (builderSectionRequirements.js), not how many there are. */
export const TIER_LIMITS: Record<Tier, TierLimits> = {
  freemium: { maxShowrooms: 1, maxItems: 50 },
  normal:   { maxShowrooms: 1, maxItems: 50 },
  premium:  { maxShowrooms: 1, maxItems: 10_000 },
  pro:      { maxShowrooms: 1, maxItems: 20_000 },
};

/**
 * How many products and services a business may have. Enterprise is a Pro plan
 * with an agreement set by an admin (business_subscriptions.enterprise_until, lib/enterprise.ts).
 */
export function maxItemsFor(tier: Tier, enterprise: boolean): number {
  return tier === 'pro' && enterprise ? Infinity : (TIER_LIMITS[tier] ?? TIER_LIMITS.freemium).maxItems;
}

/** The next level with more room for products and services. */
export function nextForItems(tier: Tier): { key: 'premium' | 'pro' | 'enterprise'; advice: string } {
  if (tier === 'pro') return { key: 'enterprise', advice: 'Remove some, or contact us about Enterprise' };
  return tier === 'premium' ? { key: 'pro', advice: 'Remove some, or choose Pro' } : { key: 'premium', advice: 'Remove some, or choose Premium' };
}

/** What Free includes, for the plan page. */
export const FREE_FEATURES = [
  '1 published website',
  '20 basic section types',
  'Up to 50 products and services',
  'Orders, messages, reviews and the business feed',
  'Main analytics numbers',
];

// ── Stripe plan definitions ───────────────────────────────────────────────────

export interface PlanDefinition {
  tier: Tier;
  stripePriceIds: Record<BillingCurrency, string>;
  interval: 'month' | 'year';
  label: string;
  prices: Record<BillingCurrency, number>;
  /** What the price buys today. Only features that are built and working. */
  features: string[];
  /**
   * Planned features that are NOT included yet. Shown separately under
   * "Coming soon, not included yet" so they are never sold as part of the
   * price (DECISIONS 2026-12-09 App batch, decision 6; NB-003, NB-034, NB-112).
   */
  comingSoon?: string[];
  /** Not sold any more. Businesses on it keep it until their paid time ends. */
  closed?: boolean;
}

/**
 * External API data: an owner can connect and test a source in Studio, but
 * published sites and feed cards do not show the data yet, so it is not sold
 * (DECISIONS 2026-12-22). It belongs to Enterprise, not to Premium or Pro.
 */
const EXTERNAL_DATA_COMING_SOON = 'External API data sources';

/**
 * Planned paid features that are not built. Kept out of every `features`
 * list. Webhooks and API keys have tables and owner endpoints, but nothing
 * sends a webhook or accepts a key; the endpoints that create them are off
 * behind the `business_integrations` flag. No custom-domain mapping or
 * white-label (hide "Powered by Nodbusiness") code exists.
 */
export const COMING_SOON_FEATURES = [
  'Webhook outbound events',
  'Business API keys',
  'Custom domain support',
  'White-label option',
] as const;

/** A year is paid at the price of 10 months. */
export const YEARLY_PAID_MONTHS = 10;

/** Monthly ETB prices until 23 Dec 2026, kept for 12 months by sellers who paid them (lib/firstSellerPrice.ts). */
export const FIRST_SELLER_ETB = { normal: 100, premium: 500, pro: 1_000 } as const;
/** End of 23 Dec 2027 in Addis Ababa. */
export const FIRST_SELLER_UNTIL = new Date('2027-12-23T21:00:00Z');

/** What `months` cost at a monthly price. */
export function priceForMonths(monthly: number, months: number): number {
  return monthly * (months === 12 ? YEARLY_PAID_MONTHS : months);
}

export interface StripePriceForPlan {
  active: boolean;
  currency: string;
  unit_amount: number | null;
  recurring?: {
    interval: string;
    interval_count?: number | null;
  } | null;
}

export function isBillingCurrency(value: unknown): value is BillingCurrency {
  return value === 'ETB' || value === 'USD';
}

export function isPlanKey(value: unknown): value is PlanKey {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PLANS, value);
}

export function matchesPlanStripePrice(
  plan: PlanDefinition,
  currency: BillingCurrency,
  stripePrice: StripePriceForPlan,
): boolean {
  return stripePrice.active
    && stripePrice.currency === currency.toLowerCase()
    && stripePrice.unit_amount === plan.prices[currency] * 100
    && stripePrice.recurring?.interval === 'month'
    && stripePrice.recurring.interval_count === 1;
}

/**
 * Public plan listing. `inlineUsd`: Stripe is ready, so USD checkout can use
 * the published price directly (stripeInlinePrice) when no price ID is set.
 */
/** Checkout line item from the published price: monthly when no Stripe price ID is configured, and always for a year. */
export function stripeInlinePrice(plan: PlanDefinition, currency: BillingCurrency, interval: 'month' | 'year' = 'month') {
  return {
    currency: currency.toLowerCase(),
    unit_amount: priceForMonths(plan.prices[currency], interval === 'year' ? 12 : 1) * 100,
    recurring: { interval, interval_count: 1 },
    product_data: { name: `NodBusiness ${plan.label} plan` },
  };
}

export function getPublicPlan(plan: PlanDefinition, opts: { inlineUsd?: boolean } = {}) {
  return {
    tier: plan.tier,
    interval: plan.interval,
    label: plan.label,
    prices: plan.prices,
    yearlyPrices: { ETB: priceForMonths(plan.prices.ETB, 12), USD: priceForMonths(plan.prices.USD, 12) },
    currencyAvailability: {
      ETB: Boolean(plan.stripePriceIds.ETB),
      USD: Boolean(plan.stripePriceIds.USD) || Boolean(opts.inlineUsd),
    },
    features: plan.features,
    comingSoon: plan.comingSoon ?? [],
    closed: plan.closed ?? false,
    limits: TIER_LIMITS[plan.tier],
  };
}

export const PLANS = {
  normal_monthly: {
    tier: 'normal' as Tier,
    stripePriceIds: {
      ETB: process.env.STRIPE_PRICE_NORMAL_MONTHLY_ETB ?? '',
      USD: process.env.STRIPE_PRICE_NORMAL_MONTHLY_USD ?? '',
    },
    interval: 'month' as const,
    label: 'Normal',
    closed: true,
    prices: { ETB: 100, USD: 1 },
    features: [
      '1 published website',
      '20 basic section types',
      'Up to 50 products and services',
    ],
  },
  premium_monthly: {
    tier: 'premium' as Tier,
    stripePriceIds: {
      ETB: process.env.STRIPE_PRICE_PREMIUM_MONTHLY_ETB ?? '',
      USD: process.env.STRIPE_PRICE_PREMIUM_MONTHLY_USD ?? '',
    },
    interval: 'month' as const,
    label: 'Premium',
    prices: { ETB: 700, USD: 9 },
    features: [
      'Everything in Free',
      '25 more section types: booking, gift cards, product catalogue, offers, map, video and more',
      'Up to 10,000 products and services',
      'Online appointment booking',
      'Bulk product import and discount coupons',
      'Analytics with charts and saves',
      'Choose what your feed card highlights',
    ],
  },
  pro_monthly: {
    tier: 'pro' as Tier,
    stripePriceIds: {
      ETB: process.env.STRIPE_PRICE_PRO_MONTHLY_ETB ?? '',
      USD: process.env.STRIPE_PRICE_PRO_MONTHLY_USD ?? '',
    },
    interval: 'month' as const,
    label: 'Pro',
    prices: { ETB: 1_500, USD: 19 },
    features: [
      'Everything in Premium',
      'Online booking for rooms, tours, rentals and classes',
      'Parcel tracking and live location sections',
      'Up to 20,000 products and services',
      'Booking by staff member and booking deposits',
      'Partner sales with commission',
      'Downloadable analytics report',
    ],
    comingSoon: [...COMING_SOON_FEATURES],
  },
} as const satisfies Record<string, PlanDefinition>;

export const ENTERPRISE_PLAN = {
  tier: 'pro' as Tier,
  label: 'Enterprise',
  prices: { ETB: null, USD: null },
  pricingCurrencies: BILLING_CURRENCIES,
  contactRequired: true,
  features: ['Everything in Pro', 'No limit on products and services', 'Custom pricing in ETB or USD', 'Custom plan and service terms'],
  comingSoon: [EXTERNAL_DATA_COMING_SOON],
};

export type PlanKey = keyof typeof PLANS;

/** Whether a tier can be bought or renewed today. */
export function isTierSold(tier: Tier): boolean {
  const plan: PlanDefinition | undefined = Object.values(PLANS).find((p) => p.tier === tier);
  return !!plan && !plan.closed;
}

export const PLAN_CLOSED_MESSAGE = 'The Normal plan is no longer sold: the Free level now includes the same. Choose Premium or Pro for more.';
