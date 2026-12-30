'use client';
/**
 * TrackParcel — the public "Where is my delivery?" page and form
 * (Transport & Logistics audit F-003; owner decision 10 Dec 2026; flag
 * parcel_tracking). Builder A. The reference number is the only key; the page
 * shows the status steps the owner set (booked → picked up → on the way →
 * delivered) and the business's name and phone, nothing about the sender or
 * the receiver. Live GPS is builder B (DEVELOPER_PLATFORM_PLAN §7a).
 */
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, PackageSearch, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import client from '@/lib/api/client';
import { REF_RE, TRACKING_STEPS, normaliseRef, prettyRef } from '@/lib/transport';
import { useTranslation } from 'react-i18next';
import { tx } from '@/lib/tx';

export interface Tracking {
  ref: string; status: string; label: string; updated_at: string;
  events: Array<{ status: string; label: string; at?: string }>;
  business: { name: string | null; phone: string | null };
}

const when = (at?: string) => (at ? new Date(at).toLocaleString('en-GB', { timeZone: 'Africa/Addis_Ababa', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

/** A reference-number box; sends the visitor to /track/REF. */
export function TrackForm({ initial = '', compact = false }: { initial?: string; compact?: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [ref, setRef] = useState(initial);
  const clean = normaliseRef(ref);
  const ok = REF_RE.test(clean);
  // Say why Track stays grey once the number cannot be right (300-type build run: a mistyped O or 1 gave no reason).
  const wrong = !ok && (clean.length >= 10 || /[^A-HJ-NP-Z2-9]/.test(clean));
  return (
    <form className={compact ? 'flex flex-wrap gap-2' : 'space-y-2'} data-testid="track-form"
      onSubmit={(e) => { e.preventDefault(); if (ok) router.push(`/track/${clean}`); }}>
      <Label htmlFor="track-ref" className={compact ? 'sr-only' : ''}>{t('site.track.label')}</Label>
      <Input data-page-guide="track-number" id="track-ref" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={14} autoCapitalize="characters" autoComplete="off"
        placeholder="ABCDE FGHJK" aria-describedby={[compact ? '' : 'track-ref-hint', wrong ? 'track-ref-wrong' : ''].filter(Boolean).join(' ') || undefined} aria-invalid={wrong} className={`h-11 font-mono uppercase${compact ? ' w-auto min-w-0 flex-1' : ''}`} />
      {!compact && <p id="track-ref-hint" className="text-xs text-muted-foreground">{t('site.track.hint')}</p>}
      <Button data-page-guide="track-submit" type="submit" disabled={!ok} className="rounded-full h-11">{t('site.track.track')}</Button>
      <p id="track-ref-wrong" aria-live="polite" data-testid="track-ref-wrong" className={`text-xs text-destructive empty:hidden${compact ? ' basis-full' : ''}`}>
        {wrong ? t('site.track.wrong') : ''}
      </p>
    </form>
  );
}

export default function TrackParcel({ refParam }: { refParam: string }) {
  const ref = normaliseRef(refParam);
  const [state, setState] = useState<{ loading: boolean; tracking: Tracking | null; error: string }>({ loading: true, tracking: null, error: '' });

  useEffect(() => {
    let live = true;
    if (!REF_RE.test(ref)) { setState({ loading: false, tracking: null, error: tx('site.track.notNumber', 'This is not a tracking number. Check it and try again.') }); return; }
    setState((s) => ({ ...s, loading: true }));
    client.get<{ tracking: Tracking }>(`/api/track/${ref}`)
      .then(({ data }) => { if (live) setState({ loading: false, tracking: data.tracking, error: '' }); })
      .catch((err) => { if (live) setState({ loading: false, tracking: null, error: (err as { error?: string })?.error ?? tx('site.track.lookupFailed', 'Could not look up the delivery.') }); });
    return () => { live = false; };
  }, [ref]);

  const { t } = useTranslation();
  const tr = state.tracking;
  const reached = tr ? TRACKING_STEPS.findIndex((s) => s.status === tr.status) : -1;
  return (
    <main className="mx-auto max-w-md px-4 py-10 space-y-6">
      <h1 className="font-display text-2xl font-bold flex items-center gap-2"><PackageSearch className="w-6 h-6 text-primary" aria-hidden="true" /> {t('site.track.title')}</h1>
      {state.loading ? (
        <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> {t('site.track.lookingUp', { ref: prettyRef(ref) })}</p>
      ) : tr ? (
        <section className="space-y-4" data-testid="tracking-result" aria-live="polite">
          <div data-page-guide="track-result" className="rounded-2xl border border-border/50 bg-card p-4">
            <p className="text-sm text-muted-foreground">{t('site.track.number')} <span className="font-mono">{prettyRef(tr.ref)}</span>{tr.business.name ? ` · ${tr.business.name}` : ''}</p>
            <p className="mt-1 text-xl font-semibold" data-testid="tracking-status">{t(`site.track.step.${tr.status}`, { defaultValue: tr.label })}</p>
          </div>
          <ol className="space-y-3">
            {TRACKING_STEPS.map((step, i) => {
              const done = i <= reached;
              const at = [...tr.events].reverse().find((e) => e.status === step.status)?.at;
              return (
                <li key={step.status} className="flex items-start gap-3">
                  <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${done ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground'}`} aria-hidden="true">
                    {done ? <Check className="w-3.5 h-3.5" /> : i + 1}
                  </span>
                  <div>
                    <p className={done ? 'font-medium' : 'text-muted-foreground'}>{t(`site.track.step.${step.status}`, { defaultValue: step.label })}<span className="sr-only">{done ? t('site.track.done') : t('site.track.notYet')}</span></p>
                    {done && at && <p className="text-xs text-muted-foreground">{when(at)}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
          {tr.business.phone && (
            <a href={`tel:${tr.business.phone.replace(/[^+\d]/g, '')}`} className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-secondary">
              <Phone className="w-4 h-4" aria-hidden="true" /> {t('site.track.call', { name: tr.business.name ?? t('site.track.theBusiness') })}
            </a>
          )}
          <p className="text-xs text-muted-foreground">{t('site.track.byHand')}</p>
        </section>
      ) : (
        <p role="alert" className="text-sm text-destructive">{state.error}</p>
      )}
      <div className="border-t border-border/50 pt-4">
        <TrackForm initial={state.tracking ? '' : refParam} />
      </div>
    </main>
  );
}
