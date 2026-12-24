'use client';
/**
 * Website pieces for local businesses: How to pay me (living: reads the
 * business's payment accounts), Opening hours, Menu and Today's offer.
 * Rendered by SectionRenderer on the published site and in Studio's preview.
 */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Clock, Copy, Landmark, Smartphone, Tag, UtensilsCrossed, Wallet } from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';
import client from '@/lib/api/client';
import { sectionItemBuyPayload, type BuyPayload } from '@/lib/sectionItemPurchase';
import { formatTime, isOpenNow, readOpeningHours, todayIndex } from '@/lib/openingHours';
import { themeTextStyle, fillForWhiteText } from '@/lib/contrast';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import { ALCOHOL_TAG, FASTING_TAG, dishTags } from '@/lib/dishTags';
import { addToBasket, basketCount, basketTotal, plainPrice, type BasketLine } from '@/lib/menuBasket';
import MenuOrderSheet from '@/components/food/MenuOrderSheet';
import { useTranslation } from 'react-i18next';
import '@/lib/english/site';
import '@/lib/english/studio';

interface Account { id: string; method: 'bank' | 'mobile_money' | 'other'; provider_name: string; account_name: string; account_number: string; instructions?: string | null }

function CopyNumber({ value, label }: { value: string; label: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" aria-label={t('site.pay.copy', { label })}
      onClick={() => navigator.clipboard?.writeText(value).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => undefined)}
      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-background px-3 font-mono text-sm hover:bg-secondary">
      {value}
      {copied ? <Check className="h-4 w-4 text-success" aria-hidden="true" /> : <Copy className="h-4 w-4 text-muted-foreground" aria-hidden="true" />}
    </button>
  );
}

/** How to pay me: the business's active payment accounts, always current. */
export function PaymentInfoSection({ s, sectionIndex, businessId, isOwner, preview, themeColor }: {
  s: Record<string, any>; sectionIndex: number; businessId?: string | null; isOwner: boolean; preview: boolean; themeColor: string;
}) {
  const { t } = useTranslation();
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  useEffect(() => {
    if (!businessId) { setAccounts([]); return; }
    let cancelled = false;
    client.get(`/api/businesses/${businessId}/checkout-info`)
      .then(({ data }) => { if (!cancelled) setAccounts(Array.isArray(data?.payment_accounts) ? data.payment_accounts : []); })
      .catch(() => { if (!cancelled) setAccounts([]); });
    return () => { cancelled = true; };
  }, [businessId]);

  const ownerView = isOwner || preview;
  if (accounts && accounts.length === 0 && !ownerView) return null;
  return (
    <div id={`section-${sectionIndex}`} className="px-5 py-10">
      <h2 className="font-display text-lg font-bold mb-1 flex items-center gap-2"><Wallet className="biz-text h-5 w-5" style={{ ...themeTextStyle(themeColor) }} aria-hidden="true" />{s.payTitle || s.title || t('site.pay.title')}</h2>
      <p className="mb-4 text-sm text-muted-foreground">{ownerView ? t('site.pay.ownerNote') : t('site.pay.visitorNote')}</p>
      {accounts === null ? (
        <p role="status" className="text-sm text-muted-foreground">{t('site.loading')}</p>
      ) : accounts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-primary/30 bg-primary-subtle p-4 text-sm text-primary-subtle-foreground">
          <p>{t('site.pay.addAccounts')}</p>
          {businessId
            ? <Link href={`/business/edit?id=${encodeURIComponent(businessId)}#payment-accounts`} className="mt-2 inline-flex min-h-10 items-center font-semibold underline">{t('site.pay.addLink')} →</Link>
            : <p className="mt-1 text-xs">{t('site.pay.chooseBusiness')}</p>}
        </div>
      ) : (
        <ul className="space-y-2">
          {accounts.map((a) => (
            <li key={a.id} className="rounded-xl border border-border/50 bg-card p-3">
              <p className="flex items-center gap-2 text-sm font-semibold">
                {a.method === 'bank' ? <Landmark className="h-4 w-4" aria-hidden="true" /> : <Smartphone className="h-4 w-4" aria-hidden="true" />}
                {a.provider_name}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">{a.account_name}</p>
              <div className="mt-2"><CopyNumber value={a.account_number} label={t('site.pay.number', { provider: a.provider_name })} /></div>
              {a.instructions && <p className="mt-2 text-xs text-muted-foreground">{a.instructions}</p>}
            </li>
          ))}
        </ul>
      )}
      {s.payNote && <p className="mt-3 text-sm font-medium">{s.payNote}</p>}
    </div>
  );
}

