'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, EyeOff, Globe } from 'lucide-react';
import client from '@/lib/api/client';
import { entities } from '@/lib/api/entities';
import { parseShowroomSections } from '@/lib/showroomSectionsCodec';
import { getSectionPlanRequirement, keptSectionsOf } from '@/lib/sectionPlanRequirement';
import { getBuilderCategoryQuery } from '@/lib/showroomCategoryMapping';

interface Site { id: string; title?: string; status?: string; business_id?: string | null; sections?: unknown; expires_at?: string | null; updated_at?: string; removed_at?: string | null }
interface Subscription { tier?: string; status?: string; current_period_end?: string | null; free_site_since?: string | null }

export type WebsiteStatus =
  | { kind: 'live' }
  | { kind: 'no_site' }
  | { kind: 'draft'; site: Site; paid: boolean; requiredTier: string; requiredLabel: string; requiredPrice: number }
  | { kind: 'hidden'; site: Site; endedOn: string | null }
  | { kind: 'taken_down'; site: Site };

/**
 * Why the owner's business is or isn't visible to customers and in feeds.
 * A website shows in feeds only when it is published and the business has a
 * paid (or free trial) period running, or is on Free with its one website.
 */
export function websiteStatus(sites: Site[], businessId: string, sub: Subscription | null, now = Date.now()): WebsiteStatus {
  const mine = sites.filter((s) => String(s.business_id ?? '') === businessId);
  const byRecent = (a: Site, b: Site) => String(b.updated_at ?? '').localeCompare(String(a.updated_at ?? ''));
  const end = sub?.current_period_end ? new Date(sub.current_period_end).getTime() : null;
  const paid = Boolean(sub && sub.tier && sub.tier !== 'freemium' && end && end > now);
  const published = mine.filter((s) => s.status === 'published').sort(byRecent)[0];
  const onFree = sub?.tier === 'freemium' && Boolean(sub.free_site_since);
  if (published) return paid || onFree ? { kind: 'live' } : { kind: 'hidden', site: published, endedOn: sub?.current_period_end ?? null };
  // Never "no website yet" for a site moderation took down (DECISIONS 2026-12-18).
  const down = mine.filter((s) => s.removed_at).sort(byRecent)[0];
  if (down) return { kind: 'taken_down', site: down };
  const draft = mine.filter((s) => s.status === 'draft' && (!s.expires_at || new Date(s.expires_at).getTime() > now)).sort(byRecent)[0];
  if (draft) {
    const { keys, fields } = parseShowroomSections(draft.sections);
    const need = getSectionPlanRequirement(keys, keptSectionsOf(draft), fields);
    return { kind: 'draft', site: draft, paid, requiredTier: need.tier, requiredLabel: need.label, requiredPrice: need.price };
  }
  return { kind: 'no_site' };
}

const formatDay = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : '';

/**
 * Owner-only notice above the business page: "your website is a draft",
 * "hidden because the plan ended", "taken down" or "no website yet", with the one action
 * that fixes it. Nothing is shown while the website is live.
 */
export default function WebsiteStatusBanner({ businessId, ownerId, businessCategory }: { businessId: string; ownerId: string; businessCategory?: string }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<WebsiteStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      entities.Showroom.filter({ owner_id: ownerId }, '-updated_at', 50).catch(() => null),
      client.get('/api/subscriptions/my', { params: { businessId } }).then((r) => r.data as Subscription).catch(() => null),
    ]).then(([sites, sub]) => {
      if (cancelled || !sites) return; // Unknown: say nothing rather than something wrong.
      setStatus(websiteStatus(sites as unknown as Site[], businessId, sub));
    });
    return () => { cancelled = true; };
  }, [businessId, ownerId]);

  if (!status || status.kind === 'live') return null;

  const planHref = (extra: Record<string, string> = {}) =>
    `/business/subscription?${new URLSearchParams({ businessId, ...extra }).toString()}`;
  const category = businessCategory ? getBuilderCategoryQuery(businessCategory) : '';

  let tone = 'border-primary/30 bg-primary-subtle text-primary-subtle-foreground';
  let Icon = AlertTriangle;
  let title: string;
  let body: string;
  let action: { href: string; label: string };

  if (status.kind === 'draft') {
    title = t('websiteStatus.draftTitle', { title: status.site.title || t('website.yours') });
    body = status.paid
      ? t('websiteStatus.draftPaid')
      : !status.requiredPrice ? t('websiteStatus.draftFree')
      : t('websiteStatus.draftUnpaid', { plan: status.requiredLabel, price: status.requiredPrice.toLocaleString() });
    if (status.site.expires_at) body += ` ${t('websiteStatus.draftExpires', { date: formatDay(status.site.expires_at) })}`;
    // Paid, or small enough for Free: Studio publishes it. Otherwise the plan comes first.
    action = status.paid || !status.requiredPrice
      ? { href: `/showroom/create?edit=${encodeURIComponent(status.site.id)}`, label: t('websiteStatus.publish') }
      : { href: planHref({ draftId: status.site.id, requiredTier: status.requiredTier }), label: t('websiteStatus.publish') };
  } else if (status.kind === 'hidden') {
    tone = 'border-destructive/30 bg-destructive-subtle text-destructive-subtle-foreground';
    Icon = EyeOff;
    title = t('websiteStatus.hiddenTitle');
    body = `${status.endedOn ? t('websiteStatus.planEnded', { date: formatDay(status.endedOn) }) : t('websiteStatus.noPlan')} ${t('websiteStatus.renewHint')}`;
    action = { href: planHref(), label: t('websiteStatus.renew') };
  } else if (status.kind === 'taken_down') {
    tone = 'border-destructive/30 bg-destructive-subtle text-destructive-subtle-foreground';
    Icon = EyeOff;
    title = t('site.view.takenDownOwner');
    body = t('websiteStatus.takenDownBody');
    action = { href: `/showrooms/${encodeURIComponent(status.site.id)}`, label: t('websiteStatus.seeWhy') };
  } else {
    tone = 'border-border bg-secondary/60 text-foreground';
    Icon = Globe;
    title = t('websiteStatus.noneTitle');
    body = t('websiteStatus.noneBody');
    action = { href: category ? `/showroom/create?category=${category}` : '/showroom/create', label: t('websiteStatus.build') };
  }

  return (
    <div role="status" className={`mb-3 flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${tone}`}>
      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-0.5 text-xs opacity-90">{body}</p>
        <p className="mt-1 text-[11px]">{t('websiteStatus.onlyYou')}</p>
      </div>
      <Link href={action.href} className="inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">
        {action.label}
      </Link>
    </div>
  );
}

