'use client';
/**
 * The Waiting list section (Pro, DECISIONS 2026-12-24): a visitor asks to be
 * told once when an item is back or a place is free. WaitingListPanel is the
 * owner's side, shown above their own website.
 */
import React, { useCallback, useEffect, useId, useState } from 'react';
import { BellRing, Check, ChevronDown, Loader2, Mail, MessageCircle, Phone, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import client from '@/lib/api/client';
import { apiErrorMessage } from '@/lib/apiErrorMessage';
import { useAuth } from '@/lib/AuthContext';
import { fillForWhiteText } from '@/lib/contrast';

const str = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

/** Entries this browser added, so the visitor can leave the list again. */
const storeKey = (showroomId: string) => `nb_waiting_${showroomId}`;
type Mine = Record<string, string>;
function readMine(showroomId: string): Mine {
  try { const v = JSON.parse(localStorage.getItem(storeKey(showroomId)) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
function writeMine(showroomId: string, mine: Mine) {
  try { localStorage.setItem(storeKey(showroomId), JSON.stringify(mine)); } catch { /* private window: leaving later is not possible */ }
}

const INPUT = 'mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm';

export function WaitingListSection({ s, sectionIndex, themeColor, showroomId, preview }: {
  s: Record<string, any>; sectionIndex: number; themeColor: string; showroomId: string | null; preview: boolean;
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const id = useId();
  const live = Boolean(showroomId) && !preview;
  const items = (Array.isArray(s.waitItems) ? s.waitItems : []).map((i: Record<string, unknown> | null) => ({ name: str(i?.name), note: str(i?.note) }))
    .filter((i: { name: string; note: string }) => i.name || i.note);
  const choices: string[] = [...new Set<string>(items.map((i: { name: string }) => i.name).filter(Boolean))];
  const [form, setForm] = useState({ choice: '', name: '', phone: '', email: '' });
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState('');
  const [mine, setMine] = useState<Mine>({});
  // Someone who was told, or removed by the owner, is not on the list any more and may join again.
  useEffect(() => {
    if (!live) return undefined;
    const kept = readMine(showroomId!);
    const ids = [...new Set(Object.values(kept))].slice(-50);
    if (!ids.length) { setMine({}); return undefined; }
    let gone = false;
    client.post(`/api/showrooms/${showroomId}/waiting-list/check`, { entry_ids: ids }).then(({ data }) => {
      if (gone || !Array.isArray(data?.waiting)) return;
      // Read again: the visitor may have joined for something else in the meantime.
      const now = Object.fromEntries(Object.entries(readMine(showroomId!)).filter(([, id]) => !ids.includes(id) || data.waiting.includes(id)));
      writeMine(showroomId!, now); setMine(now);
    }).catch(() => { if (!gone) setMine(readMine(showroomId!)); });
    return () => { gone = true; };
  }, [live, showroomId]);
  const choice = choices.length === 1 ? choices[0] : form.choice;
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!live) return;
    if (choices.length > 1 && !choice) { setError(t('site.waiting.chooseFirst')); return; }
    if (!user && !form.phone.trim() && !form.email.trim()) { setError(t('site.waiting.needContact')); return; }
    setError(''); setState('sending');
    try {
      const { data } = await client.post(`/api/showrooms/${showroomId}/waiting-list`, { ...form, choice });
      if (data?.entry_id) { const next = { ...readMine(showroomId!), [choice]: String(data.entry_id) }; writeMine(showroomId!, next); setMine(next); }
      setState('done');
    } catch (err) { setError(apiErrorMessage(err, t('site.waiting.failed'))); setState('idle'); }
  };
  const leave = async (key: string) => {
    try {
      await client.delete(`/api/showrooms/${showroomId}/waiting-list/${mine[key]}`);
      const rest = readMine(showroomId!);
      delete rest[key];
      writeMine(showroomId!, rest); setMine(rest); setState('idle'); toast.success(t('site.waiting.left'));
    } catch (err) { toast.error(apiErrorMessage(err, t('site.waiting.failed'))); }
  };

  return (
    <div id={`section-${sectionIndex}`} className="px-5 py-10">
      <h2 className="mb-2 font-display text-lg font-bold">{str(s.waitTitle) || t('site.waiting.title')}</h2>
      {str(s.waitDesc) && <p className="mb-4 max-w-prose whitespace-pre-line text-sm text-muted-foreground">{s.waitDesc}</p>}
      {items.length > 0 && (
        <ul className="mb-4 grid gap-2 sm:grid-cols-2">
          {items.map((i: { name: string; note: string }, n: number) => (
            <li key={n} className="rounded-xl border border-border/40 bg-card p-3">
              <p className="text-sm font-semibold">{i.name}</p>
              {i.note && <p className="text-xs text-muted-foreground">{i.note}</p>}
              {mine[i.name] && (
                <p className="mt-1 text-xs"><span className="text-success">{t('site.waiting.onList')}</span>{' '}
                  <button type="button" onClick={() => { void leave(i.name); }} className="min-h-6 underline">{t('site.waiting.leave')}<span className="sr-only">{`: ${i.name}`}</span></button></p>
              )}
            </li>
          ))}
        </ul>
      )}
      {!items.length && mine[''] && (
        <p className="mb-3 text-sm"><span className="text-success">{t('site.waiting.onList')}</span>{' '}
          <button type="button" onClick={() => { void leave(''); }} className="min-h-6 underline">{t('site.waiting.leave')}</button></p>
      )}
      {state === 'done' ? (
        <div role="status" className="max-w-md rounded-xl border border-border/40 bg-card p-4 text-sm">
          <p className="font-semibold text-success">{t('site.waiting.done')}</p>
          {choices.length > 1 && <button type="button" onClick={() => { setState('idle'); setForm({ ...form, choice: '' }); }} className="mt-2 min-h-10 underline">{t('site.waiting.another')}</button>}
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="max-w-md space-y-3 rounded-xl border border-border/40 bg-card p-4">
          {choices.length > 1 && (
            <fieldset>
              <legend className="text-sm font-semibold">{t('site.waiting.which')}</legend>
              {choices.map((c) => (
                <label key={c} className="flex min-h-11 items-center gap-2 text-sm">
                  <input type="radio" name={`${id}-c`} value={c} checked={form.choice === c} onChange={set('choice')} className="h-4 w-4 accent-primary" />{c}
                </label>
              ))}
            </fieldset>
          )}
          <div><label htmlFor={`${id}-n`} className="text-sm font-semibold">{t('site.waiting.name')}</label>
            <input id={`${id}-n`} required maxLength={80} autoComplete="name" value={form.name} onChange={set('name')} className={INPUT} /></div>
          <p className="text-xs text-muted-foreground">{t(user && live ? 'site.waiting.inApp' : 'site.waiting.needContact')}</p>
          {user && live ? null : (
            <>
              <div><label htmlFor={`${id}-p`} className="text-sm font-semibold">{t('site.waiting.phone')}</label>
                <input id={`${id}-p`} type="tel" maxLength={20} autoComplete="tel" value={form.phone} onChange={set('phone')} className={INPUT} /></div>
              <div><label htmlFor={`${id}-e`} className="text-sm font-semibold">{t('site.waiting.email')}</label>
                <input id={`${id}-e`} type="email" maxLength={254} autoComplete="email" value={form.email} onChange={set('email')} className={INPUT} /></div>
            </>
          )}
          <p className="text-xs text-muted-foreground">{t('site.waiting.privacy')}</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <button type="submit" disabled={!live || state === 'sending' || !form.name.trim()}
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white disabled:opacity-60" style={{ backgroundColor: fillForWhiteText(themeColor) }}>
            {state === 'sending' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <BellRing className="h-4 w-4" aria-hidden="true" />}
            <span>{str(s.waitBtn) || t('site.waiting.button')}</span>
          </button>
          {!live && <p className="text-xs text-muted-foreground">{t('site.waiting.later')}</p>}
        </form>
      )}
    </div>
  );
}

interface Entry { id: string; choice: string; name: string; email: string | null; phone: string | null; has_account: boolean; told_at: string | null; told_by: string | null; created_at: string }

/** 0911…, 251911… and +251 911… as WhatsApp wants them. */
export function whatsAppNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '').replace(/^00/, '');
  return /^0\d{9}$/.test(digits) ? `251${digits.slice(1)}` : digits;
}

export function WaitingListPanel({ showroomId, onPage = true }: { showroomId: string; onPage?: boolean }) {
  const { t } = useTranslation();
  const [data, setData] = useState<{ waiting: number; entries: Entry[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState('');
  const load = useCallback(() => client.get(`/api/showrooms/${showroomId}/waiting-list`).then(({ data: d }) => { setData(d); setFailed(false); }).catch(() => setFailed(true)), [showroomId]);
  useEffect(() => { void load(); }, [load]);

  const act = async (key: string, run: () => Promise<unknown>) => {
    setBusy(key);
    try { await run(); await load(); } catch (err) { toast.error(apiErrorMessage(err, t('studio.waiting.failed'))); } finally { setBusy(''); }
  };
  const tell = (choice: string) => act(`tell:${choice}`, async () => {
    const { data: r } = await client.post(`/api/showrooms/${showroomId}/waiting-list/tell`, { choice });
    toast.success(t('studio.waiting.toldToast', { count: r.told }) + (r.left ? ` ${t('studio.waiting.leftToast', { count: r.left })}` : ''));
  });
  // The section was taken away: the list stays while people still wait.
  if (!onPage && !data?.waiting) return null;
  const waiting = (data?.entries ?? []).filter((e) => !e.told_at);
  const told = (data?.entries ?? []).filter((e) => e.told_at);
  const groups = [...new Set(waiting.map((e) => e.choice))];
  const icon = 'inline-flex h-10 w-10 items-center justify-center rounded-full border border-border hover:bg-secondary disabled:opacity-50';

  return (
    <details className="mb-4 rounded-2xl border border-border/50 bg-card p-4">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 text-sm font-semibold">
        <BellRing className="h-4 w-4 text-primary" aria-hidden="true" />{t('studio.waiting.title')} {data ? `(${data.waiting})` : ''}
        <span className="ml-auto text-xs font-normal text-muted-foreground">{t('studio.signups.private')}</span>
        <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </summary>
      <div className="mt-3 space-y-4 text-sm">
        {failed ? <p className="text-muted-foreground">{t('studio.waiting.loadFailed')}</p>
          : !data ? <p role="status" className="text-muted-foreground">{t('paymentAccounts.loading')}</p>
            : !data.entries.length ? <p className="text-muted-foreground">{t('studio.waiting.empty')}</p> : (
              <>
                {groups.length > 0 && <p className="text-xs text-muted-foreground">{t('studio.waiting.how')}</p>}
                {groups.map((g) => {
                  const list = waiting.filter((e) => e.choice === g);
                  const name = g || t('studio.waiting.general');
                  return (
                    <section key={g} aria-label={name}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-semibold">{name} <span className="font-normal text-muted-foreground">({list.length})</span></h3>
                        {list.some((e) => e.has_account || e.email) && (
                          <button type="button" disabled={Boolean(busy)} onClick={() => { void tell(g); }} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground disabled:opacity-60">
                            {busy === `tell:${g}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <BellRing className="h-3.5 w-3.5" aria-hidden="true" />}{t('studio.waiting.tell')}<span className="sr-only">{`: ${name}`}</span>
                          </button>
                        )}
                      </div>
                      <ul className="mt-1 divide-y divide-border/40">
                        {list.map((e) => (
                          <li key={e.id} className="flex flex-wrap items-center gap-2 py-2">
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium">{e.name}</p>
                              <p className="text-xs text-muted-foreground"><span className="break-all">{[e.phone, e.email].filter(Boolean).join(' · ') || t('studio.waiting.viaApp')}</span> <span className="whitespace-nowrap">{new Date(e.created_at).toLocaleDateString()}</span></p>
                            </div>
                            {e.phone && <a className={icon} href={`tel:${e.phone.replace(/[^\d+]/g, '')}`} aria-label={t('studio.waiting.call', { name: e.name })}><Phone className="h-4 w-4" aria-hidden="true" /></a>}
                            {e.phone && <a className={icon} href={`https://wa.me/${whatsAppNumber(e.phone)}`} target="_blank" rel="noopener noreferrer" aria-label={t('studio.waiting.whatsapp', { name: e.name })}><MessageCircle className="h-4 w-4" aria-hidden="true" /></a>}
                            {e.email && <a className={icon} href={`mailto:${e.email}`} aria-label={t('studio.waiting.mail', { name: e.name })}><Mail className="h-4 w-4" aria-hidden="true" /></a>}
                            <button type="button" className={icon} disabled={Boolean(busy)} onClick={() => { void act(e.id, () => client.post(`/api/showrooms/${showroomId}/waiting-list/${e.id}/told`)); }} aria-label={t('studio.waiting.mark', { name: e.name })}><Check className="h-4 w-4" aria-hidden="true" /></button>
                            <button type="button" className={icon} disabled={Boolean(busy)} onClick={() => { void act(e.id, () => client.delete(`/api/showrooms/${showroomId}/waiting-list/${e.id}`)); }} aria-label={t('studio.waiting.remove', { name: e.name })}><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
                {told.length > 0 && <p className="text-xs text-muted-foreground">{t('studio.waiting.toldCount', { count: told.length })}</p>}
              </>
            )}
      </div>
    </details>
  );
}
