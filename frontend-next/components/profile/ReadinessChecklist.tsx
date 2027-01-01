'use client';
import React from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Check, ChevronDown, ClipboardCheck, EyeOff, TriangleAlert } from 'lucide-react';
import type { BusinessOverviewItem } from '@/lib/api/businessOverview';

interface Item { key: string; done: boolean; href: string; warn?: boolean }

/** What a business has ready, in the order customers and the law meet it. An individual seller is not asked for company papers. */
export function readinessItems(business: BusinessOverviewItem): Item[] {
  const r = business.readiness;
  if (!r) return [];
  // from=profile: the form that has the hours, the legal details and the return policy.
  const edit = (field: string) => `/business/edit?id=${encodeURIComponent(business.id)}&from=profile#business-${field}`;
  const license = { missing: 'license', no_date: 'licenseDate', expired: 'licenseExpired', ends_soon: 'licenseSoon', valid: 'license' }[r.license];
  return [
    { key: 'sellerKind', done: Boolean(r.seller_kind), href: edit('seller-kind') },
    ...(r.seller_kind === 'registered' ? [
      { key: 'legalName', done: r.legal_name, href: edit('legal-name') },
      { key: license, done: r.license === 'valid', warn: r.license === 'expired' || r.license === 'ends_soon', href: edit(r.license === 'missing' ? 'license-number' : 'license-valid-until') },
      { key: 'tin', done: r.tin, href: edit('tin') },
    ] : []),
    { key: 'phone', done: r.phone, href: edit('contact-phone') },
    { key: 'map', done: Boolean(business.on_map), href: edit('map') },
    { key: 'hours', done: r.hours, href: edit('hours') },
    { key: 'returnPolicy', done: r.return_policy, href: edit('return-policy') },
    { key: 'website', done: business.website_state === 'live', href: '/business' },
  ];
}

/** For the owner only: what each business still misses, with the place to fill it in. */
export default function ReadinessChecklist({ businesses, verified }: { businesses: BusinessOverviewItem[]; verified: boolean }) {
  const { t } = useTranslation();
  const lists = businesses.map((business) => ({ business, items: readinessItems(business) })).filter(({ items }) => items.length);
  if (!lists.length) return null;
  const row = ({ key, done, href, warn }: Item) => (
    <li key={key}>
      {done ? (
        <span className="flex min-h-8 items-center gap-2 text-sm text-muted-foreground">
          <Check className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />{t(`readiness.item.${key}`)}<span className="sr-only">: {t('readiness.done')}</span>
        </span>
      ) : (
        <Link href={href} className="flex min-h-8 items-center gap-2 text-sm font-medium hover:underline">
          {warn ? <TriangleAlert className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" /> : <span className="m-0.5 h-3 w-3 shrink-0 rounded-full border-2 border-muted-foreground" aria-hidden="true" />}
          <span className="min-w-0 flex-1">{t(`readiness.item.${key}`)}</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Link>
      )}
    </li>
  );
  // What is missing comes first.
  const sorted = (items: Item[]) => [...items.filter((i) => !i.done), ...items.filter((i) => i.done)];

  return (
    <section aria-labelledby="readiness-title" data-testid="readiness" className="rounded-2xl border border-border/50 bg-card p-5">
      <h3 id="readiness-title" className="flex items-center gap-2 text-sm font-semibold"><ClipboardCheck className="h-4 w-4" aria-hidden="true" />{t('readiness.title')}</h3>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"><EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{t('readiness.private')}</p>
      <ul className="mt-2">{row({ key: 'identity', done: verified, href: '/profile/edit' })}</ul>
      {lists.map(({ business, items }, i) => (
        <details key={business.id} open={i === 0} className="group border-t border-border/50">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm font-semibold">
            <span className="min-w-0 flex-1 truncate">{business.name}</span>
            <span className="shrink-0 text-xs font-normal text-muted-foreground">{t('readiness.count', { done: items.filter((x) => x.done).length, total: items.length })}</span>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ul className="pb-2">{sorted(items).map(row)}</ul>
        </details>
      ))}
      <p className="mt-2 border-t border-border/50 pt-3 text-xs text-muted-foreground">{t('readiness.disclaimer')}</p>
    </section>
  );
}
