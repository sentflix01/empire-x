'use client';
/**
 * My business (/business): the owner's one place to find, run and watch a
 * business (DECISIONS 2026-12-23). What waits for them comes first, then the
 * last 7 days, then every tool, grouped by purpose. Someone without a business sees how to start.
 *
 * Counts come from GET /api/businesses/mine/overview and open exactly the
 * orders they counted; money figures come from the sales summary.
 */
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  BarChart3, BedDouble, CalendarClock, ChevronRight, CreditCard, ExternalLink, GraduationCap, Landmark, Map as MapIcon,
  MapPin, MessageCircle, Package, PackageSearch, PackageX, PenLine, Pencil, Plus, ShoppingBag, Store, Tag, Wallet, type LucideIcon,
} from 'lucide-react';
import ErrorBoundary from '@/components/ErrorBoundary';
import { Button } from '@/components/ui/button';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import ErrorState from '@/components/ui/ErrorState';
import SafeImage from '@/components/ui/SafeImage';
import { refreshBusinessWaiting } from '@/lib/useBusinessWaiting';
import {
  fetchBusinessOverview, todoOrdersHref, urgentCount, TODO_NAMES,
  type BusinessOverview, type BusinessOverviewItem, type TodoName,
} from '@/lib/api/businessOverview';
import { fetchSalesSummary, type SalesSummary } from '@/lib/api/entities';
import { useAuth } from '@/lib/AuthContext';
import { businessTypeLabel } from '@/lib/businessTypeLabel';
import { fillForWhiteText } from '@/lib/contrast';
import { revenueText } from '@/lib/exportReport';
import { quoteMode } from '@/lib/transport';

const TODO_ICON: Record<TodoName, LucideIcon> = { payments: Wallet, requests: Tag, to_complete: Package, bookings: CalendarClock };
const STATE_STYLE: Record<BusinessOverviewItem['website_state'], string> = {
  live: 'bg-success-subtle text-success',
  members_only: 'bg-primary-subtle text-primary-subtle-foreground',
  draft: 'bg-secondary text-foreground',
  no_website: 'bg-secondary text-foreground',
  hidden: 'bg-destructive-subtle text-destructive',
  taken_down: 'bg-destructive-subtle text-destructive',
};
const CARD = 'rounded-2xl border border-border/50 bg-card p-4';
const ROW = 'flex min-h-12 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors hover:bg-secondary';

