'use client';
/**
 * BusinessSubscription.tsx — Subscription management page for business owners
 *
 * Shows: current plan, usage bars (products, storage), plan comparison,
 * upgrade CTA, cancel flow, billing period info.
 *
 * Route: /business/subscription
 * Files touched:
 *   frontend-next/views/BusinessSubscription.tsx    (this file)
 *   frontend-next/app/(app)/business/subscription/page.tsx
 *   backend/routes/subscriptions.ts                 (API)
 */
import React, { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, Clock, Loader2, Package, AlertTriangle, X } from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import client from '@/lib/api/client';
import { toast } from 'sonner';
import { Trans, useTranslation } from 'react-i18next';
import { tx } from '@/lib/tx';
import ErrorBoundary from '@/components/ErrorBoundary';
import { useAuth } from '@/lib/AuthContext';
import { useLocalizedSections } from '@/lib/useLocalizedSections';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import ChapaCheckoutPanel from '@/components/business/ChapaCheckoutPanel';
import BillingHistory from '@/components/business/BillingHistory';
import DeletedBusinessReceipts from '@/components/business/DeletedBusinessReceipts';
import TestModeHelper from '@/components/business/TestModeHelper';
import { formatDate, type PaidTier } from '@/lib/etbBilling';
import { mailto } from '@/lib/legalIdentity';

interface Subscription {
  tier: 'freemium' | 'normal' | 'premium' | 'pro';
  status: string;
  currency: BillingCurrency | null;
  /** 'chapa' for prepaid ETB plans, which have nothing to cancel. */
  billing_provider?: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  /** Set while the business is live on the Free level (one website). */
  free_site_since?: string | null;
  /** The earlier monthly ETB prices, while a business that already paid them keeps them. */
  first_seller_prices?: { premium: number; pro: number; until: string } | null;
  /** Products and bookable services together. */
  item_count?: number;
  /** Set while an Enterprise agreement runs: Pro without the limit on products and services. */
  enterprise_until?: string | null;
  businessId: string | null;
}

type BillingCurrency = 'ETB' | 'USD';

interface Plan {
  tier: Subscription['tier'];
  label: string;
  prices: Record<BillingCurrency, number>;
  /** What 12 months cost (the price of 10). */
  yearlyPrices?: Record<BillingCurrency, number>;
  currencyAvailability: Record<BillingCurrency, boolean>;
  /** Which checkout serves each currency: ETB is prepaid through Chapa when it is set up. */
  providers?: Record<BillingCurrency, 'chapa' | 'stripe' | null>;
  /** Test keys per currency: the page then lists the providers' test details. */
  testMode?: Record<BillingCurrency, boolean>;
  features: string[];
  /** Planned features not included in the price yet (shown apart from `features`). */
  comingSoon?: string[];
  /** Not sold any more; shown only to a business whose paid time is still running. */
  closed?: boolean;
}

interface Plans {
  freemium: Plan;
  normal_monthly: Plan;
  premium_monthly: Plan;
  pro_monthly: Plan;
  enterprise: {
    label: string;
    prices: Record<BillingCurrency, null>;
    pricingCurrencies: BillingCurrency[];
    features: string[];
    comingSoon?: string[];
    contactRequired: true;
  };
}

/** Products and services per level (backend TIER_LIMITS.maxItems). */
const MAX_ITEMS: Record<string, number> = { freemium: 50, normal: 50, premium: 10_000, pro: 20_000 };

const PAID_PLAN_KEYS = ['normal_monthly', 'premium_monthly', 'pro_monthly'] as const;
const REQUIRED_PLAN_KEYS = {
  premium: 'premium_monthly',
  pro: 'pro_monthly',
} as const;

function formatMonthlyPrice(amount: number, currency: BillingCurrency) {
  return currency === 'USD'
    ? `USD $${amount.toLocaleString('en-US')}`
    : `${amount.toLocaleString()} ETB`;
}

/** The names of the website sections a level adds, from the same list Studio uses. */
function PlanSections({ tier }: { tier: 'freemium' | 'premium' | 'pro' }) {
  const { t } = useTranslation();
  const { sections } = useLocalizedSections();
  const names = sections.filter((s) => s.tier === tier).map((s) => s.label);
  return (
    <details className="mt-3 text-sm" data-testid={`plan-sections-${tier}`}>
      <summary className="cursor-pointer font-medium text-primary">{t(`billing.sectionList.${tier}`, { count: names.length })}</summary>
      <p className="mt-1.5 leading-relaxed text-muted-foreground">{names.join(' · ')}</p>
    </details>
  );
}

