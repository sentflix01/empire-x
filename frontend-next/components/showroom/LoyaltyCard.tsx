'use client';
/**
 * The Loyalty card section (Pro, DECISIONS 2026-12-24): "Buy 9, get 1 free". A
 * signed-in customer takes a card and gets a stamp for each order the business
 * confirms. LoyaltyPanel is the owner's side, shown above their own website.
 */
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Check, ChevronDown, Gift, Loader2, Stamp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import client from '@/lib/api/client';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { useAuth } from '@/lib/AuthContext';
import { fillForWhiteText } from '@/lib/contrast';
import { firstNumber, formatAmount } from '@/lib/money';

interface Card { id: string; needed: number; reward: string; min_total: number; joined_at: string; stamps: number; given: number }
interface OwnerCard extends Card { name: string | null; undo_until: string | null }

const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim() : '');

/** The same limits as the server (backend/lib/loyalty.ts, loyaltyRule). */
export function ruleOf(s: Record<string, unknown>): { needed: number; reward: string; minTotal: number } | null {
  const needed = /^\d{1,3}$/.test(str(s.loyCount)) ? Number(str(s.loyCount)) : NaN;
  const reward = str(s.loyReward);
  const min = firstNumber(s.loyMin);
  return needed >= 2 && needed <= 20 && reward ? { needed, reward, minTotal: Number.isFinite(min) ? min : 0 } : null;
}

function Stamps({ stamps, needed, color }: { stamps: number; needed: number; color: string }) {
  const { t } = useTranslation();
  const filled = Math.min(stamps, needed);
  return (
    <div role="img" aria-label={t('site.loyalty.progress', { stamps: filled, needed })} className="flex flex-wrap gap-2">
      {Array.from({ length: needed }, (_, i) => (
        <span key={i} className={`flex h-9 w-9 items-center justify-center rounded-full border-2 ${i < filled ? 'text-white' : 'border-dashed border-border text-muted-foreground'}`}
          style={i < filled ? { backgroundColor: fillForWhiteText(color), borderColor: fillForWhiteText(color) } : undefined}>
          {i < filled ? <Check className="h-4 w-4" /> : <span className="text-xs">{i + 1}</span>}
        </span>
      ))}
    </div>
  );
}

