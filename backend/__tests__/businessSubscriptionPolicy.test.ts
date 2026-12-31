import pool from '../db/pool';
import { BUILDER_SECTION_TIERS, businessTierMeetsRequirement, getBusinessSubscriptionAccess, getRequiredBusinessTier } from '../lib/businessSubscriptionPolicy';
import { COMING_SOON_FEATURES, ENTERPRISE_PLAN, FEATURE_MIN_TIER, getPublicPlan, isBillingCurrency, isPlanKey, isTierSold, matchesPlanStripePrice, PLANS } from '../lib/subscriptionPlans';
import { SECTION_TYPES } from '../../frontend-next/lib/builderSections';
import { SITE_PAGES } from '../../frontend-next/lib/sitePages';
import { MAX_OF_ONE_SECTION, REPEATABLE_SECTIONS } from '../../frontend-next/lib/sectionCopies';
import { getSectionPlanRequirement } from '../../frontend-next/lib/sectionPlanRequirement';

jest.mock('../db/pool', () => ({ __esModule: true, default: { query: jest.fn() } }));

const query = pool.query as jest.Mock;

describe('business subscription access policy', () => {
  beforeEach(() => query.mockReset());

  const accessAt = async (periodEnd: Date | null) => {
    query.mockResolvedValue({ rows: [{
      owner_id: 'owner-1', tier: periodEnd ? 'normal' : null,
      status: periodEnd && periodEnd > new Date() ? 'active' : 'cancelled',
      current_period_end: periodEnd,
    }] });
    return getBusinessSubscriptionAccess('business-1');
  };

  it('allows a paid subscription until its period ends', async () => {
    const result = await accessAt(new Date(Date.now() + 60_000));
    expect(result).toMatchObject({ paid: true, hiddenFromPublic: false });
  });

  it('hides a site immediately when it has no paid period', async () => {
    const result = await accessAt(null);
    expect(result).toMatchObject({ paid: false, hiddenFromPublic: true });
  });

  it('keeps a site visible during the 24-hour grace window', async () => {
    const result = await accessAt(new Date(Date.now() - 23 * 60 * 60 * 1000));
    expect(result).toMatchObject({ paid: false, hiddenFromPublic: false });
  });

  it('hides after 24 hours and never locks the owner out before deletion (decision §6)', async () => {
    const after24h = await accessAt(new Date(Date.now() - 24 * 60 * 60 * 1000));
    expect(after24h).toMatchObject({ paid: false, hiddenFromPublic: true });

    const after9d = await accessAt(new Date(Date.now() - 9 * 24 * 60 * 60 * 1000));
    expect(after9d).toMatchObject({ paid: false, hiddenFromPublic: true });
    expect(after9d).not.toHaveProperty('blockedForOwner');
  });
});

describe('monthly business plans', () => {
  it('matches the agreed Normal, Premium, and Pro prices in both currencies', () => {
    expect(PLANS.normal_monthly.prices).toEqual({ ETB: 100, USD: 1 });
    expect(PLANS.premium_monthly.prices).toEqual({ ETB: 700, USD: 9 });
    expect(PLANS.pro_monthly.prices).toEqual({ ETB: 1500, USD: 19 });
    expect(Object.values(PLANS).every(plan => plan.interval === 'month')).toBe(true);
  });

  it('accepts only supported billing currencies and owned plan keys', () => {
    expect(isBillingCurrency('ETB')).toBe(true);
    expect(isBillingCurrency('USD')).toBe(true);
    expect(isBillingCurrency('EUR')).toBe(false);
    expect(isBillingCurrency(null)).toBe(false);
    expect(isPlanKey('normal_monthly')).toBe(true);
    expect(isPlanKey('toString')).toBe(false);
  });

  it('accepts Stripe prices only when active amount, currency, and monthly interval match', () => {
    const plan = PLANS.normal_monthly;
    const validEtbPrice = {
      active: true,
      currency: 'etb',
      unit_amount: 10_000,
      recurring: { interval: 'month', interval_count: 1 },
    };
    const validUsdPrice = {
      ...validEtbPrice,
      currency: 'usd',
      unit_amount: 100,
    };

    expect(matchesPlanStripePrice(plan, 'ETB', validEtbPrice)).toBe(true);
    expect(matchesPlanStripePrice(plan, 'USD', validUsdPrice)).toBe(true);
    expect(matchesPlanStripePrice(plan, 'USD', validEtbPrice)).toBe(false);
    expect(matchesPlanStripePrice(plan, 'ETB', { ...validEtbPrice, unit_amount: 1 })).toBe(false);
    expect(matchesPlanStripePrice(plan, 'ETB', { ...validEtbPrice, active: false })).toBe(false);
    expect(matchesPlanStripePrice(plan, 'ETB', {
      ...validEtbPrice,
      recurring: { interval: 'year', interval_count: 1 },
    })).toBe(false);
  });

  it('publishes pricing availability without exposing private Stripe price IDs', () => {
    const plan = getPublicPlan(PLANS.normal_monthly);
    expect(plan.prices).toEqual({ ETB: 100, USD: 1 });
    expect(plan.currencyAvailability).toEqual({
      ETB: Boolean(PLANS.normal_monthly.stripePriceIds.ETB),
      USD: Boolean(PLANS.normal_monthly.stripePriceIds.USD),
    });
    expect(plan).not.toHaveProperty('stripePriceIds');
  });
});