function MyBusiness() {
  const { t } = useTranslation();
  const router = useRouter();
  const wanted = useSearchParams().get('business');
  const userId = useAuth().user?.id;
  const [overview, setOverview] = useState<BusinessOverview | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    return fetchBusinessOverview().then((o) => { setOverview(o); refreshBusinessWaiting(); }, () => setFailed(true));
  }, []);
  useEffect(() => { if (userId) void load(); }, [userId, load]);

  if (failed) return (
    <div className="mx-auto max-w-2xl pb-8">
      <h1 className="mb-4 font-display text-2xl font-bold">{t('myBusiness.title')}</h1>
      <ErrorState message={t('myBusiness.loadFailed')} retryLabel={t('common.retry')} onRetry={() => void load()} />
    </div>
  );
  if (!overview) return (
    <div className="flex justify-center py-20" role="status" aria-label={t('common.loading')}>
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
    </div>
  );
  if (!overview.businesses.length) return <StartBusiness />;

  // Without a choice in the link, the business with the most waiting opens first.
  const business = overview.businesses.find((b) => b.id === wanted)
    ?? [...overview.businesses].sort((a, b) => b.todo.payments - a.todo.payments || urgentCount(b.todo) - urgentCount(a.todo))[0];
  const otherWaiting = urgentCount(overview.other_orders);

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-8">
      <h1 className="font-display text-2xl font-bold">{t('myBusiness.title')}</h1>

      {overview.businesses.length > 1 && (
        <div>
          <label htmlFor="my-business-choice" className="text-sm font-medium">{t('myBusiness.choose')}</label>
          <select id="my-business-choice" value={business.id}
            onChange={(e) => router.replace(`/business?business=${encodeURIComponent(e.target.value)}`)}
            className="mt-1 h-11 w-full rounded-xl border border-border bg-card px-3 text-sm">
            {overview.businesses.map((b) => (
              <option key={b.id} value={b.id}>
                {urgentCount(b.todo) ? t('myBusiness.optionWaiting', { name: b.name, count: urgentCount(b.todo) }) : b.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <Summary business={business} />
      <Waiting business={business} />
      <TypeReminder business={business} />
      <MapReminder key={`map-${business.id}`} business={business} />
      {otherWaiting > 0 && (
        <Link href="/orders?tab=selling" className={`${ROW} ${CARD}`}>
          <Package className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="flex-1">{t('myBusiness.otherOrders', { count: otherWaiting })}</span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Link>
      )}
      <LastSevenDays key={business.id} businessId={business.id} />
      <Tools business={business} />

      <Link href="/business/create" className={`${ROW} text-primary`}>
        <Plus className="h-4 w-4" aria-hidden="true" /> {t('myBusiness.addAnother')}
      </Link>
    </div>
  );
}

/** Name, whether customers can see it, and the way to its website. */
function Summary({ business }: { business: BusinessOverviewItem }) {
  const { t } = useTranslation();
  const { website, website_state: state } = business;
  const plan = `/business/subscription?businessId=${encodeURIComponent(business.id)}`;
  return (
    <section aria-label={business.name} data-page-guide="my-business-summary" className={CARD}>
      <div className="flex items-center gap-3">
        <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl text-xl font-bold text-white"
          style={{ backgroundColor: fillForWhiteText(business.theme_color || '#2563EB') }}>
          <SafeImage src={business.logo_url ?? undefined} alt="" className="h-full w-full object-cover" fallback={business.name.charAt(0) || 'B'} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold">{business.name}</h2>
          <p className="truncate text-xs text-muted-foreground">
            {businessTypeLabel({ business_type: business.type, business_main_category: business.main_category, business_category: business.category }, t)}
          </p>
          <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${STATE_STYLE[state]}`}>{t(`myBusiness.state.${state}`)}</span>
        </div>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{t(`myBusiness.stateHelp.${state}`)}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {state === 'hidden' && <Button asChild size="sm" className="rounded-full"><Link href={plan}>{t('myBusiness.renewPlan')}</Link></Button>}
        {website && state === 'taken_down' && <Button asChild size="sm" className="rounded-full"><Link href={`/showrooms/${encodeURIComponent(website.id)}`}>{t('websiteStatus.seeWhy')}</Link></Button>}
        {website?.slug && state !== 'draft' && state !== 'taken_down' && (
          <Button asChild size="sm" variant="outline" className="rounded-full">
            <Link href={`/showroom/${website.slug}`}><ExternalLink className="mr-1 h-3.5 w-3.5" aria-hidden="true" />{t('profile.viewSite')}</Link>
          </Button>
        )}
        {state !== 'taken_down' && <Button asChild size="sm" variant={website ? 'outline' : 'default'} className="rounded-full">
          <Link href={website ? `/showroom/create?edit=${encodeURIComponent(website.id)}` : '/showroom/create?step=3'}>
            <Pencil className="mr-1 h-3.5 w-3.5" aria-hidden="true" />{website ? t('myBusiness.editWebsite') : t('myBusiness.makeWebsite')}
          </Link>
        </Button>}
        <Button asChild size="sm" variant="outline" className="rounded-full">
          <Link href={`/profile?view=business&business=${encodeURIComponent(business.id)}`}><Store className="mr-1 h-3.5 w-3.5" aria-hidden="true" />{t('myBusiness.seePage')}</Link>
        </Button>
      </div>
    </section>
  );
}

/** The tasks, payments to confirm first. Every row opens the orders it counted. */
function Waiting({ business }: { business: BusinessOverviewItem }) {
  const { t } = useTranslation();
  const rows = TODO_NAMES.filter((name) => business.todo[name] > 0);
  return (
    <section aria-labelledby="my-business-waiting" data-page-guide="my-business-waiting" className={CARD}>
      <h2 id="my-business-waiting" className="mb-2 font-semibold">{t('myBusiness.waiting')}</h2>
      {!rows.length && !business.out_of_stock && <p className="text-sm text-muted-foreground">{t('myBusiness.nothingWaiting')}</p>}
      <ul className="space-y-1">
        {rows.map((name) => {
          const Icon = TODO_ICON[name];
          return (
            <li key={name}>
              <Link href={todoOrdersHref(name, business.id)} className={`${ROW} ${name === 'payments' ? 'bg-warning-subtle' : ''}`}>
                <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="flex-1">{t(`myBusiness.todo.${name}`, { count: business.todo[name] })}</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
        {business.out_of_stock > 0 && (
          <li>
            <Link href={`/business/inventory?stock=out&business=${encodeURIComponent(business.id)}`} className={ROW}>
              <PackageX className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="flex-1">{t('myBusiness.outOfStock', { count: business.out_of_stock })}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        )}
      </ul>
    </section>
  );
}

/**
 * Search finds a business by its type, and nothing outside the edit form asks for one. Only for a business
 * customers can see; it goes away once a type is chosen (an unlisted one can be typed in).
 */
function TypeReminder({ business }: { business: BusinessOverviewItem }) {
  const { t } = useTranslation();
  const pickerOn = useFeatureFlag('business-type-picker', true);
  if (!pickerOn || !business.live || business.type) return null;
  return (
    <section aria-labelledby="my-business-type" className={CARD}>
      <h2 id="my-business-type" className="flex items-center gap-2 font-semibold"><Tag className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{t('myBusiness.type.title')}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t('myBusiness.type.body')}</p>
      <Button asChild size="sm" className="mt-3 rounded-full"><Link href={`/business/edit?id=${encodeURIComponent(business.id)}#business-type`}>{t('myBusiness.type.set')}</Link></Button>
    </section>
  );
}

/**
 * A business without a place is on no map, and nothing else tells its owner. Only for one customers can see.
 * An online-only business can hide it; the choice is kept on this device.
 */
function MapReminder({ business }: { business: BusinessOverviewItem }) {
  const { t } = useTranslation();
  const key = `nodbusiness_map_reminder_off_${business.id}`;
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(key) !== null; } catch { return false; } });
  if (hidden || !business.live || business.on_map !== false) return null;
  const hide = () => {
    setHidden(true);
    try { localStorage.setItem(key, '1'); } catch { /* it comes back on the next visit */ }
  };
  return (
    <section aria-labelledby="my-business-map" className="rounded-2xl border border-warning/30 bg-warning-subtle p-4 text-warning-subtle-foreground">
      <h2 id="my-business-map" className="flex items-center gap-2 font-semibold"><MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />{t('myBusiness.map.title')}</h2>
      <p className="mt-1 text-sm">{t('myBusiness.map.body')}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button asChild size="sm" className="rounded-full"><Link href={`/business/edit?id=${encodeURIComponent(business.id)}#business-map`}>{t('myBusiness.map.set')}</Link></Button>
        <button type="button" onClick={hide} className="min-h-9 rounded-full px-3 text-sm font-medium underline-offset-2 hover:underline">{t('myBusiness.map.hide')}</button>
      </div>
    </section>
  );
}

function LastSevenDays({ businessId }: { businessId: string }) {
  const { t } = useTranslation();
  const [sales, setSales] = useState<SalesSummary | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    fetchSalesSummary(businessId).then((s) => { if (current) setSales(s); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [businessId]);

  // On Free the daily figures are not sent (full is false): show the totals, never zeros.
  const daily = sales?.full !== false;
  const sums = new Map<string, number>();
  for (const day of sales?.last_7_days ?? []) for (const r of day.revenue) sums.set(r.currency, (sums.get(r.currency) ?? 0) + r.amount);
  const revenue = !daily ? sales?.revenue ?? [] : [...sums].map(([currency, amount]) => ({ currency, amount })).sort((a, b) => b.amount - a.amount);
  const orders = !daily ? sales?.total_orders ?? 0 : (sales?.last_7_days ?? []).reduce((n, day) => n + day.orders, 0);

  return (
    <section aria-labelledby="my-business-week" className={CARD}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="my-business-week" className="font-semibold">{daily ? t('myBusiness.lastSevenDays') : t('myBusiness.allTime')}</h2>
        <Link href={`/analytics?business=${encodeURIComponent(businessId)}`} className="inline-flex min-h-6 items-center text-sm font-medium text-primary underline-offset-2 hover:underline">
          {t('myBusiness.openAnalytics')}
        </Link>
      </div>
      {failed ? <p role="alert" className="text-sm text-destructive">{t('myBusiness.salesFailed')}</p> : (
        <dl className="grid grid-cols-2 gap-3" aria-busy={!sales}>
          <div>
            <dt className="text-xs text-muted-foreground">{t('nav.orders')}</dt>
            <dd className="text-xl font-bold">{sales ? orders : '…'}</dd>
          </div>
          <div>
            {/* Buyers pay the seller directly, so the app knows only what the seller confirmed. */}
            <dt className="text-xs text-muted-foreground">{t('myBusiness.confirmedSales')}</dt>
            <dd className="text-xl font-bold">{sales ? revenueText(revenue) : '…'}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}

function Tools({ business }: { business: BusinessOverviewItem }) {
  const { t } = useTranslation();
  const id = encodeURIComponent(business.id);
  const has = (section: string) => Boolean(business.website?.section_types.includes(section));
  const category = [business.category, business.main_category];
  // Tools a business needs because of its type or a section on its website.
  const stays = category.includes('Hospitality & Tourism');
  type Tool = { href: string; icon: LucideIcon; label: string; show?: boolean };
  const groups: Array<{ name: 'sell' | 'seen' | 'money' | 'talk'; tools: Tool[] }> = [
    { name: 'sell', tools: [
      { href: `/orders?tab=selling&business=${id}`, icon: ShoppingBag, label: t('nav.orders') },
      { href: `/business/inventory?business=${id}`, icon: Package, label: t('business.products') },
      { href: `/products/create?business=${id}`, icon: Plus, label: t('myBusiness.addProduct') },
      { href: `/business/rooms?business=${id}`, icon: BedDouble, label: t('profile.rooms'), show: has('rooms') || stays },
      { href: `/business/tours?business=${id}`, icon: MapIcon, label: t('myBusiness.tours'), show: has('tours') || stays },
      { href: `/business/deliveries?business=${id}`, icon: PackageSearch, label: t('myBusiness.deliveries'), show: has('parcel_tracking') || quoteMode(business.type) !== null },
      { href: `/business/classes?business=${id}`, icon: GraduationCap, label: t('myBusiness.classes'), show: has('classes') || category.includes('Education') },
      { href: '/coupons', icon: Tag, label: t('common.coupons') },
    ] },
    { name: 'seen', tools: [
      { href: `/business/edit?id=${id}`, icon: Store, label: t('myBusiness.details') },
      { href: `/business/website?business=${id}`, icon: PenLine, label: t('myBusiness.websiteTexts'), show: Boolean(business.website) && business.website_state !== 'draft' && business.website_state !== 'taken_down' },
    ] },
    { name: 'money', tools: [
      { href: `/business/edit?id=${id}#payment-accounts`, icon: Landmark, label: t('myBusiness.paymentAccounts') },
      { href: `/business/subscription?businessId=${id}`, icon: CreditCard, label: t('myBusiness.plan') },
      { href: `/analytics?business=${id}`, icon: BarChart3, label: t('common.analytics') },
    ] },
    { name: 'talk', tools: [{ href: '/messages', icon: MessageCircle, label: t('nav.messages') }] },
  ];
  return (
    <section aria-labelledby="my-business-tools" data-page-guide="my-business-tools" className={CARD}>
      <h2 id="my-business-tools" className="mb-2 font-semibold">{t('myBusiness.manage')}</h2>
      <div className="space-y-4">
        {groups.map(({ name, tools }) => (
          <div key={name}>
            <h3 id={`my-business-${name}`} className="px-3 text-xs font-semibold text-muted-foreground">{t(`myBusiness.group.${name}`)}</h3>
            <ul aria-labelledby={`my-business-${name}`} className="mt-1 grid gap-1 min-[420px]:grid-cols-2">
              {tools.filter((tool) => tool.show !== false).map(({ href, icon: Icon, label }) => (
                <li key={href}>
                  <Link href={href} className={ROW}><Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function StartBusiness() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-xl pb-8 pt-6 text-center">
      <Store className="mx-auto mb-3 h-12 w-12 text-primary" aria-hidden="true" />
      <h1 data-page-guide="start-business-heading" className="font-display text-2xl font-bold">{t('myBusiness.startTitle')}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t('myBusiness.startBody')}</p>
      <ol data-page-guide="start-business-steps" className={`${CARD} mx-auto mt-5 max-w-sm list-inside list-decimal space-y-2 text-left text-sm`}>
        <li>{t('myBusiness.step1')}</li>
        <li>{t('myBusiness.step2')}</li>
        <li>{t('myBusiness.step3')}</li>
      </ol>
      <Button asChild className="mt-5 rounded-full"><Link data-page-guide="start-business-button" href="/business/create"><Plus className="mr-1 h-4 w-4" aria-hidden="true" />{t('myBusiness.start')}</Link></Button>
    </div>
  );
}

export default function MyBusinessPage() {
  return <ErrorBoundary><MyBusiness /></ErrorBoundary>;
}
