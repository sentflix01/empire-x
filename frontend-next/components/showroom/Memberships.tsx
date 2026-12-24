'use client';
/**
 * The Memberships section (Pro, DECISIONS 2026-12-24): a signed-in customer
 * orders a plan, pays the business directly, and is a member from the moment the
 * business confirms the payment. MembersPanel is the owner's list.
 */
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, IdCard, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import client from '@/lib/api/client';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { useAuth } from '@/lib/AuthContext';
import { fillForWhiteText } from '@/lib/contrast';
import { formatAmount } from '@/lib/money';

interface Plan { name: string; price: number; months: number; includes: string }
interface Mine { current: Array<{ plan_name: string; ends_at: string }>; waiting: string[] }
interface Member { id: string; plan_name: string; name: string | null; since: string; ends_at: string }

const clean = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim() : '');

/** One plan with the same limits as the server (backend/lib/memberships.ts); null when nobody can order it yet. */
export function planOf(item: Record<string, unknown> | null | undefined): Plan | null {
  const name = clean(item?.name).slice(0, 120).trim();
  const amount = /^(?:etb|birr|br)?\s*(\d{1,8}(?:\.\d{1,2})?)\s*(?:etb|birr|br)?\.?$/i.exec(clean(item?.fee).replace(/,/g, ''));
  const price = amount ? Number(amount[1]) : 0;
  const text = clean(item?.months) || '1';
  const months = /^\d{1,2}$/.test(text) ? Number(text) : 0;
  return name && price > 0 && price <= 10_000_000 && months >= 1 && months <= 12 ? { name, price, months, includes: clean(item?.includes) } : null;
}

const useDay = () => {
  const { i18n } = useTranslation();
  return (iso: string) => new Date(iso).toLocaleDateString(i18n?.language === 'en' || !i18n?.language ? 'en-GB' : i18n.language, { timeZone: 'Africa/Addis_Ababa', day: 'numeric', month: 'long', year: 'numeric' });
};

export function MembershipsSection({ s, sectionIndex, themeColor, showroomId, isOwner, preview }: {
  s: Record<string, any>; sectionIndex: number; themeColor: string; showroomId: string | null; isOwner: boolean; preview: boolean;
}) {
  const { t } = useTranslation();
  const day = useDay();
  const { user } = useAuth();
  const path = usePathname();
  const customer = showroomId && !preview && !isOwner ? user?.id : undefined;
  const [mine, setMine] = useState<Mine>({ current: [], waiting: [] });
  const [open, setOpen] = useState('');
  const load = useCallback(() => client.get(`/api/showrooms/${showroomId}/memberships`).then(({ data }) => setMine({ current: data?.current ?? [], waiting: data?.waiting ?? [] })), [showroomId]);
  // Without this the page still sells; the server refuses a second unpaid order.
  useEffect(() => { if (customer) load().catch(() => undefined); }, [customer, load]);

  const owner = isOwner || preview;
  const items: Array<Record<string, unknown>> = Array.isArray(s.memPlans) ? s.memPlans : [];
  const rows = items.map((item, i) => ({ item, i, plan: planOf(item) }))
    .filter(({ plan }, i, all) => owner || (plan && all.findIndex((x) => x.plan?.name === plan.name) === i));
  // A plan the owner took away still shows its end date to the people who paid for it.
  const old = mine.current.filter((c) => !rows.some((r) => r.plan?.name === c.plan_name));
  if (!rows.length && !old.length && !owner) return null;
  const button = 'inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white disabled:opacity-60';
  const color = { backgroundColor: fillForWhiteText(themeColor) };

  return (
    <div id={`section-${sectionIndex}`} className="px-5 py-10">
      <h2 className="mb-2 font-display text-lg font-bold">{clean(s.memTitle) || t('site.members.title')}</h2>
      {clean(s.memDesc) && <p className="mb-4 max-w-prose whitespace-pre-line text-sm text-muted-foreground">{s.memDesc}</p>}
      {owner && !rows.length && <p className="text-sm text-muted-foreground">{t('site.members.unfinished')}</p>}
      <ul className="grid gap-3 sm:grid-cols-2">
        {rows.map(({ item, i, plan }) => {
          const now = plan && mine.current.find((c) => c.plan_name === plan.name);
          const waiting = plan && mine.waiting.includes(plan.name);
          return (
            <li key={i} className="flex flex-col gap-2 rounded-2xl border border-border/50 bg-card p-5">
              <h3 className="text-sm font-semibold">{clean(item?.name)}</h3>
              {plan ? <p className="text-base font-bold">{formatAmount(plan.price)} ETB <span className="text-xs font-normal text-muted-foreground">{t('site.members.for', { count: plan.months })}</span></p>
                : clean(item?.fee) && <p className="text-base font-bold">{clean(item.fee)}</p>}
              {clean(item?.includes) && <p className="whitespace-pre-line text-sm text-muted-foreground">{String(item.includes)}</p>}
              {now && <p className="text-sm font-semibold text-success">{t('site.members.until', { date: day(now.ends_at) })}</p>}
              <div className="mt-auto pt-2">
                {!plan ? <p className="text-xs text-muted-foreground">{t('site.members.planUnfinished')}</p>
                  : owner ? <p className="text-xs text-muted-foreground">{t('site.members.ownerNote')}</p>
                    : waiting ? <p className="text-sm">{t('site.members.waiting')} <Link href="/orders" className="font-medium underline">{t('site.members.openOrders')}</Link></p>
                      : !user ? <Link href={`/login?return=${encodeURIComponent(path ?? '/')}`} className={button} style={color}>{t('site.members.signIn')}<span className="sr-only">{`: ${plan.name}`}</span></Link>
                        : open === plan.name ? <JoinForm plan={plan} showroomId={showroomId!} themeColor={themeColor} renews={Boolean(now)} onClose={() => setOpen('')} />
                          : <button type="button" onClick={() => setOpen(plan.name)} className={button} style={color}>{now ? t('site.members.renew') : t('site.members.join')}<span className="sr-only">{`: ${plan.name}`}</span></button>}
              </div>
            </li>
          );
        })}
      </ul>
      {old.map((c) => <p key={c.plan_name} className="mt-3 text-sm"><strong>{c.plan_name}</strong>: {t('site.members.until', { date: day(c.ends_at) })}</p>)}
      {rows.length > 0 && <p className="mt-4 max-w-prose text-xs text-muted-foreground">{t('site.members.how')}</p>}
    </div>
  );
}