function UsageBar({ label, used, max, icon: Icon }: { label: string; used: number; max: number; icon: React.ComponentType<{ className?: string }> }) {
  const { t } = useTranslation();
  const pct = max === Infinity ? 0 : Math.min(100, (used / max) * 100);
  const isHigh = pct >= 80;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-1.5">
          <Icon className="w-4 h-4 text-muted-foreground" />
          <span className="font-medium">{label}</span>
        </div>
        <span className="text-muted-foreground text-xs">
          {max === Infinity ? t('billing.usageUnlimited', { used: used.toLocaleString() }) : `${used.toLocaleString()} / ${max.toLocaleString()}`}
        </span>
      </div>
      {max !== Infinity && (
        <div className="h-2 rounded-full bg-secondary overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${isHigh ? 'bg-destructive' : pct >= 60 ? 'bg-primary' : 'bg-success'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
      {isHigh && max !== Infinity && (
        <p className="text-xs text-destructive flex items-center gap-1">
          <AlertTriangle className="w-3 h-3" /> {t('billing.usageHigh', { pct: Math.round(pct) })}
        </p>
      )}
    </div>
  );
}

function BusinessSubscription() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [sub, setSub]       = useState<Subscription | null>(null);
  const [plans, setPlans]   = useState<Plans | null>(null);
  const [businesses, setBusinesses] = useState<Array<{ id: string; business_name: string }>>([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState(searchParams.get('businessId') ?? '');
  const [selectedCurrency, setSelectedCurrency] = useState<BillingCurrency>('ETB');
  // Card (USD) plans renew by the month or by the year; ETB months are chosen in the checkout panel.
  const [usdInterval, setUsdInterval] = useState<'month' | 'year'>('month');
  const [loading, setLoading] = useState(true);
  const [upgrading, setUpgrading] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  // The plan whose prepaid ETB checkout panel is open.
  const [chapaPlan, setChapaPlan] = useState<PaidTier | null>(null);
  // 'normal' in an old link is ignored: those websites now publish on Free.
  const requestedTier = searchParams.get('requiredTier');
  const requiredTier = requestedTier === 'premium' || requestedTier === 'pro' ? requestedTier : null;
  const requiredTierLabel = t(`billing.tier.${requiredTier ?? 'premium'}`);
  // Why Free was not enough, when it was not the sections (backend lib/freeSite.ts).
  const reason = searchParams.get('reason');
  const draftId = searchParams.get('draftId');
  // What needs the plan when it is not a section type: several pages, or a style (server: publishRefusal).
  const cause = searchParams.get('cause');
  const causeText = cause === 'pages' ? t('billing.cause.pages') : cause === 'style' ? t('billing.cause.style') : null;
  const freeReason = reason === 'products' || reason === 'account' || reason === 'card_subscription' ? reason : null;
  const requiredPlan = requiredTier ? plans?.[REQUIRED_PLAN_KEYS[requiredTier]] : undefined;

  useEffect(() => {
    // Show success/cancel banners from Stripe redirect
    const upgraded = searchParams.get('upgraded');
    const cancelled = searchParams.get('cancelled');
    if (upgraded) toast.success(tx('billing.activated', 'Subscription activated! Your new features are unlocked.'));
    if (cancelled) toast.info(tx('billing.upgradeCancelled', 'Upgrade cancelled — no charge was made.'));

    if (!user?.id) return;
    setLoading(true);
    Promise.all([
      client.get('/api/businesses', { params: { owner_id: user.id, limit: 100 } }).then(r => (r.data as Array<{ id: string; business_name: string }>)),
      client.get('/api/subscriptions/plans').then(r => r.data as Plans),
    ]).then(([owned, p]) => {
      setBusinesses(owned);
      setPlans(p);
      const requested = searchParams.get('businessId');
      setSelectedBusinessId(current => requested && owned.some(b => b.id === requested)
        ? requested
        : current && owned.some(b => b.id === current)
          ? current
          : owned.length === 1 ? owned[0].id : '');
    }).catch(() => toast.error(tx('billing.loadFailed', 'Failed to load subscription data')))
      .finally(() => setLoading(false));
  }, [user?.id, searchParams]);

  useEffect(() => {
    if (!selectedBusinessId) { setSub(null); return; }
    setLoading(true);
    client.get('/api/subscriptions/my', { params: { business_id: selectedBusinessId } })
      .then(r => {
        const subscription = r.data as Subscription;
        setSub(subscription);
        if (subscription.currency === 'ETB' || subscription.currency === 'USD') {
          setSelectedCurrency(subscription.currency);
        }
      })
      .catch(() => toast.error(tx('billing.loadBusinessFailed', 'Failed to load this business subscription')))
      .finally(() => setLoading(false));
  }, [selectedBusinessId]);

  async function handleUpgrade(planKey: string) {
    if (!selectedBusinessId) {
      toast.error(t('billing.chooseBusinessFirst'));
      return;
    }
    const plan = plans?.[planKey as keyof Plans] as Plan | undefined;
    if (selectedCurrency === 'ETB' && plan?.providers?.ETB === 'chapa' && plan.tier !== 'freemium') {
      setChapaPlan(plan.tier);
      return;
    }
    setUpgrading(planKey);
    try {
      const businessId = selectedBusinessId;
      const { data } = await client.post('/api/subscriptions/create', {
        plan: planKey,
        currency: selectedCurrency,
        ...(selectedCurrency === 'USD' ? { interval: usdInterval } : {}),
        ...(businessId ? { business_id: businessId } : {}),
        ...(draftId ? { draft_id: draftId } : {}),
      });
      window.location.href = data.checkout_url;
    } catch (err: unknown) {
      toast.error(apiErrorMessage(err, t('billing.startFailed')));
      setUpgrading(null);
    }
  }

  async function handleCancel() {
    setCancelling(true);
    try {
      await client.post('/api/subscriptions/cancel', { business_id: selectedBusinessId });
      toast.success(t('billing.willCancel'));
      setSub(prev => prev ? { ...prev, cancel_at_period_end: true } : prev);
      setShowCancelConfirm(false);
    } catch {
      toast.error(t('billing.cancelFailed'));
    }
    setCancelling(false);
  }

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-7 h-7 animate-spin text-primary" />
    </div>
  );

  const tier = sub?.tier ?? 'freemium';
  const enterprise = Boolean(sub?.enterprise_until);
  /** The monthly price this business pays, which can be its earlier ETB price. */
  const keptPrice = (planTier: Subscription['tier']) =>
    selectedCurrency === 'ETB' && (planTier === 'premium' || planTier === 'pro') ? sub?.first_seller_prices?.[planTier] : undefined;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div data-page-guide="sub-header">
        <h1 className="font-display text-2xl font-bold">{t('billing.title')}</h1>
        <p className="text-sm text-muted-foreground mt-1">{t('billing.subtitle')}</p>
      </div>

      {requiredTier && (
        <div role="status" className="rounded-xl border border-primary/50 bg-primary/10 p-4 text-sm">
          <p className="font-semibold">{freeReason ? t(requiredTier === 'pro' && freeReason === 'products' ? 'billing.premiumItems' : `billing.freeReason.${freeReason}`) : t(reason === 'feature' ? 'billing.toolTitle' : 'billing.requiredTitle', { plan: requiredTierLabel })}</p>
          <p className="mt-1 text-muted-foreground">
            {requiredPlan ? `${t('billing.perMonth', { price: formatMonthlyPrice(keptPrice(requiredPlan.tier) ?? requiredPlan.prices[selectedCurrency], selectedCurrency) })} ` : ''}
            {reason === 'feature' ? '' : t('billing.requiredText')}
          </p>
          {reason === 'sections' && draftId && sub?.tier !== 'pro' && (causeText || sub?.tier !== 'premium') && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <p className="min-w-0 flex-1 basis-60">{causeText ?? t('billing.publishFree')}</p>
              <Button size="sm" variant="outline" onClick={() => router.push(`/showroom/create?edit=${encodeURIComponent(draftId)}`)}>{t('billing.makeSmaller')}</Button>
            </div>
          )}
        </div>
      )}

      {requestedTier === 'enterprise' && !enterprise && (
        <div role="status" className="rounded-xl border border-primary/50 bg-primary/10 p-4 text-sm font-semibold">{t('billing.proItems')}</div>
      )}

      {businesses.length > 1 && (
        <div data-page-guide="sub-business" className="space-y-2">
          <label htmlFor="subscription-business" className="text-sm font-medium">{t('billing.businessWebsite')}</label>
          <select id="subscription-business" value={selectedBusinessId}
            onChange={event => setSelectedBusinessId(event.target.value)}
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm">
            <option value="">{t('productForm.chooseBusiness')}</option>
            {businesses.map(business => <option key={business.id} value={business.id}>{business.business_name}</option>)}
          </select>
        </div>
      )}
      {businesses.length > 1 && !selectedBusinessId && (
        <p className="text-sm text-muted-foreground" role="status">{t('billing.selectBusiness')}</p>
      )}

      {!businesses.length && !loading && (
        <div className="rounded-xl border border-border p-4 text-sm">
          {t('billing.noBusiness')}
          <Button data-page-guide="needs-business" className="ml-3" size="sm" onClick={() => router.push('/business/create')}>{t('billing.createBusiness')}</Button>
        </div>
      )}

      {searchParams.get('upgraded') === '1' && searchParams.get('draftId') && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-success/30 bg-success/5 p-4">
          <p className="text-sm">{t('billing.confirmedDraft')}</p>
          <Button onClick={() => router.push(`/showroom/create?edit=${encodeURIComponent(searchParams.get('draftId')!)}`)}>{t('billing.continueToWebsite')}</Button>
        </div>
      )}

      {/* Current plan card */}
      <div className="bg-card border border-border/50 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div data-page-guide="sub-current">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t('billing.currentPlan')}</p>
            <p className="text-xl font-bold mt-0.5 capitalize">
              {tier === 'freemium' ? (sub?.free_site_since ? t('billing.tier.freemium') : t('billing.noPlan')) : enterprise ? t('billing.enterprise') : t(`billing.tier.${tier}`)}
            </p>
            {tier !== 'freemium' && sub?.current_period_end && (
              <p className="text-sm text-muted-foreground mt-1">
                <Trans i18nKey={sub.status === 'trialing' ? 'billing.freeUntil' : sub.billing_provider === 'chapa' ? 'billing.paidUntil' : 'billing.renewsOrEnds'} values={{ date: formatDate(sub.current_period_end) }} components={{ b: <span className="font-medium text-foreground" /> }} />
              </p>
            )}
            {tier !== 'freemium' && sub?.billing_provider !== 'chapa' && sub?.status !== 'trialing' && (
              <p className="text-sm text-muted-foreground mt-1">{t('billing.currencyIs', { currency: sub?.currency ?? 'ETB' })}</p>
            )}
          </div>
          {sub?.cancel_at_period_end && (
            <Badge variant="outline" className="text-primary border-primary/30">
              {sub.current_period_end ? t('billing.cancelsOn', { date: new Date(sub.current_period_end).toLocaleDateString() }) : t('billing.cancelsSoon')}
            </Badge>
          )}
          {sub?.status === 'past_due' && (
            <Badge variant="destructive">{t('billing.paymentFailed')}</Badge>
          )}
        </div>

        {/* Usage bars */}
        <div data-page-guide="sub-usage" className="space-y-4 pt-1">
          <UsageBar
            label={t('billing.items')}
            used={sub?.item_count ?? 0}
            max={enterprise ? Infinity : MAX_ITEMS[tier] ?? MAX_ITEMS.freemium}
            icon={Package}
          />
        </div>

        {/* Prepaid ETB plans and free periods never charge again, so there is nothing to cancel. */}
        {tier !== 'freemium' && !sub?.cancel_at_period_end && sub?.billing_provider !== 'chapa' && sub?.status !== 'trialing' && (
          <button data-page-guide="sub-cancel"
            onClick={() => setShowCancelConfirm(true)}
            className="text-xs text-muted-foreground hover:text-destructive transition-colors"
          >
            {t('billing.cancel')}
          </button>
        )}
      </div>

      {/* Cancel confirm */}
      {showCancelConfirm && (
        <div className="bg-card border border-destructive/30 rounded-2xl p-5 space-y-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm">{t('billing.cancelConfirmTitle')}</p>
              <p className="text-sm text-muted-foreground mt-0.5">
                {t('billing.cancelConfirmText')}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="destructive" size="sm" onClick={handleCancel} disabled={cancelling}>
              {cancelling ? <Loader2 className="w-4 h-4 animate-spin" /> : t('billing.yesCancel')}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setShowCancelConfirm(false)}>
              <X className="w-4 h-4 mr-1" /> {t('billing.keepPlan')}
            </Button>
          </div>
        </div>
      )}

      {/* Plan comparison */}
      <div className="space-y-3">
        <h2 data-page-guide="sub-plans" className="text-sm font-semibold">{t('billing.choosePlanHeading')}</h2>
        {PAID_PLAN_KEYS.some(k => plans?.[k]?.testMode?.ETB || plans?.[k]?.testMode?.USD) && (
          <p role="note" className="rounded-xl border border-primary/30 bg-primary-subtle px-3 py-2 text-sm text-primary-subtle-foreground">
            <strong>{t('billing.testModeLead')}</strong> {t('billing.testModeText')}
          </p>
        )}
        <div data-page-guide="sub-currency" className="max-w-xs space-y-2">
          <label htmlFor="subscription-currency" className="text-sm font-medium">{t('billing.currency')}</label>
          <select id="subscription-currency" name="billing_currency" value={selectedCurrency}
            onChange={event => {
              if (event.target.value === 'ETB' || event.target.value === 'USD') {
                setSelectedCurrency(event.target.value);
              }
            }}
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm">
            <option value="ETB">{t('billing.etb')}</option>
            <option value="USD">{t('billing.usd')}</option>
          </select>
        </div>
        {selectedCurrency === 'USD' && (
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">{t('billing.payEvery')}</legend>
            <div className="flex flex-wrap gap-2">
              {(['month', 'year'] as const).map(interval => (
                <label key={interval} className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm focus-within:ring-2 focus-within:ring-ring ${usdInterval === interval ? 'border-primary bg-primary/10 font-semibold' : 'border-border hover:bg-secondary'}`}>
                  <input type="radio" name="usd-interval" value={interval} checked={usdInterval === interval} onChange={() => setUsdInterval(interval)} className="sr-only" />
                  {t(`billing.every.${interval}`)}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {selectedCurrency === 'USD' && PAID_PLAN_KEYS.some(k => plans?.[k]?.testMode?.USD && plans?.[k]?.currencyAvailability.USD) && (
          <TestModeHelper provider="stripe" />
        )}
        {plans?.freemium && (
          <div className="bg-card border border-border/50 rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <p className="font-semibold">{plans.freemium.label}</p>
                <p className="text-2xl font-bold mt-0.5">{formatMonthlyPrice(0, selectedCurrency)}</p>
              </div>
              {tier === 'freemium' && sub?.free_site_since && <Badge>{t('billing.currentPlan')}</Badge>}
            </div>
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              {plans.freemium.features.map(feature => <li key={feature} className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />{feature}</li>)}
            </ul>
            <PlanSections tier="freemium" />
            <p className="mt-3 text-sm text-muted-foreground">{t('billing.freeHow')}</p>
          </div>
        )}
        {PAID_PLAN_KEYS.map((planKey, index) => {
          const plan = plans?.[planKey];
          if (!plan) return null;
          const selected = tier === plan.tier && !enterprise;
          if (plan.closed && !selected) return null;
          const currencyAvailable = plan.currencyAvailability[selectedCurrency];
          const kept = keptPrice(plan.tier);
          const monthly = kept ?? plan.prices[selectedCurrency];
          // A kept price has the same yearly rule as the published one.
          const yearly = plan.yearlyPrices && monthly * (plan.yearlyPrices[selectedCurrency] / plan.prices[selectedCurrency]);
          const prepaid = selectedCurrency === 'ETB' && plan.providers?.ETB === 'chapa';
          // A prepaid plan is renewed by paying for it again; a free period is turned into a paid one the same way.
          const canPay = !plan.closed && !enterprise && (!selected || (prepaid && (sub?.billing_provider === 'chapa' || sub?.status === 'trialing')));
          const accent = index === 0 ? 'border-border/50' : index === 1 ? 'border-primary/50' : 'border-brand-secondary/50';
          return (
            <div key={planKey} className={`bg-card border rounded-2xl p-5 ${selected ? `ring-1 ring-primary/20 ${accent}` : requiredTier === plan.tier ? `ring-1 ring-primary/40 ${accent}` : 'border-border/50'}`}>
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <p className="font-semibold">{plan.label}</p>
                  <p className="text-2xl font-bold mt-0.5">{formatMonthlyPrice(monthly, selectedCurrency)}<span className="text-sm font-normal text-muted-foreground">{t('billing.slashMonth')}</span></p>
                  {yearly && !plan.closed ? <p className="mt-0.5 text-sm text-muted-foreground">{t('billing.yearly', { price: formatMonthlyPrice(yearly, selectedCurrency) })}</p> : null}
                  {kept !== undefined && (
                    <p role="note" className="mt-1 text-sm font-medium">
                      {t('billing.keptPrice', { date: formatDate(sub?.first_seller_prices?.until), price: formatMonthlyPrice(plan.prices[selectedCurrency], selectedCurrency) })}
                    </p>
                  )}
                </div>
                {selected ? <Badge>{t('billing.currentPlan')}</Badge> : requiredTier === plan.tier ? <Badge variant="outline">{t('billing.requiredBadge')}</Badge> : null}
                {canPay && (
                  <Button data-page-guide="sub-checkout-btn" size="sm" onClick={() => handleUpgrade(planKey)} disabled={!!upgrading || !selectedBusinessId || !currencyAvailable}
                    className={index === 2 ? 'bg-brand-secondary hover:bg-brand-secondary/90 text-white' : 'bg-primary hover:bg-primary-hover text-white'}>
                    {upgrading === planKey ? <Loader2 className="w-4 h-4 animate-spin" /> : selected ? t('billing.renew') : t('billing.choosePlan')}
                  </Button>
                )}
              </div>
              {prepaid && chapaPlan === plan.tier && selectedBusinessId && (
                <ChapaCheckoutPanel
                  businessId={selectedBusinessId}
                  plan={plan.tier as PaidTier}
                  draftId={searchParams.get('draftId')}
                  testMode={Boolean(plan.testMode?.ETB)}
                  onClose={() => setChapaPlan(null)}
                />
              )}
              {plan.closed && <p role="note" className="mb-3 text-sm text-muted-foreground">{t('billing.planClosed', { plan: plan.label })}</p>}
              {!currencyAvailable && (
                <p className="mb-3 text-sm text-muted-foreground" role="status">
                  {t('billing.notConfigured', { currency: selectedCurrency })}
                </p>
              )}
              <ul data-page-guide="sub-features" className="space-y-1.5 text-sm text-muted-foreground">
                {plan.features.map(feature => <li key={feature} className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />{feature}</li>)}
              </ul>
              {(plan.tier === 'premium' || plan.tier === 'pro') && <PlanSections tier={plan.tier} />}
              {(plan.comingSoon?.length ?? 0) > 0 && (
                <div className="mt-3 border-t border-border/50 pt-3">
                  <p className="text-xs font-semibold text-muted-foreground">{t('billing.comingSoon')}</p>
                  <ul className="mt-1.5 space-y-1 text-sm text-muted-foreground" aria-label={t('billing.comingSoon')}>
                    {plan.comingSoon?.map(feature => <li key={feature} className="flex items-center gap-2"><Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />{feature}</li>)}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
        <div className="bg-card border border-brand-secondary/40 rounded-2xl p-5">
          <div className="flex items-center gap-2"><BrandLogo className="w-4 h-4 text-brand-secondary" /><p className="font-semibold">{t('billing.enterprise')}</p>{enterprise && <Badge>{t('billing.currentPlan')}</Badge>}</div>
          <p className="text-sm text-muted-foreground mt-1">{t('billing.enterpriseText')}</p>
          <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
            {plans?.enterprise?.features.map(feature => <li key={feature} className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />{feature}</li>)}
          </ul>
          {(plans?.enterprise?.comingSoon?.length ?? 0) > 0 && (
            <div className="mt-3 border-t border-border/50 pt-3">
              <p className="text-xs font-semibold text-muted-foreground">{t('billing.comingSoon')}</p>
              <ul className="mt-1.5 space-y-1 text-sm text-muted-foreground" aria-label={t('billing.comingSoon')}>
                {plans?.enterprise.comingSoon?.map(feature => <li key={feature} className="flex items-center gap-2"><Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />{feature}</li>)}
              </ul>
            </div>
          )}
          <a href={mailto("Nodbusiness Enterprise plan")}
            className="inline-flex mt-3 items-center justify-center rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-secondary">
            {t('billing.contact')}
          </a>
        </div>
      </div>

      {selectedBusinessId && <BillingHistory businessId={selectedBusinessId} />}
      <DeletedBusinessReceipts />
    </div>
  );
}

export default function BusinessSubscriptionPage() {
  return <ErrorBoundary><BusinessSubscription /></ErrorBoundary>;
}