/**
 * Opening hours with an "Open now" badge and today's row, both in the
 * business's time zone. They depend on the current time, so they appear only
 * after the page mounts: the server's HTML and the browser's first render
 * stay identical (a cached or UTC-rendered page otherwise caused a hydration
 * error when the day differed).
 */
export function OpeningHoursSection({ s, sectionIndex, legacyHours, isOwner, preview, themeColor }: {
  s: Record<string, any>; sectionIndex: number; legacyHours: Array<{ day: string; hours: string }>; isOwner: boolean; preview: boolean; themeColor: string;
}) {
  const { t } = useTranslation();
  const week = readOpeningHours(s.openingHours);
  const title = s.hoursTitle || s.title || t('site.hours.title');
  const weekKey = JSON.stringify(week);
  const [clock, setClock] = useState<{ today: number; open: boolean } | null>(null);
  useEffect(() => {
    const parsed = JSON.parse(weekKey) as ReturnType<typeof readOpeningHours>;
    const tick = () => setClock(parsed ? { today: todayIndex(), open: isOpenNow(parsed) } : null);
    tick();
    const timer = setInterval(tick, 60_000);
    return () => clearInterval(timer);
  }, [weekKey]);
  if (!week && legacyHours.length === 0) {
    if (!isOwner && !preview) return null;
    return (
      <div id={`section-${sectionIndex}`} className="px-5 py-10">
        <h2 className="font-display text-lg font-bold mb-2">{title}</h2>
        <p className="text-sm text-muted-foreground">{t('site.hours.empty')}</p>
      </div>
    );
  }
  const today = clock?.today ?? -1;
  return (
    <div id={`section-${sectionIndex}`} className="px-5 py-10">
      <h2 className="font-display text-lg font-bold mb-4 flex flex-wrap items-center gap-2">
        <Clock className="biz-text w-5 h-5" style={{ ...themeTextStyle(themeColor) }} aria-hidden="true" />{title}
        {week && clock && (clock.open
          ? <span className="rounded-full bg-success-subtle px-2.5 py-0.5 text-xs font-semibold text-success-subtle-foreground">{t('site.hours.openNow')}</span>
          : <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">{t('site.hours.closedNow')}</span>)}
      </h2>
      <dl className="max-w-xs space-y-1">
        {week ? week.map((d, i) => (
          <div key={d.day} className={`flex justify-between gap-4 border-b border-border/20 py-1 text-sm ${i === today ? 'font-semibold' : ''}`}>
            <dt className={i === today ? '' : 'text-muted-foreground'}>{t(`studio.day.${d.day.toLowerCase()}`, { defaultValue: d.day })}{i === today ? ` ${t('site.hours.today')}` : ''}</dt>
            <dd>{d.open ? `${formatTime(d.from)} – ${formatTime(d.to)}` : t('site.hours.closed')}</dd>
          </div>
        )) : legacyHours.map((h) => (
          <div key={h.day} className="flex justify-between gap-4 border-b border-border/20 py-1 text-sm">
            <dt className="text-muted-foreground">{h.day}</dt><dd className="font-medium">{h.hours}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * Menu: dishes grouped as the owner named them. Food & Beverage audit
 * (builder A): fasting, spicy and allergen labels with a fasting filter
 * (F-007), an 18+ note when alcohol is listed (F-008), and, with menu
 * ordering on, "Add" for dishes with a fixed price into one basket (F-002).
 * Dishes priced "From …" or "Get Quote" keep "Order" (a request the business prices).
 */
export function MenuSection({ s, sectionIndex, onBuy, themeColor, showroomId = null, preview = false, businessName }: {
  s: Record<string, any>; sectionIndex: number; onBuy?: (item: BuyPayload) => void; themeColor: string;
  showroomId?: string | null; preview?: boolean; businessName?: string;
}) {
  const { t } = useTranslation();
  const ordering = useFeatureFlag('menu-ordering', true) && !!showroomId && !preview;
  const [fastingOnly, setFastingOnly] = useState(false);
  const [basket, setBasket] = useState<BasketLine[]>([]);
  const [open, setOpen] = useState(false);
  const all: Array<Record<string, any>> = (Array.isArray(s.dishes) ? s.dishes : []).filter((d: any) => d?.name);
  const hasFasting = all.some((d) => dishTags(d.tags).includes(FASTING_TAG));
  const hasAlcohol = all.some((d) => dishTags(d.tags).includes(ALCOHOL_TAG));
  const dishes = fastingOnly ? all.filter((d) => dishTags(d.tags).includes(FASTING_TAG)) : all;
  const groups = dishes.reduce<Array<{ name: string; items: Array<Record<string, any>> }>>((acc, d) => {
    const name = String(d.category || '').trim();
    const group = acc.find((g) => g.name === name) ?? (acc.push({ name, items: [] }), acc[acc.length - 1]);
    group.items.push(d);
    return acc;
  }, []);
  const count = basketCount(basket);
  return (
    <div id={`section-${sectionIndex}`} className="px-5 py-10">
      <h2 className="font-display text-lg font-bold mb-4 flex items-center gap-2"><UtensilsCrossed className="biz-text h-5 w-5" style={{ ...themeTextStyle(themeColor) }} aria-hidden="true" />{s.menuTitle || s.title || t('site.menu.title')}</h2>
      {hasFasting && (
        <label className="mb-4 inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-border px-3 text-xs font-semibold">
          <input type="checkbox" checked={fastingOnly} onChange={(e) => setFastingOnly(e.target.checked)} data-testid="fasting-filter" /> {t('site.menu.fastingOnly')}
        </label>
      )}
      {hasAlcohol && <p className="mb-4 text-xs text-muted-foreground" data-testid="alcohol-note">{t('site.menu.alcohol')}</p>}
      <div className="space-y-6">
        {groups.map((g) => (
          <section key={g.name || '_'} aria-label={g.name || t('site.menu.menu')}>
            {g.name && <h3 className="biz-text mb-2 text-sm font-bold uppercase tracking-wide" style={{ ...themeTextStyle(themeColor) }}>{g.name}</h3>}
            <ul className="divide-y divide-border/40">
              {g.items.map((d, i) => {
                const buy = sectionItemBuyPayload(d, 'Dish');
                const fixed = plainPrice(d.price);
                const tags = dishTags(d.tags);
                const line = { dish: String(d.name), group: String(d.category || '').trim(), price: fixed ?? 0 };
                const inBasket = basket.find((l) => l.dish === line.dish && l.group === line.group)?.quantity ?? 0;
                return (
                  <li key={i} className="flex items-center gap-3 py-3">
                    {d.photo && <SafeImage fill={false} width={128} height={128} loading="lazy" src={d.photo} alt={d.name} className="h-16 w-16 shrink-0 rounded-lg object-cover" />}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{d.name}</p>
                      {d.desc && <p className="text-xs text-muted-foreground">{d.desc}</p>}
                      {tags.length > 0 && (
                        <ul className="mt-1 flex flex-wrap gap-1" aria-label={t('site.menu.labels')}>
                          {tags.map((tag) => <li key={tag} data-testid="dish-tag" className="rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">{tag}</li>)}
                        </ul>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {d.price && <span className="biz-text text-sm font-bold" style={{ ...themeTextStyle(themeColor) }}>{d.price}</span>}
                      {ordering && fixed ? (
                        <button type="button" data-testid="menu-add" onClick={() => setBasket((b) => addToBasket(b, line, 1))}
                          className="min-h-9 rounded-full px-3 text-xs font-semibold text-white" style={{ backgroundColor: fillForWhiteText(themeColor) }}
                          aria-label={t('site.menu.addDish', { name: d.name })}>
                          {inBasket ? t('site.menu.addCount', { count: inBasket }) : t('site.menu.add')}
                        </button>
                      ) : buy && onBuy && (
                        <button type="button" onClick={() => onBuy(buy)} className="min-h-9 rounded-full px-3 text-xs font-semibold text-white" style={{ backgroundColor: fillForWhiteText(themeColor) }}>
                          {t('site.menu.order')}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {ordering && count > 0 && (
        <div className="sticky bottom-20 z-30 mt-4">
          <button type="button" data-testid="menu-basket-bar" onClick={() => setOpen(true)}
            className="flex w-full items-center justify-between rounded-full px-5 py-3 text-sm font-semibold text-white shadow-lg" style={{ backgroundColor: fillForWhiteText(themeColor) }}>
            <span>{t('site.menu.viewOrder', { count })}</span>
            <span>{basketTotal(basket).toLocaleString('en-US')} ETB</span>
          </button>
        </div>
      )}
      {open && showroomId && (
        <MenuOrderSheet showroomId={showroomId} businessName={businessName} lines={basket} onChange={setBasket}
          onClose={() => setOpen(false)} onPlaced={() => setBasket([])} />
      )}
    </div>
  );
}

/** Last moment of the offer's last day, in the visitor's local time; null when unset. */
export function offerEndsAt(value: unknown): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? ''));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59, 999) : null;
}

/** Today's offer: hidden from visitors after its last day. */
export function OfferSection({ s, sectionIndex, ctaTarget, isOwner, preview, themeColor, now = new Date() }: {
  s: Record<string, any>; sectionIndex: number; ctaTarget?: string | null; isOwner: boolean; preview: boolean; themeColor: string; now?: Date;
}) {
  const { t } = useTranslation();
  const ends = offerEndsAt(s.offerEnds);
  const ended = Boolean(ends && ends.getTime() < now.getTime());
  if (!s.offerTitle && !(isOwner || preview)) return null;
  if (ended && !(isOwner || preview)) return null;
  const daysLeft = ends ? Math.floor((ends.getTime() - now.getTime()) / 86_400_000) : null;
  return (
    <div id={`section-${sectionIndex}`} className="px-5 py-6">
      {ended && (
        <p role="status" className="mb-2 rounded-lg bg-primary-subtle px-3 py-2 text-xs text-primary-subtle-foreground">
          {t('site.offer.ended', { date: ends!.toLocaleDateString() })}
        </p>
      )}
      <div className="overflow-hidden rounded-2xl border-2" style={{ borderColor: themeColor }}>
        {s.offerPhoto && <SafeImage fill={false} width={800} height={400} loading="lazy" src={s.offerPhoto} alt="" className="h-40 w-full object-cover" />}
        <div className="p-4">
          <p className="mb-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-white" style={{ backgroundColor: fillForWhiteText(themeColor) }}>
            <Tag className="h-3 w-3" aria-hidden="true" /> {t('site.offer.badge')}
          </p>
          <h2 className="font-display text-lg font-bold">{s.offerTitle || t('site.offer.title')}</h2>
          {s.offerDesc && <p className="mt-1 text-sm text-muted-foreground whitespace-pre-line">{s.offerDesc}</p>}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            {ends && !ended && (
              <span className="text-xs font-medium text-muted-foreground">
                {daysLeft === 0 ? t('site.offer.endsToday') : daysLeft === 1 ? t('site.offer.endsTomorrow') : t('site.offer.ends', { date: ends.toLocaleDateString() })}
              </span>
            )}
            {s.offerBtn && ctaTarget && (
              <a href={ctaTarget} className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-white" style={{ backgroundColor: fillForWhiteText(themeColor) }}>{s.offerBtn}</a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