describe('builder section subscription requirements', () => {
  const needs = (...types: string[]) => getRequiredBusinessTier(types.map(type => ({ type })));

  it('publishes any number of basic sections on Free', () => {
    expect(needs('hero', 'about', 'items', 'contact', 'social')).toBe('normal');
    expect(needs(...BUILDER_SECTION_TIERS.freemium)).toBe('normal');
  });

  it('the highest section type decides the level', () => {
    expect(needs('hero', 'portfolio')).toBe('premium');
    expect(needs('hero', 'offer')).toBe('premium');
    expect(needs(...BUILDER_SECTION_TIERS.freemium, ...BUILDER_SECTION_TIERS.premium)).toBe('premium');
    for (const type of BUILDER_SECTION_TIERS.pro) expect(needs('hero', type)).toBe('pro');
  });

  it('a website keeps the earlier level of a type it already had, and only that type', () => {
    const page = [{ type: 'hero' }, { type: 'offer' }];
    expect(getRequiredBusinessTier(page, ['offer'])).toBe('normal');
    expect(getRequiredBusinessTier([...page, { type: 'catering' }], ['offer'])).toBe('premium');
    expect(getRequiredBusinessTier([{ type: 'rooms' }], ['rooms'])).toBe('premium');
    // A type that did not move cannot be "kept".
    expect(getRequiredBusinessTier([{ type: 'live_location_tracking' }], ['live_location_tracking'])).toBe('pro');
  });

  it('Studio names the same level as the server for every type, also when it is kept', () => {
    const name = { normal: 'freemium', premium: 'premium', pro: 'pro' } as Record<string, string>;
    for (const { key } of SECTION_TYPES) for (const kept of [[], [key]]) {
      expect([key, getSectionPlanRequirement([key], kept).tier]).toEqual([key, name[getRequiredBusinessTier([{ type: key }], kept)!]]);
    }
  });

  it('a photo behind a section needs Premium, a colour does not; Studio agrees', () => {
    const site = (bg: Record<string, string>) => [{ type: 'hero' }, { type: 'about', ...bg }];
    const photo = { bg: 'photo', bgPhoto: 'https://cdn.test/a.jpg' };
    expect(getRequiredBusinessTier(site(photo))).toBe('premium');
    expect(getRequiredBusinessTier([...site(photo), { type: 'rooms' }])).toBe('pro');
    for (const bg of [{ bg: 'sand' }, { bg: 'photo' }, { bg: 'sand', bgPhoto: photo.bgPhoto }]) expect(getRequiredBusinessTier(site(bg as never))).toBe('normal');
    expect(getSectionPlanRequirement(['hero', 'about'], null, { 'about.bg': 'photo', 'about.bgPhoto': photo.bgPhoto }).tier).toBe('premium');
  });

  it('the slides layout needs Premium; grid and list do not', () => {
    const site = (look: string) => [{ type: 'hero' }, { type: 'items', look }];
    expect(['slides', 'grid', 'list'].map((look) => getRequiredBusinessTier(site(look)))).toEqual(['premium', 'normal', 'normal']);
    expect(getSectionPlanRequirement(['hero', 'items'], null, { 'items.look': 'slides' }).tier).toBe('premium');
  });

  it('using a section more than once needs Premium, up to five times, and only for types that can repeat', () => {
    const uses = (type: string, n: number) => [{ type: 'hero' }, ...Array.from({ length: n }, () => ({ type }))];
    expect([1, 2, 5, 6].map((n) => getRequiredBusinessTier(uses('gallery', n)))).toEqual(['normal', 'premium', 'premium', null]);
    expect(getRequiredBusinessTier([...uses('gallery', 2), { type: 'rooms' }])).toBe('pro');
    for (const type of ['hero', 'contact', 'loyalty_card', 'waiting_list', 'rooms', 'menu']) expect([type, getRequiredBusinessTier([{ type }, { type }])]).toEqual([type, null]);
    // The server and Studio have the same list.
    const { REPEATABLE_SECTIONS: server, MAX_OF_ONE_SECTION: max } = require('../lib/builderSectionRequirements');
    expect([...server].sort()).toEqual([...REPEATABLE_SECTIONS].sort());
    expect(max).toBe(MAX_OF_ONE_SECTION);
    expect(getSectionPlanRequirement(['hero', 'gallery', 'gallery~2']).tier).toBe('premium');
  });

  it('several pages need Pro; below Pro everything is on one page again and nothing is lost', () => {
    const { SITE_PAGES: server, sectionsForTier } = require('../lib/builderSectionRequirements');
    expect(server).toEqual([...SITE_PAGES]);
    const page = [{ type: 'hero', page: 'about' }, { type: 'menu', page: 'menu', look: 'x' }, { type: 'faq', page: 'nowhere' }];
    expect(getRequiredBusinessTier(page)).toBe('pro');
    expect(getRequiredBusinessTier([page[0], page[2]])).toBe('normal');
    expect(sectionsForTier(page, 'pro')).toBe(page);
    for (const tier of ['premium', 'freemium']) expect(sectionsForTier(page, tier)).toEqual([page[0], { type: 'menu', look: 'x' }, page[2]]);
    expect(page[1].page).toBe('menu');
  });

  it('accepts the builder JSON payload and rejects malformed section data', () => {
    expect(getRequiredBusinessTier('[{"type":"booking"}]')).toBe('premium');
    expect(getRequiredBusinessTier('{not-json')).toBeNull();
    expect(getRequiredBusinessTier(null)).toBeNull();
    expect(getRequiredBusinessTier([])).toBeNull();
    expect(getRequiredBusinessTier([{ type: 'not-a-real-section' }])).toBeNull();
    expect(getRequiredBusinessTier([{ title: 'Missing a section type' }])).toBeNull();
    expect(getRequiredBusinessTier([{ type: 'hero' }, { type: 'hero' }])).toBeNull();
  });

  it('keeps server entitlements aligned with every registered builder section', () => {
    for (const tier of ['freemium', 'premium', 'pro'] as const) {
      expect(SECTION_TYPES.filter(section => section.tier === tier).map(section => section.key).sort())
        .toEqual([...BUILDER_SECTION_TIERS[tier]].sort());
    }
  });

  it('compares tiers cumulatively so higher plans satisfy lower requirements', () => {
    expect(businessTierMeetsRequirement('pro', 'premium')).toBe(true);
    expect(businessTierMeetsRequirement('normal', 'pro')).toBe(false);
    expect(businessTierMeetsRequirement('freemium', 'normal')).toBe(false);
  });
});

