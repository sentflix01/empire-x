'use client';
/**
 * BusinessDeliveries — the owner's Deliveries page (/business/deliveries).
 * Transport & Logistics audit F-003 (owner decision 10 Dec 2026; flag
 * parcel_tracking). Builder A.
 *
 * The owner creates a tracking number for each parcel (an optional private
 * note, such as "Bole → Adama, 2 boxes"), gives the number to the customer,
 * and moves it on: booked → picked up → on the way → delivered. Customers see
 * the status at /track/NUMBER or in the site's "Track a delivery" box. There
 * is no live location: GPS tracking is a builder-B plan.
 */
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Copy, Loader2, PackageSearch, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { entities, type Business } from '@/lib/api/entities';
import { useAuth } from '@/lib/AuthContext';
import { createDelivery, listDeliveries, removeDelivery, updateDelivery, type Delivery } from '@/lib/api/deliveries';
import { TRACKING_STEPS, prettyRef, type TrackingStatus } from '@/lib/transport';
import { useFeatureFlag } from '@/lib/useFeatureFlag';
import ErrorState from '@/components/ui/ErrorState';
import { confirmAction } from '@/lib/confirmAction';
import { tx } from '@/lib/tx';

export default function BusinessDeliveries() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const params = useSearchParams();
  const on = useFeatureFlag('parcel-tracking', true);
  const [businesses, setBusinesses] = useState<Business[] | null>(null);
  // A failed load shows an error with Retry, not "add a business first" (audit NB-324).
  const [bizLoadFailed, setBizLoadFailed] = useState(false);
  const [bizAttempt, setBizAttempt] = useState(0);
  const [businessId, setBusinessId] = useState('');
  const [list, setList] = useState<Delivery[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    entities.Business.filter({ owner_id: user.id }).then((all) => {
      setBusinesses(all);
      const wanted = params?.get('business');
      setBusinessId(String((all.find((b) => String(b.id) === wanted) ?? all[0])?.id ?? ''));
    }).catch(() => setBizLoadFailed(true));
  }, [user?.id, params, bizAttempt]);

  const load = useCallback(async () => {
    if (!businessId || !on) return;
    try { setList(await listDeliveries(businessId)); } catch { toast.error(t('deliveries.loadFailed')); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a language change must not reload the list
  }, [businessId, on]);
  useEffect(() => { void load(); }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('new');
    try {
      const d = await createDelivery(businessId, note.trim() ? { label: note.trim() } : {});
      setNote(''); setList((l) => [d, ...l]);
      toast.success(t('deliveries.created', { ref: prettyRef(d.ref) }));
    } catch (err) { toast.error((err as { error?: string })?.error || t('deliveries.createFailed')); } finally { setBusy(null); }
  };

  const move = async (d: Delivery, status: TrackingStatus) => {
    setBusy(d.id);
    try {
      const updated = await updateDelivery(businessId, d.id, { status });
      setList((l) => l.map((x) => (x.id === d.id ? updated : x)));
    } catch (err) { toast.error((err as { error?: string })?.error || t('deliveries.updateFailed')); } finally { setBusy(null); }
  };

  const remove = async (d: Delivery) => {
    if (!(await confirmAction({ title: tx('confirmDialog.removeDelivery.title', 'Remove {{ref}}?', { ref: prettyRef(d.ref) }), description: tx('confirmDialog.removeDelivery.body', 'The number will stop working for your customer.'), confirmLabel: tx('confirmDialog.remove', 'Remove'), destructive: true }))) return;
    setBusy(d.id);
    try { await removeDelivery(businessId, d.id); setList((l) => l.filter((x) => x.id !== d.id)); } catch { toast.error(t('deliveries.removeFailed')); } finally { setBusy(null); }
  };

  const copy = async (d: Delivery) => {
    const link = `${window.location.origin}/track/${d.ref}`;
    try { await navigator.clipboard.writeText(link); toast.success(t('deliveries.linkCopied')); } catch { toast.message(link); }
  };

  if (!on) return <p className="max-w-xl mx-auto py-12 text-center text-sm text-muted-foreground">{t('deliveries.unavailable')}</p>;
  if (bizLoadFailed) return <ErrorState message={t('ownerPages.businessesFailed')} onRetry={() => { setBizLoadFailed(false); setBusinesses(null); setBizAttempt((n) => n + 1); }} retryLabel={t('common.retry')} />;
  if (businesses === null) return <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" aria-label={t('common.loading')} /></div>;
  if (!businesses.length) {
    return (
      <div className="max-w-xl mx-auto text-center space-y-3 py-12">
        <h1 className="font-display text-2xl font-bold">{t('deliveries.title')}</h1>
        <p className="text-sm text-muted-foreground">{t('deliveries.needBusiness')}</p>
        <Link href="/business/create" className="text-primary font-medium">{t('ownerPages.createBusiness')}</Link>
      </div>
    );
  }

  const shown = list.filter((d) => showDone || d.status !== 'delivered');
  const doneCount = list.length - list.filter((d) => d.status !== 'delivered').length;
  return (
    <div className="max-w-3xl mx-auto space-y-5" data-testid="deliveries-page">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2"><PackageSearch className="w-6 h-6 text-primary" aria-hidden="true" /> {t('deliveries.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('deliveries.intro')}</p>
        </div>
        {businesses.length > 1 && (
          <select aria-label={t('ownerPages.business')} value={businessId} onChange={(e) => setBusinessId(e.target.value)} className="h-10 rounded-lg border border-input bg-background px-3 text-sm">
            {businesses.map((b) => <option key={b.id} value={b.id}>{b.business_name}</option>)}
          </select>
        )}
      </div>

      <form onSubmit={add} className="flex flex-wrap items-end gap-2 rounded-2xl border border-border/50 bg-card p-4">
        <div className="flex-1 min-w-[12rem] space-y-1">
          <Label htmlFor="delivery-note">{t('deliveries.note')}</Label>
          <Input id="delivery-note" value={note} maxLength={120} placeholder={t('deliveries.notePh')} onChange={(e) => setNote(e.target.value)} className="h-11" />
        </div>
        <Button type="submit" disabled={busy === 'new'} className="rounded-full h-11">
          {busy === 'new' ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <><Plus className="w-4 h-4 mr-1" aria-hidden="true" /> {t('deliveries.new')}</>}
        </Button>
      </form>

      {doneCount > 0 && (
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> {t('deliveries.showDone', { n: doneCount })}</label>
      )}

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{t('deliveries.empty')}</p>
      ) : (
        <ul className="space-y-3">
          {shown.map((d) => (
            <li key={d.id} className="rounded-2xl border border-border/50 bg-card p-4 space-y-3" data-testid="delivery-row">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <p className="font-mono text-lg font-semibold">{prettyRef(d.ref)}</p>
                  {d.label && <p className="text-sm text-muted-foreground">{d.label}</p>}
                </div>
                <div className="flex gap-1">
                  <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => copy(d)}><Copy className="w-3.5 h-3.5 mr-1" aria-hidden="true" /> {t('deliveries.copyLink')}</Button>
                  <Button type="button" size="sm" variant="ghost" className="rounded-full" aria-label={t('ownerPages.remove', { name: prettyRef(d.ref) })} onClick={() => remove(d)} disabled={busy === d.id}><Trash2 className="w-4 h-4" aria-hidden="true" /></Button>
                </div>
              </div>
              <div role="group" aria-label={t('deliveries.statusOf', { ref: prettyRef(d.ref) })} className="flex flex-wrap gap-2">
                {TRACKING_STEPS.map((s) => (
                  <button key={s.status} type="button" aria-pressed={d.status === s.status} disabled={busy === d.id}
                    onClick={() => d.status !== s.status && move(d, s.status)}
                    className={`min-h-9 rounded-full border px-3 text-xs font-medium ${d.status === s.status ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-secondary'}`}>
                    {t(`track.step.${s.status}`)}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