function JoinForm({ plan, showroomId, themeColor, renews, onClose }: { plan: Plan; showroomId: string; themeColor: string; renews: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const id = React.useId();
  const [name, setName] = useState(user?.full_name?.trim() ?? '');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const input = 'mt-1 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm';
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError(t('site.members.needName')); return; }
    if (!/^\+?[0-9\s-]{7,20}$/.test(phone.trim())) { setError(t('site.members.needPhone')); return; }
    setBusy(true); setError('');
    try {
      const { data } = await client.post('/api/direct-orders/memberships', { showroom_id: showroomId, plan: plan.name, price: plan.price, months: plan.months, buyer_name: name.trim(), buyer_phone: phone.trim() });
      setToken(data.access_token);
    } catch (err) { setError(apiErrorMessage(err, t('site.members.failed'))); } finally { setBusy(false); }
  };
  if (token) {
    return (
      <div role="status" className="space-y-2 text-sm">
        <p>{t('site.members.ordered')}</p>
        <Link href={`/order/${token}`} className="inline-flex min-h-11 items-center rounded-full px-5 font-semibold text-white" style={{ backgroundColor: fillForWhiteText(themeColor) }}>{t('site.members.openOrder')}</Link>
      </div>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      {renews && <p className="text-xs text-muted-foreground">{t('site.members.renewHow')}</p>}
      <div><label htmlFor={`${id}n`} className="text-sm font-medium">{t('site.members.name')}</label>
        <input id={`${id}n`} autoComplete="name" maxLength={200} value={name} onChange={(e) => setName(e.target.value)} className={input} /></div>
      <div><label htmlFor={`${id}p`} className="text-sm font-medium">{t('site.members.phone')}</label>
        <input id={`${id}p`} type="tel" autoComplete="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} className={input} /></div>
      <p className="text-xs text-muted-foreground">{t('site.members.privacy')}</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white disabled:opacity-60" style={{ backgroundColor: fillForWhiteText(themeColor) }}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}{t('site.members.order')}
        </button>
        <button type="button" onClick={onClose} className="min-h-11 px-3 text-sm underline">{t('site.members.cancel')}</button>
      </div>
    </form>
  );
}

export function MembersPanel({ showroomId, onPage = true }: { showroomId: string; onPage?: boolean }) {
  const { t } = useTranslation();
  const day = useDay();
  const [data, setData] = useState<{ total: number; members: Member[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => client.get(`/api/showrooms/${showroomId}/memberships/members`).then(({ data: d }) => { setData(d); setFailed(false); }).catch(() => setFailed(true)), [showroomId]);
  useEffect(() => { void load(); }, [load]);
  // The server cancels the orders of every running and coming period of this member and plan.
  const end = async (m: Member) => {
    if (!window.confirm(t('studio.members.endConfirm', { plan: m.plan_name, name: m.name ?? '' }))) return;
    setBusy(true);
    try { await client.post(`/api/showrooms/${showroomId}/memberships/members/${m.id}/end`); toast.success(t('studio.members.endDone')); await load(); }
    catch (err) { toast.error(apiErrorMessage(err, t('site.members.failed'))); } finally { setBusy(false); }
  };
  // The section was taken away: the list stays while there are members.
  if (!onPage && !data?.members.length) return null;
  return (
    <details className="mb-4 rounded-2xl border border-border/50 bg-card p-4">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 text-sm font-semibold">
        <IdCard className="h-4 w-4 text-primary" aria-hidden="true" />{t('studio.members.title')} {data ? `(${data.total})` : ''}
        <span className="ml-auto text-xs font-normal text-muted-foreground">{t('studio.signups.private')}</span>
        <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </summary>
      <div className="mt-3 space-y-2 text-sm">
        {failed ? <p className="text-muted-foreground">{t('studio.members.loadFailed')}</p>
          : !data ? <p role="status" className="text-muted-foreground">{t('paymentAccounts.loading')}</p>
            : !data.members.length ? <p className="text-muted-foreground">{t('studio.members.empty')}</p> : (
              <>
                <p className="text-xs text-muted-foreground">{t('studio.members.how')}</p>
                <ul className="max-h-96 divide-y divide-border/40 overflow-y-auto">
                  {data.members.map((m) => {
                    const active = new Date(m.ends_at).getTime() > Date.now();
                    return (
                      <li key={m.id} className="flex items-center gap-2 py-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{m.name}</p>
                          <p className="text-xs text-muted-foreground">{m.plan_name} · {t(active ? 'studio.members.until' : 'studio.members.ended', { date: day(m.ends_at) })}</p>
                        </div>
                        {active && <button type="button" disabled={busy} onClick={() => { void end(m); }} className="min-h-10 px-2 text-xs text-destructive underline disabled:opacity-50">{t('studio.members.end')}<span className="sr-only">{`: ${m.name}`}</span></button>}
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