// DECISIONS 2026-12-09 App batch, decision 6 (NB-003, NB-034, NB-112).
describe('plan feature lists sell only what is built', () => {
  const notBuilt = ['webhook', 'api key', 'custom domain', 'white-label', 'external api'];

  it.each(Object.entries(PLANS))('%s lists no unbuilt feature as included', (_key, plan) => {
    const features = plan.features.map(f => f.toLowerCase());
    for (const term of notBuilt) expect(features.some(f => f.includes(term))).toBe(false);
  });

  it('shows the unbuilt features on Pro as coming soon, in a separate list', () => {
    expect(getPublicPlan(PLANS.pro_monthly).comingSoon).toEqual([...COMING_SOON_FEATURES]);
    expect(getPublicPlan(PLANS.normal_monthly).comingSoon).toEqual([]);
  });

  // DECISIONS 2026-12-22: visitors do not see external data yet.
  it('shows external API data as coming soon on Enterprise only, and lets no plan add it', () => {
    expect(ENTERPRISE_PLAN.comingSoon).toEqual(['External API data sources']);
    for (const plan of Object.values(PLANS)) {
      expect([...plan.features, ...(getPublicPlan(plan).comingSoon ?? [])].join()).not.toMatch(/external api/i);
    }
    expect(FEATURE_MIN_TIER.external_data_sources).toEqual([]);
  });

  it('Pro includes everything in Premium, not "Everything in Pro"', () => {
    expect(PLANS.pro_monthly.features).toContain('Everything in Premium');
    expect(PLANS.pro_monthly.features).not.toContain('Everything in Pro');
  });
});

// Owner, 22 Dec 2026: "Remove the Normal plan"; Free now gives the same.
it('sells Premium and Pro, and no longer sells Normal', () => {
  expect(isTierSold('normal')).toBe(false);
  expect(isTierSold('premium')).toBe(true);
  expect(isTierSold('pro')).toBe(true);
  expect(getPublicPlan(PLANS.normal_monthly).closed).toBe(true);
  expect(getPublicPlan(PLANS.premium_monthly).closed).toBe(false);
});