export function LoyaltySection({ s, sectionIndex, themeColor, showroomId, isOwner, preview }: {
  s: Record<string, any>; sectionIndex: number; themeColor: string; showroomId: string | null; isOwner: boolean; preview: boolean;
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const path = usePathname();
  const live = Boolean(showroomId) && !preview;
  const rule = ruleOf(s);
  const customer = live && !isOwner ? user?.id : undefined;
  const [card, setCard] = useState<Card | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  // A failed read must not look like "no card": the customer may have stamps.
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const url = `/api/showrooms/${showroomId}/loyalty`;
  useEffect(() => {
    setFailed(false);
    if (!customer) { setCard(null); return undefined; }
    let gone = false;
    client.get(url).then(({ data }) => { if (!gone) setCard(data?.card ?? null); }).catch(() => { if (!gone) setFailed(true); });
    return () => { gone = true; };
  }, [customer, url, tries]);

  if (!rule && !card && !preview && !isOwner) return null;
  const act = async (run: () => Promise<Card | null>) => {
    setBusy(true);
    try { setCard(await run()); } catch (err) { toast.error(apiErrorMessage(err, t('site.loyalty.failed'))); } finally { setBusy(false); }
  };
  // A card already taken keeps the rule it was taken with.
  const shown = card ? { needed: card.needed, reward: card.reward, minTotal: card.min_total } : rule;
  const full = Boolean(card && card.stamps >= card.needed);

  return (
    <div id={`section-${sectionIndex}`} className="px-5 py-10">
      <h2 className="mb-2 font-display text-lg font-bold">{str(s.loyTitle) || t('site.loyalty.title')}</h2>
      {str(s.loyDesc) && <p className="mb-4 max-w-prose whitespace-pre-line text-sm text-muted-foreground">{s.loyDesc}</p>}
      {!shown ? (
        <>
          {str(s.loyReward) && <p className="mb-1 text-base font-bold">{s.loyReward}</p>}
          <p className="text-sm text-muted-foreground">{t('site.loyalty.unfinished')}</p>
        </>
      ) : (
        <div className="max-w-md space-y-4 rounded-2xl border-2 bg-card p-5" style={{ borderColor: themeColor }}>
          <div>
            <p className="text-xs text-muted-foreground">{t('site.loyalty.after', { count: shown.needed })}</p>
            <p className="flex items-center gap-2 text-base font-bold"><Gift className="h-5 w-5 shrink-0" aria-hidden="true" /><span>{shown.reward}</span></p>
          </div>
          {!failed && <Stamps stamps={card?.stamps ?? 0} needed={shown.needed} color={themeColor} />}
          {card && (
            <p role="status" className={`text-sm font-semibold ${full ? 'text-success' : ''}`}>
              {full ? t('site.loyalty.full') : t('site.loyalty.left', { count: card.needed - card.stamps })}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            {t('site.loyalty.how')}{shown.minTotal > 0 && ` ${t('site.loyalty.min', { amount: formatAmount(shown.minTotal) })}`}
          </p>
          {isOwner || preview ? <p className="text-xs text-muted-foreground">{t('site.loyalty.ownerNote')}</p>
            : failed ? (
              <div role="alert" className="text-sm">{t('site.loyalty.loadFailed')}{' '}
                <button type="button" onClick={() => setTries((n) => n + 1)} className="min-h-6 underline">{t('site.loyalty.again')}</button></div>
            ) : card ? (
              <button type="button" disabled={busy} onClick={() => { if (window.confirm(t('site.loyalty.dropConfirm'))) void act(async () => { await client.delete(url); return null; }); }}
                className="min-h-6 text-xs text-muted-foreground underline">{t('site.loyalty.drop')}</button>
            ) : user ? (
              <>
                <p className="text-xs text-muted-foreground">{t('site.loyalty.privacy')}</p>
                <button type="button" disabled={busy || card === undefined} onClick={() => { void act(async () => (await client.post(url)).data.card); }}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white disabled:opacity-60" style={{ backgroundColor: fillForWhiteText(themeColor) }}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Stamp className="h-4 w-4" aria-hidden="true" />}{t('site.loyalty.take')}
                </button>
              </>
            ) : (
              <Link href={`/login?return=${encodeURIComponent(path ?? '/')}`} className="inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white" style={{ backgroundColor: fillForWhiteText(themeColor) }}>
                <Stamp className="h-4 w-4" aria-hidden="true" />{t('site.loyalty.signIn')}
              </Link>
            )}
        </div>
      )}
    </div>
  );
}

export function LoyaltyPanel({ showroomId, onPage = true }: { showroomId: string; onPage?: boolean }) {
  const { t } = useTranslation();
  const [data, setData] = useState<{ total: number; cards: OwnerCard[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState('');
  const url = `/api/showrooms/${showroomId}/loyalty/cards`;
  const load = useCallback(() => client.get(url).then(({ data: d }) => { setData(d); setFailed(false); }).catch(() => setFailed(true)), [url]);
  useEffect(() => { void load(); }, [load]);
  const act = async (id: string, run: () => Promise<unknown>, done: string) => {
    setBusy(id);
    try { await run(); toast.success(done); await load(); } catch (err) { toast.error(apiErrorMessage(err, t('site.loyalty.failed'))); } finally { setBusy(''); }
  };
  // The section was taken away: the list stays while people still have a card.
  if (!onPage && !data?.total) return null;
  const ready = (data?.cards ?? []).filter((c) => c.stamps >= c.needed).length;
  return (
    <details className="mb-4 rounded-2xl border border-border/50 bg-card p-4">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 text-sm font-semibold">
        <Stamp className="h-4 w-4 text-primary" aria-hidden="true" />{t('studio.loyalty.title')} {data ? `(${data.total})` : ''}
        {ready > 0 && <span className="whitespace-nowrap rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{t('studio.loyalty.ready', { count: ready })}</span>}
        <span className="ml-auto text-xs font-normal text-muted-foreground">{t('studio.signups.private')}</span>
        <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </summary>
      <div className="mt-3 space-y-2 text-sm">
        {failed ? <p className="text-muted-foreground">{t('studio.loyalty.loadFailed')}</p>
          : !data ? <p role="status" className="text-muted-foreground">{t('paymentAccounts.loading')}</p>
            : !data.cards.length ? <p className="text-muted-foreground">{t('studio.loyalty.empty')}</p> : (
              <>
                <p className="text-xs text-muted-foreground">{t('studio.loyalty.how')}</p>
                <ul className="max-h-96 divide-y divide-border/40 overflow-y-auto">
                  {data.cards.map((c) => {
                    const name = c.name || t('studio.loyalty.noName');
                    return (
                      <li key={c.id} className="flex flex-wrap items-center gap-2 py-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{name}</p>
                          <p className="text-xs text-muted-foreground">{t('site.loyalty.progress', { stamps: c.stamps, needed: c.needed })} · {c.reward}{c.given > 0 && ` · ${t('studio.loyalty.given', { count: c.given })}`}</p>
                        </div>
                        {c.undo_until && (
                          <button type="button" disabled={Boolean(busy)} onClick={() => { void act(c.id, () => client.delete(`${url}/${c.id}/reward`), t('studio.loyalty.undone')); }}
                            className="min-h-10 px-2 text-xs underline disabled:opacity-50">{t('studio.loyalty.undo')}<span className="sr-only">{`: ${name}`}</span></button>
                        )}
                        {c.stamps >= c.needed && (
                          <button type="button" disabled={Boolean(busy)} onClick={() => { void act(c.id, () => client.post(`${url}/${c.id}/reward`), t('studio.loyalty.givenToast', { name })); }}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground disabled:opacity-60">
                            {busy === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Gift className="h-3.5 w-3.5" aria-hidden="true" />}{t('studio.loyalty.give')}<span className="sr-only">{`: ${name}`}</span>
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
      </div>
    </details>
  );
}
