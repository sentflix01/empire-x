'use client';
/**
 * On the person's own profile only: the way to My business, or an invitation
 * to start one (DECISIONS 2026-12-23). The profile opens on the Personal view,
 * so an owner could think the business was gone, and the invitation used to
 * sit inside the About tab. The invitation can be put away on this device.
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import '@/lib/english/myBusiness';
import { ChevronRight, Store, X } from 'lucide-react';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { fetchBusinessOverview, urgentCount, type BusinessOverview } from '@/lib/api/businessOverview';

const dismissedKey = (userId: string) => `nb_start_business_hidden:${userId}`;
const CARD = 'mb-4 flex items-center gap-3 rounded-2xl border border-primary/30 bg-card p-4';

export default function MyBusinessCard({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const on = useFeatureFlag('my-business');
  const [overview, setOverview] = useState<BusinessOverview | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!on) return;
    let current = true;
    try { setHidden(localStorage.getItem(dismissedKey(userId)) === '1'); } catch { /* storage blocked: the card shows */ }
    // On a failure the card stays away; the menu entry still leads to the page.
    fetchBusinessOverview().then((o) => { if (current) setOverview(o); }, () => undefined);
    return () => { current = false; };
  }, [on, userId]);

  if (!on || !overview) return null;

  if (!overview.businesses.length) {
    if (hidden) return null;
    const dismiss = () => {
      setHidden(true);
      try { localStorage.setItem(dismissedKey(userId), '1'); } catch { /* only for this visit then */ }
    };
    return (
      <div className={CARD}>
        <Store className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm">{t('myBusiness.cardInvite')}</p>
          <Link href="/business" className="inline-flex min-h-8 items-center text-sm font-semibold text-primary underline-offset-2 hover:underline">{t('myBusiness.start')}</Link>
        </div>
        <button type="button" onClick={dismiss} aria-label={t('common.close')} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const [first] = overview.businesses;
  const more = overview.businesses.length - 1;
  const waiting = overview.businesses.reduce((n, b) => n + urgentCount(b.todo), urgentCount(overview.other_orders));
  return (
    <Link href="/business" className={`${CARD} transition-colors hover:bg-secondary`}>
      <Store className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{t('myBusiness.title')}</span>
        <span className="block truncate text-xs text-muted-foreground">{more ? t('myBusiness.cardMore', { name: first.name, count: more }) : first.name}</span>
        {waiting > 0 && <span className="block text-xs font-semibold text-primary">{t('myBusiness.cardWaiting', { count: waiting })}</span>}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}
